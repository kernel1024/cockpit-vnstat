'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),L=require('../ui/lan-data');
const mac='02:00:00:00:00:01',zero='00:00:00:00:00:00';
const fixture=JSON.stringify({columns:['tx_bytes','ip','conns','mac','family','rx_bytes'],data:[[10,'192.168.1.2',2,mac,4,50],[20,'fd00::2',1,mac,6,40],[5,'192.168.1.3',2,zero,4,10],[4,'192.168.1.4',1,zero,4,9]]});
test('column order and dual stack grouping; unknown MACs kept separate',()=>{const r=L.parse(fixture);a.equal(r.length,3);a.equal(r[0].total,120);a.equal(r[0].label,mac);a.equal(r[1].label,"192.168.1.3");a.equal(r[0].connections,3);a.deepEqual(r[0].ips,['192.168.1.2','fd00::2']);a.equal(L.sum(r).total,148);a.equal(L.parse(fixture,'ip').length,4);});
test('direction, sorting and Other preserve totals',()=>{const r=L.parse(fixture),s=L.slices(r,'rx',1);a.equal(s[0].value,90);a.equal(s[1].value,19);a.ok(Math.abs(s.reduce((a,h)=>a+h.share,0)-1)<1e-10);a.equal(L.sort(r,'tx')[0].tx,30);a.deepEqual(L.slices([]),[]);});
test('period list and argument validation',()=>{a.deepEqual(L.periods('2026-11-01\n2026-12-01\n2026-11-01\n'),['2026-12-01','2026-11-01']);a.deepEqual(L.command('2026-11-01'),['nlbw','-c','json','-g','family,mac,ip','-t','2026-11-01']);a.throws(()=>L.command('x;bad'));a.throws(()=>L.periods('bad'));});
test('empty database and malformed counters',()=>{a.deepEqual(L.parse(JSON.stringify({...JSON.parse(fixture),data:[]})),[]);const d=JSON.parse(fixture);d.data[0][0]=-1;a.throws(()=>L.parse(JSON.stringify(d)));a.throws(()=>L.parse('{"columns":[],"data":[]}'));});
