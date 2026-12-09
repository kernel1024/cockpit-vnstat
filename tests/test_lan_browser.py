"""Optional Playwright smoke test: no real Cockpit session or daemon needed."""
from pathlib import Path
import shutil
from playwright.sync_api import sync_playwright, expect

ui=Path(__file__).resolve().parents[1]/'ui'
html=(ui/'lan.html').read_text()
mock='''window.fail=false; window.calls=[]; window.cockpit={spawn:async args=>{window.calls.push(args);if(args.includes('list'))return '2026-12-01\\n2026-11-01\\n';if(window.fail)throw Error('Simulated socket error');const factor=args.includes('2026-11-01')?2:1;return JSON.stringify({columns:['family','mac','ip','conns','rx_bytes','rx_pkts','tx_bytes','tx_pkts'],data:[[4,'02:00:00:00:00:01','192.168.1.101',21,24600000000*factor,500,4200000000*factor,100],[6,'02:00:00:00:00:01','fd00::101',2,1000000000*factor,100,200000000*factor,20],[4,'02:00:00:00:00:02','192.168.1.10',16,8400000000*factor,500,9800000000*factor,200],[4,'02:00:00:00:00:03','192.168.1.105',10,14200000000*factor,500,600000000*factor,20],[4,'02:00:00:00:00:04','192.168.1.102',12,8100000000*factor,500,2300000000*factor,200],[4,'02:00:00:00:00:05','192.168.1.103',11,5800000000*factor,500,1600000000*factor,200],[4,'00:00:00:00:00:00','192.168.1.104',1,3600000000*factor,500,800000000*factor,200]]});}};'''
html=html.replace('<script src="../base1/cockpit.js"></script>','<script>'+mock+'</script>')
for f in ['lan-data','lan']:
    html=html.replace(f'<script src="{f}.js" defer></script>','')
html=html.replace('<link rel="stylesheet" href="lan.css">','<style>'+(ui/'lan.css').read_text()+'</style>').replace('</body>','<script>'+(ui/'lan-data.js').read_text()+'\n'+(ui/'lan.js').read_text()+'</script></body>')
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=shutil.which('chromium') or None,args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':1100,'height':1000},locale='en-US')
    errors=[];page.on('pageerror',lambda e: errors.append(str(e)))
    page.set_content(html)
    expect(page.locator('#count')).to_have_text('6')
    expect(page.locator('#total')).to_have_text('85.2 GB')
    expect(page.locator('#hosts tr')).to_have_count(6)
    expect(page.locator('#chart circle')).to_have_count(7)
    page.locator('#metric').select_option('tx')
    expect(page.locator('#legend .legend-label').first).to_have_text('02:00:00:00:00:02')
    page.locator('#sort').select_option('tx')
    expect(page.locator('#hosts tr').first).to_contain_text('192.168.1.10')
    page.locator('#search').fill('fd00::101')
    expect(page.locator('#hosts tr')).to_have_count(1)
    page.locator('#search').fill('')
    page.locator('#group').select_option('ip')
    expect(page.locator('#count')).to_have_text('7')
    page.locator('#period').select_option('2026-11-01')
    expect(page.locator('#total')).to_have_text('170.4 GB')
    assert ['nlbw','-c','json','-g','family,mac,ip','-t','2026-11-01'] in page.evaluate('window.calls')
    page.evaluate('window.fail=true')
    page.locator('#refresh').click()
    expect(page.locator('#error')).to_contain_text('Simulated socket error')
    expect(page.locator('#total')).to_have_text('—')
    page.evaluate('window.fail=false')
    page.locator('#refresh').click()
    expect(page.locator('#error')).to_be_hidden()
    expect(page.locator('#total')).to_have_text('170.4 GB')
    page.locator('#period').select_option('')
    page.locator('#group').select_option('mac')
    page.locator('#metric').select_option('total')
    page.locator('#sort').select_option('total')
    expect(page.locator('#total')).to_have_text('85.2 GB')
    expect(page.locator('#refresh')).to_be_enabled()
    import os
    if os.environ.get('LAN_PREVIEW'):
        page.screenshot(path=os.environ['LAN_PREVIEW'],full_page=True)
    assert not errors,errors
    browser.close()
print('LAN browser smoke test passed')
