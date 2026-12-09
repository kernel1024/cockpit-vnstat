'use strict';
const LAN = (() => {
    const validMac = value => typeof value === 'string' && /^(?:[0-9a-f]{2}:){5}[0-9a-f]{2}$/i.test(value) && value !== '00:00:00:00:00:00';
    const counter = v => {
        if (typeof v === 'string' && /^\d+$/.test(v)) v = Number(v);
        if (!Number.isSafeInteger(v) || v < 0) throw Error('Invalid or excessively large nlbw counter');
        return v;
    };
    const datePattern = /^\d{4}-\d{2}-\d{2}$/;
    function periods(raw) {
        const lines=raw.trim().split(/\s+/).filter(Boolean);
        if (lines.some(x=>!datePattern.test(x))) throw Error('Unexpected nlbw database list');
        return [...new Set(lines)].sort().reverse();
    }
    function command(period='') {
        if (period && !datePattern.test(period)) throw Error('Invalid accounting period');
        return ['nlbw','-c','json','-g','family,mac,ip',...(period?['-t',period]:[])];
    }
    function parse(raw, grouping='mac') {
        if (!['mac','ip'].includes(grouping)) throw Error('Unknown grouping');
        const d=JSON.parse(raw);
        if (!Array.isArray(d.columns)||!Array.isArray(d.data)) throw Error('Invalid nlbw JSON');
        const fields=Object.fromEntries(d.columns.map((c,i)=>[c,i]));
        for (const k of ['family','mac','ip','rx_bytes','tx_bytes','conns']) if (!Object.hasOwn(fields,k)) throw Error('Missing nlbw column: '+k);
        const map=new Map();
        for (const row of d.data) {
            if (!Array.isArray(row)||row.length!==d.columns.length) throw Error('Invalid nlbw row');
            const ip=row[fields.ip], family=row[fields.family], rawMac=row[fields.mac];
            if (typeof ip!=='string'||!ip||![4,6].includes(Number(family))) throw Error('Invalid nlbw host');
            const mac=validMac(rawMac)?rawMac.toLowerCase():null;
            const key=grouping==='mac'&&mac?'mac:'+mac:'ip:'+family+':'+ip;
            if (!map.has(key)) map.set(key,{key,macs:new Set(),ips:new Set(),rx:0,tx:0,connections:0});
            const host=map.get(key);if(mac)host.macs.add(mac);host.ips.add(ip);
            host.rx+=counter(row[fields.rx_bytes]);host.tx+=counter(row[fields.tx_bytes]);host.connections+=counter(row[fields.conns]);
        }
        return [...map.values()].map(h=>{const macs=[...h.macs].sort(),ips=[...h.ips].sort();return {...h,macs,ips,total:h.rx+h.tx,label:grouping==='mac'&&macs.length?macs[0]:ips[0]};});
    }
    function sum(rows) { return rows.reduce((a,h)=>({rx:a.rx+h.rx,tx:a.tx+h.tx,total:a.total+h.total,connections:a.connections+h.connections}),{rx:0,tx:0,total:0,connections:0}); }
    function sort(rows,key='total') {return [...rows].sort((a,b)=>b[key]-a[key]||a.key.localeCompare(b.key));}
    function slices(rows,key='total',limit=7) {
        const ranked=sort(rows,key).filter(h=>h[key]>0),total=ranked.reduce((n,h)=>n+h[key],0);
        const result=ranked.slice(0,limit).map(h=>({key:h.key,label:h.label,value:h[key]}));
        if(ranked.length>limit)result.push({key:'other',label:'Other ('+(ranked.length-limit)+')',value:ranked.slice(limit).reduce((n,h)=>n+h[key],0)});
        return result.map(h=>({...h,share:h.value/total}));
    }
    function amount(n){if(!Number.isFinite(n))return '—';const units=['B','KB','MB','GB','TB','PB'];let i=0;while(n>=1000&&i<units.length-1){n/=1000;i++;}return `${n.toLocaleString(undefined,{maximumFractionDigits:i?2:0})} ${units[i]}`;}
    return {periods,command,parse,sum,sort,slices,amount};
})();
if(typeof module!=='undefined')module.exports=LAN;
