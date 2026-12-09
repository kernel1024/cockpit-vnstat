'use strict';
const Traffic=(()=>{
    const valid=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0;
    function amount(n,rate=false){if(!valid(n))return '—';const units=rate?['bit/s','kbit/s','Mbit/s','Gbit/s','Tbit/s']:['B','KB','MB','GB','TB','PB'];let i=0;while(n>=1000&&i<units.length-1){n/=1000;i++;}return `${n.toLocaleString(undefined,{maximumFractionDigits:i?2:0})} ${units[i]}`;}
    function links(raw){const rows=JSON.parse(raw);if(!Array.isArray(rows))throw Error('Unexpected ip link output');return new Map(rows.filter(r=>typeof r.ifname==='string'&&Number.isInteger(r.ifindex)).map(r=>{const s=r.stats64||r.stats||{};return [r.ifname,{index:r.ifindex,state:r.operstate||'UNKNOWN',rx:valid(s.rx?.bytes)?s.rx.bytes:null,tx:valid(s.tx?.bytes)?s.tx.bytes:null}];}));}
    function rate(a,b,seconds){if(!a||!b||a.index!==b.index||seconds<=0||seconds>15||!valid(a.rx)||!valid(a.tx)||!valid(b.rx)||!valid(b.tx)||b.rx<a.rx||b.tx<a.tx)return null;return {rx:(b.rx-a.rx)*8/seconds,tx:(b.tx-a.tx)*8/seconds};}
    function database(raw){const d=JSON.parse(raw);if(String(d.jsonversion)!=='2'||!Array.isArray(d.interfaces))throw Error('Requires vnStat JSON schema 2 (vnStat 2.x).');return new Map(d.interfaces.filter(i=>typeof i.name==='string'&&i.traffic).map(i=>[i.name,i]));}
    const pad=n=>String(n).padStart(2,'0');
    function date(e){const d=e?.date,t=e?.time;if(!d||!Number.isInteger(d.year))return 'Unknown date';return `${d.year}${d.month!=null?'-'+pad(d.month):''}${d.day!=null?'-'+pad(d.day):''}${t?' '+pad(t.hour)+':'+pad(t.minute):''}`;}
    function entries(i,period,limit){return (Array.isArray(i?.traffic?.[period])?i.traffic[period]:[]).filter(e=>valid(e.rx)&&valid(e.tx)&&e.date).slice().sort((a,b)=>Number.isFinite(a.timestamp)&&Number.isFinite(b.timestamp)?a.timestamp-b.timestamp:date(a).localeCompare(date(b))).slice(-limit);}
    function latest(i,period){return entries(i,period,1)[0]||null;}
    function total(e){return valid(e?.rx)&&valid(e?.tx)?e.rx+e.tx:null;}
    function names(l,d){return [...new Set([...l.keys(),...d.keys()])].sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));}
    function preferred(l,d){const ns=names(l,d);return ns.find(n=>/^wwan/i.test(n)&&l.has(n))||ns.find(n=>n!=='lo'&&d.has(n)&&l.has(n))||ns.find(n=>n!=='lo'&&l.has(n))||ns[0]||'';}
    return {amount,links,rate,database,date,entries,latest,total,names,preferred};
})();
if(typeof module!=='undefined')module.exports=Traffic;
