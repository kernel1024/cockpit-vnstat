'use strict';
const Aliases=(()=>{
    const path='/var/lib/cockpit-vnstat/aliases.json';
    const empty=()=>({version:1,mac:Object.create(null),ip:Object.create(null)});
    function key(type,address){
        if(typeof address!=='string')throw Error('Invalid address');
        if(type==='mac'&&/^(?:[0-9a-f]{2}:){5}[0-9a-f]{2}$/i.test(address)&&address!=='00:00:00:00:00:00')return address.toLowerCase();
        if(type==='ip'){
            if(/^(?:0|[1-9]\d{0,2})(?:\.(?:0|[1-9]\d{0,2})){3}$/.test(address)&&address.split('.').every(n=>Number(n)<=255))return address;
            if(/^[0-9a-f:.]+$/i.test(address)&&address.includes(':'))try{return new URL('http://['+address+']/').hostname.slice(1,-1);}catch(_){}
        }
        throw Error('Invalid '+type+' address');
    }
    function name(value){if(typeof value!=='string'||value.trim().length>100||/[\x00-\x1f\x7f]/.test(value))throw Error('Use up to 100 characters without control characters.');return value.trim();}
    function parse(raw){
        const out=empty();if(raw===null)return out;
        const d=JSON.parse(raw);if(!d||d.version!==1)throw Error('Unsupported alias file format');
        for(const type of ['mac','ip']){
            if(!d[type]||typeof d[type]!=='object'||Array.isArray(d[type]))throw Error('Invalid alias map');
            for(const [address,value] of Object.entries(d[type])){const k=key(type,address),v=name(value);if(!v||Object.hasOwn(out[type],k))throw Error('Empty or duplicate alias');out[type][k]=v;}
        }
        return out;
    }
    function get(d,type,address){try{return d[type][key(type,address)]||'';}catch(_){return '';}}
    function update(d,type,address,value,expected){const k=key(type,address),v=name(value);if(get(d,type,k)!==expected)throw Error('This alias changed in another session. Close and reopen the editor.');const next=parse(JSON.stringify(d));if(v)next[type][k]=v;else delete next[type][k];return next;}
    function resolve(d,h,grouping){
        const match=(type,addresses)=>[...new Set(addresses.map(a=>get(d,type,a)).filter(Boolean))];
        const order=grouping==='ip'?[['ip',h.ips],['mac',h.macs]]:[['mac',h.macs],['ip',h.ips]];
        for(const [type,addresses] of order){const found=match(type,addresses);if(found.length)return found.length===1?found[0]:'';}
        return '';
    }
    function read(file){return new Promise((resolve,reject)=>file.read().then((raw,tag)=>{try{resolve({data:parse(raw),tag});}catch(e){reject(e);}},reject));}
    async function save(file,type,address,value,expected){const {data,tag}=await read(file);const next=update(data,type,address,value,expected);const raw=JSON.stringify(next,null,2)+'\n';if(new TextEncoder().encode(raw).length>1048576)throw Error('Alias file would exceed 1 MiB');await file.replace(raw,tag);return next;}
    return {path,empty,key,name,parse,get,update,resolve,read,save};
})();
if(typeof module!=='undefined')module.exports=Aliases;
