import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { PassThrough, Writable } from 'node:stream';
import { NativeBridge } from '../src/bridge.js';
const tick = () => new Promise(resolve => setImmediate(resolve));
function fixture() {
 const child = new EventEmitter(); child.stdout = new PassThrough(); child.stderr = new PassThrough(); const sent = [];
 child.stdin = new Writable({write(data,_,done){sent.push(JSON.parse(data));done();}}); child.kill = () => {child.killed = true;};
 let spawns = 0; const bridge = new NativeBridge({executable:'/bundled/Skybridge',checkFile:async()=>{},spawnProcess:()=>{spawns++;return child;}});
 return {bridge,child,sent,spawns:()=>spawns};
}
test('coalesces launches and handles split UTF-8 JSON lines', async () => {
 const {bridge,child,sent,spawns} = fixture(); const a = bridge.request('status'); const b = bridge.request('open'); await tick();
 assert.equal(spawns(),1); const line = JSON.stringify({id:sent[0].id,result:{message:'你好'}})+'\n'; const bytes=Buffer.from(line); const cut=bytes.indexOf(Buffer.from('你'))+1;
 child.stdout.write(bytes.subarray(0,cut)); child.stdout.write(bytes.subarray(cut)); child.stdout.write(JSON.stringify({id:sent[1].id,result:{active:false}})+'\n');
 assert.equal((await a).message,'你好'); assert.equal((await b).active,false); bridge.close();
});
test('abort withdraws native confirmation, ignores late reply, clears pending requests', async () => {
 const {bridge,child,sent} = fixture(); const abort = new AbortController(); const request = bridge.request('action',{}, {signal:abort.signal}); await tick(); abort.abort(new Error('cancelled'));
 await assert.rejects(request,/cancelled/); assert.equal(sent[1].method,'cancel'); assert.equal(sent[1].params.requestId,sent[0].id);
 child.stdout.write(JSON.stringify({id:sent[0].id,result:{executed:true}})+'\n'); assert.equal(bridge.pending.size,0); bridge.close();
});
test('timeout withdraws native confirmation', async () => { const {bridge,sent} = fixture(); await assert.rejects(bridge.request('action',{}, {timeout:10}),/超时/); assert.equal(sent.at(-1).method,'cancel'); bridge.close(); });
test('helper crash rejects all pending operations', async () => {
 const {bridge,child} = fixture(); const request = bridge.request('observe'); await tick(); child.emit('exit',1); await assert.rejects(request,/退出/); assert.equal(bridge.pending.size,0);
});
test('malformed helper response fails closed', async () => { const {bridge,child} = fixture(); const request=bridge.request('observe'); await tick(); child.stdout.write('{bad}\n'); await assert.rejects(request,/协议/); assert.ok(child.killed); });
test('disposing during file preflight never spawns a late helper', async () => {
 let release; let spawned=false; const bridge=new NativeBridge({checkFile:()=>new Promise(r=>release=r),spawnProcess:()=>{spawned=true;}});
 const pending=bridge.request('open'); await tick(); bridge.close(); release(); await assert.rejects(pending,/停用/); assert.equal(spawned,false);
});
test('pre-aborted request does not launch or send', async () => { const {bridge,spawns}=fixture(); const controller=new AbortController(); controller.abort(); await assert.rejects(bridge.request('open',{}, {signal:controller.signal})); assert.equal(spawns(),0); });
test('cancelled action keeps the transport alive for the next request', async () => {
 const {bridge,child,sent,spawns}=fixture(); const abort=new AbortController(); const events=[]; bridge.on('event',e=>events.push(e));
 const first=bridge.request('action',{}, {signal:abort.signal}); await tick(); abort.abort(new Error('cancelled'));
 await assert.rejects(first,/cancelled/);
 const next=bridge.request('observe'); await tick(); const id=sent.at(-1).id;
 child.stdout.write(JSON.stringify({id:sent[0].id,error:'操作取消'})+'\n');
 child.stdout.write(JSON.stringify({id,result:{frameId:'new'}})+'\n');
 assert.equal((await next).frameId,'new'); assert.equal(spawns(),1); assert.equal(events.length,0); bridge.close();
});
