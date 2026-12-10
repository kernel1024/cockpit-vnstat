'use strict';
const $=id=>document.getElementById(id),set=(id,v)=>{$(id).textContent=v;};
let raw=null,loading=false,pending=false,closed=false,timer,task,epoch=0;
const aliasFile=cockpit.file(Aliases.path,{superuser:'require',max_read_size:1048576});
let aliases=Aliases.empty(),aliasReady=false,aliasLoading=false,aliasSaving=false,aliasEpoch=0,aliasEdit=null;
async function loadAliases(){
    if(closed||aliasLoading||aliasSaving)return;
    aliasLoading=true;const e=aliasEpoch;
    try{const {data}=await Aliases.read(aliasFile);if(closed||e!==aliasEpoch)return;const changed=!aliasReady||JSON.stringify(data)!==JSON.stringify(aliases);aliases=data;aliasReady=true;err('alias-error',null);if(changed)render();}
    catch(e1){if(!closed&&e===aliasEpoch){aliasReady=false;err('alias-error','Nickname storage unavailable: '+(e1.message||e1));render();}}
    finally{aliasLoading=false;}
}
function openAlias(type,address){
    if(!aliasReady||aliasSaving||$('alias-dialog').open)return;
    aliasEdit={type,address,expected:Aliases.get(aliases,type,address)};
    set('alias-address',(type==='mac'?'MAC: ':'IP: ')+address);$('alias-name').value=aliasEdit.expected;err('alias-save-error',null);$('alias-dialog').showModal();$('alias-name').focus();
}
function addressButton(type,address){const b=el('button',address,'address-link');b.type='button';b.disabled=!aliasReady;b.setAttribute('aria-label','Edit alias for '+type.toUpperCase()+' '+address);b.title='Edit nickname';b.addEventListener('click',()=>openAlias(type,address));return b;}
function addresses(type,values){const row=el('div',undefined,'addresses alias-addresses');for(const address of values)row.append(addressButton(type,address));return row;}
async function saveAlias(event){
    event.preventDefault();if(aliasSaving||!aliasEdit)return;
    const edit=aliasEdit;aliasSaving=true;aliasEpoch++;$('alias-save').disabled=true;$('alias-cancel').disabled=true;$('alias-name').disabled=true;err('alias-save-error',null);
    try{aliases=await Aliases.save(aliasFile,edit.type,edit.address,$('alias-name').value,edit.expected);if(closed)return;aliasReady=true;err('alias-error',null);$('alias-dialog').close();render();}
    catch(e){if(!closed)err('alias-save-error',e);}
    finally{aliasSaving=false;$('alias-save').disabled=false;$('alias-cancel').disabled=false;$('alias-name').disabled=false;if(!closed)loadAliases();}
}
$('alias-form').addEventListener('submit',saveAlias);$('alias-cancel').addEventListener('click',()=>$('alias-dialog').close());$('alias-dialog').addEventListener('cancel',e=>{if(aliasSaving)e.preventDefault();});
const palette=['#3978c4','#26947b','#cc8b2a','#9068bd','#ca6658','#4d9db3','#8a963d','#929aa5'];
function el(tag,text,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;}
function svg(tag,attrs={},text){const n=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);if(text!==undefined)n.textContent=text;return n;}
function err(id,e){set(id,e?String(e.message||e):'');$(id).hidden=!e;}
function chart(rows){const key=$('metric').value,parts=LAN.slices(rows,key),total=LAN.sum(rows)[key],root=$('chart'),legend=$('legend');root.replaceChildren();legend.replaceChildren();root.append(svg('circle',{cx:140,cy:140,r:100,fill:'none',stroke:'currentColor','stroke-opacity':'.1','stroke-width':44}));let offset=0;
    parts.forEach((h,i)=>{const c=palette[i];const arc=svg('circle',{cx:140,cy:140,r:100,fill:'none',stroke:c,'stroke-width':44,pathLength:100,'stroke-dasharray':`${h.share*100} ${100-h.share*100}`,'stroke-dashoffset':-offset,transform:'rotate(-90 140 140)'});arc.append(svg('title',{},`${h.label}: ${LAN.amount(h.value)} (${(h.share*100).toFixed(1)}%)`));root.append(arc);offset+=h.share*100;const row=el('div',undefined,'legend-row'),sw=el('span',undefined,'swatch');sw.style.background=c;row.append(sw,el('span',h.label,'legend-label'),el('span',LAN.amount(h.value),'legend-value'),el('strong',(h.share*100).toFixed(1)+'%','legend-share'));legend.append(row);});
    root.append(svg('text',{x:140,y:138,'text-anchor':'middle',fill:'currentColor','font-size':23,'font-weight':600},raw===null?'—':LAN.amount(total)),svg('text',{x:140,y:158,'text-anchor':'middle',fill:'currentColor','font-size':12},key==='rx'?'Download':key==='tx'?'Upload':'Total traffic'));if(!parts.length)legend.append(el('p',raw===null?'Statistics unavailable.':'No recorded traffic.','muted'));
}
function render(){const grouping=$('group').value,rows=raw===null?[]:LAN.parse(raw,grouping).map(h=>{const alias=Aliases.resolve(aliases,h,grouping);return {...h,alias,label:alias||h.label};}),tot=LAN.sum(rows);for(const key of ['rx','tx','total'])set(key,raw===null?'—':LAN.amount(tot[key]));set('count',raw===null?'—':String(rows.length));chart(rows);const q=$('search').value.trim().toLowerCase(),visible=LAN.sort(rows,$('sort').value).filter(h=>[h.label,...h.ips,...h.macs].some(x=>x.toLowerCase().includes(q)));const nodes=visible.map(h=>{const tr=el('tr'),name=el('td');if(h.alias)name.append(el('strong',h.alias));const primary=grouping==='mac'&&h.macs.length?'mac':'ip',secondary=primary==='mac'?'ip':'mac';name.append(addresses(primary,h[primary==='mac'?'macs':'ips']),addresses(secondary,h[secondary==='mac'?'macs':'ips']));if(!h.macs.length)name.append(el('div','Unknown MAC','addresses'));tr.append(name);for(const k of ['rx','tx','total'])tr.append(el('td',LAN.amount(h[k])));const share=tot.total?h.total/tot.total:0,td=el('td',(share*100).toFixed(1)+'%'),track=el('div',undefined,'share-track'),fill=el('div',undefined,'share-fill');fill.style.width=(share*100)+'%';track.append(fill);td.append(track);tr.append(td,el('td',h.connections.toLocaleString()));return tr;});$('hosts').replaceChildren(...nodes);set('table-note',raw===null?'Statistics unavailable.':`${visible.length} of ${rows.length} recorded clients. Share is relative to all recorded traffic, including filtered-out clients.`);}
async function call(args){task=cockpit.spawn(args,{superuser:'require',err:'message'});try{return await task;}finally{task=null;}}
async function refresh(){if(closed)return;loadAliases();if(loading){pending=true;return;}clearTimeout(timer);loading=true;pending=false;$('refresh').disabled=true;const e=epoch,period=$('period').value;
    try{const data=await call(LAN.command(period));if(closed||e!==epoch)return;LAN.parse(data);raw=data;err('error',null);set('status',(period?'Period '+period:'Current period')+' · updated '+new Date().toLocaleTimeString());render();}
    catch(e1){if(!closed&&e===epoch){raw=null;render();err('error',`Unable to read nlbwmon statistics. Check administrative access, daemon/socket and nlbw command. ${e1.message||e1}`);set('status','Unavailable');}}
    finally{if(!closed&&e===epoch){try{const dates=LAN.periods(await call(['nlbw','-c','list']));if(!closed&&e===epoch){const options=[['','Current period'],...dates.map(x=>[x,'Starting '+x])];if(period&&!dates.includes(period))options.push([period,'Starting '+period+' (not listed)']);$('period').replaceChildren(...options.map(([v,t])=>{const o=el('option',t);o.value=v;return o;}));$('period').value=period;err('period-error',null);}}catch(e2){if(!closed&&e===epoch)err('period-error','Accounting-period list unavailable: '+(e2.message||e2));}}
        loading=false;$('refresh').disabled=false;if(!closed){if(pending||e!==epoch)refresh();else if(!$('period').value)timer=setTimeout(refresh,15000);}}
}
$('period').addEventListener('change',()=>{epoch++;raw=null;render();set('status','Loading…');err('error',null);refresh();});for(const id of ['group','metric','sort'])$(id).addEventListener('change',render);$('search').addEventListener('input',render);$('refresh').addEventListener('click',refresh);window.addEventListener('pagehide',()=>{closed=true;clearTimeout(timer);task?.close?.();aliasFile.close();});render();refresh();
