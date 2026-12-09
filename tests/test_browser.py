"""Optional Playwright test. No real Cockpit session or traffic collector needed."""
from pathlib import Path
import shutil
from playwright.sync_api import sync_playwright, expect
root=Path(__file__).resolve().parents[1]/'ui'
html=(root/'index.html').read_text()
mock='''let n=0; window.failHistory=false; window.cockpit={spawn:async args=>{if(args[0]==='ip'){n++;return JSON.stringify([{ifname:'wwan0',ifindex:5,operstate:'UP',stats64:{rx:{bytes:n*1000000},tx:{bytes:n*200000}}},{ifname:'eth0',ifindex:2,operstate:'UP',stats64:{rx:{bytes:n*50000},tx:{bytes:n*10000}}}]);}if(window.failHistory)throw Error('Mock database unavailable');const day={date:{year:2026,month:12,day:9},rx:1800000000,tx:400000000};const month={date:{year:2026,month:12},rx:15000000000,tx:3000000000};return JSON.stringify({jsonversion:'2',interfaces:[{name:'wwan0',updated:{date:day.date,time:{hour:8,minute:25}},traffic:{total:{rx:20000000000,tx:5000000000},day:[day],month:[month],hour:Array.from({length:8},(_,i)=>({date:day.date,time:{hour:i,minute:0},rx:(i+1)*50000000,tx:(i+1)*9000000}))}},{name:'wwan1',updated:{date:day.date},traffic:{total:{rx:1000,tx:2000},day:[],month:[]}}]});}};'''
html=html.replace('<script src="../base1/cockpit.js"></script>','<script>'+mock+'</script>')
for f in ['traffic','app']:
    html=html.replace(f'<script src="{f}.js" defer></script>','')
html=html.replace('<link rel="stylesheet" href="navigation.css">','<style>'+(root/'navigation.css').read_text()+'</style>')
html=html.replace('<link rel="stylesheet" href="style.css">','<style>'+(root/'style.css').read_text()+'</style>').replace('</body>','<script>'+(root/'traffic.js').read_text()+'\n'+(root/'app.js').read_text()+'</script></body>')
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=shutil.which('chromium') or None,args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':1100,'height':1000},locale='en-US')
    errors=[];page.on('pageerror',lambda e: errors.append(str(e)))
    page.set_content(html)
    expect(page.locator('.traffic-tabs a[aria-current="page"]')).to_have_text('Interfaces')
    expect(page.get_by_role('link',name='LAN clients')).to_have_attribute('href','lan.html')
    expect(page.get_by_role('link',name='Interfaces')).to_have_attribute('href','index.html')
    expect(page.locator('.traffic-tabs a[aria-current="page"]')).to_have_css('border-bottom-width','3px')
    expect(page.locator('#iface')).to_have_value('wwan0')
    expect(page.locator('#day-total')).to_have_text('2.2 GB')
    expect(page.locator('#month-total')).to_have_text('18 GB')
    expect(page.locator('#history .rx-bar')).to_have_count(8)
    expect(page.locator('#rx-rate')).not_to_have_text('—',timeout=8000)
    expect(page.locator('#live .rx-line')).to_have_count(1)
    assert 'NaN' not in page.locator('#live').inner_html()
    expect(page.locator('#live .axis-label')).to_have_count(9)
    expect(page.locator('#history .axis-label')).to_have_count(8)
    for graph in ['live','history']:
        for label in page.locator(f'#{graph} .axis-label').all():
            expect(label).to_have_css('font-size','8px')
    page.locator('#period').select_option('month')
    expect(page.locator('#history .rx-bar')).to_have_count(1)
    page.locator('#iface').select_option('wwan1')
    expect(page.locator('#status')).to_contain_text('Offline')
    expect(page.locator('#rx-rate')).to_have_text('—')
    page.locator('#iface').select_option('eth0')
    expect(page.locator('#history-note')).to_contain_text('not tracked')
    page.locator('#iface').select_option('wwan0')
    page.locator('#period').select_option('hour')
    page.evaluate('window.failHistory=true')
    page.locator('#refresh').click()
    expect(page.locator('#history-error')).to_contain_text('Mock database unavailable')
    expect(page.locator('#day-total')).to_have_text('—')
    page.evaluate('window.failHistory=false')
    page.locator('#refresh').click()
    expect(page.locator('#day-total')).to_have_text('2.2 GB')
    expect(page.locator('#history-error')).to_be_hidden()
    page.wait_for_timeout(2100)
    page.emulate_media(color_scheme='dark')
    assert not errors,errors
    browser.close()
print('Browser smoke tests passed (mocked Cockpit): live rates, history, offline interfaces, failure and recovery.')
