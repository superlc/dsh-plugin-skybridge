import test from 'node:test';
import assert from 'node:assert/strict';
import { createCuaApi } from '@deepseek-ai/dsh-cua/api';
import { observeWindow, clickAndObserve, fillAndVerify } from '../src/workflow.js';

async function fixture(trees = ['[field] value=项目 A']) {
  const calls = []; let reads = 0;
  const capabilities = { platform:'darwin',permissions:{accessibility:true,screenRecording:true},appLevelAccessibility:true,systemInput:false,methods:[],keyboard:['app','window'],browser:false,coordinateSpace:'screenshot-pixels',sessionLocked:false };
  const cua = createCuaApi(async op => {
    calls.push(op);
    switch (op.method) {
      case 'getCapabilities': return capabilities;
      case 'getApp': return {appHandle:'handle',name:'Editor',running:true};
      case 'getState': return {appHandle:'handle',windowId:'window',snapshotId:'snapshot-'+reads,tree:trees[Math.min(reads++,trees.length-1)],windows:[],truncated:false};
      case 'screenshot': return {attachmentId:'image',path:'/virtual/image.png',width:800,height:600};
      default: return {dispatched:true};
    }
  });
  const app = await cua.getApp('Editor'); const window = await app.getWindow('window');
  return {window,calls};
}
test('actual installed object API: known click + final AX state + one screenshot',async()=>{
  const {window,calls}=await fixture(); await window.getAccessibilityTree(); calls.length=0;
  const r=await clickAndObserve(window,'field',{expectText:'项目 A',includeImage:true});
  assert.deepEqual(calls.map(x=>x.method),['click','getState','screenshot']);
  assert.equal(calls[0].params.snapshotId,'snapshot-0'); assert.equal(calls[0].params.windowId,'window');
  assert.equal(r.observation.condition.status,'matched'); assert.equal(r.observation.image.attachmentId,'image');
});
test('actual installed setValue and predicate verify one field in one program',async()=>{
  const {window,calls}=await fixture();await window.getAccessibilityTree();calls.length=0;
  const r=await fillAndVerify(window,'field','项目 A',{verifyValue:(tree,text)=>tree==='[field] value='+text});
  assert.deepEqual(calls.map(x=>x.method),['setValue','getState']);assert.equal(r.fieldVerification.status,'matched');
});
test('matching visible text does not fabricate exact field success',async()=>{
  const {window}=await fixture();await window.getAccessibilityTree();
  const r=await fillAndVerify(window,'field','项目 A',{expectText:'项目 A'});
  assert.equal(r.fieldVerification.status,'unverified');assert.equal(r.observation.condition.scope,'accessibility_text');
});
test('bounded local polling sends input once and captures only final image',async()=>{
  const {window,calls}=await fixture(['old','loading','完成']);await window.getAccessibilityTree();calls.length=0;
  const r=await clickAndObserve(window,'field',{expectText:'完成',timeoutMs:400,pollMs:50,includeImage:true});
  assert.equal(r.observation.metrics.accessibilityReads,2);
  assert.equal(calls.filter(x=>x.method==='click').length,1);assert.equal(calls.filter(x=>x.method==='screenshot').length,1);
});
test('zero polling budget still reads once and returns timeout',async()=>{
  const {window,calls}=await fixture(['loading']);calls.length=0;
  const r=await observeWindow(window,{expectText:'完成',timeoutMs:0});
  assert.equal(r.condition.status,'timeout');assert.deepEqual(calls.map(x=>x.method),['getState']);
});
test('read failure after posted input returns evidence without retry',async()=>{
  let inputs=0;const window={click:async()=>{inputs++;return {success:true};},getAccessibilityTree:async()=>{throw new Error('window moved');}};
  const r=await clickAndObserve(window,'field');assert.equal(inputs,1);assert.equal(r.action.success,true);assert.match(r.observationError,/window moved/);
});
test('partial native failure is never retried or labeled as no input',async()=>{
  let inputs=0;await assert.rejects(clickAndObserve({click:async()=>{inputs++;throw new Error('partial');}},'field'),/部分输入/);assert.equal(inputs,1);
});
test('invalid wait settings and multiline fields fail before input',async()=>{
  let sent=false;const window={click:async()=>{sent=true;},setValue:async()=>{sent=true;}};
  await assert.rejects(clickAndObserve(window,'field',{timeoutMs:6000}));
  await assert.rejects(fillAndVerify(window,'field',String.fromCharCode(10)));
  assert.equal(sent,false);
});
test('cancelled wait stops reads and issues no screenshot',async()=>{
  const abort=new AbortController();let reads=0;let images=0;
  const result=observeWindow({getAccessibilityTree:async()=>{reads++;abort.abort(new Error('stop'));return 'waiting';},getScreenshot:async()=>{images++;}},{expectText:'完成',signal:abort.signal,includeImage:true});
  await assert.rejects(result,/stop/);assert.equal(reads,1);assert.equal(images,0);
});
test('stale element ID is refused by the real CUA facade before dispatch',async()=>{
  const {window,calls}=await fixture();calls.length=0;
  await assert.rejects(fillAndVerify(window,'field','A'),/Read getAccessibilityTree/);assert.equal(calls.length,0);
});

test('dispatched=false never claims exact field success even if the expected value is present',async()=>{
  const r=await fillAndVerify({windowId:'window',setValue:async()=>({dispatched:false}),getAccessibilityTree:async()=> '[field] value=A'},'field','A',{verifyValue:()=>true});
  assert.equal(r.executed,false);assert.equal(r.fieldVerification.status,'unverified');
});
test('verification callback failure preserves posted-input and observation evidence',async()=>{
  const r=await fillAndVerify({windowId:'window',setValue:async()=>({dispatched:true}),getAccessibilityTree:async()=> '[field] value=A'},'field','A',{verifyValue:()=>{throw new Error('format changed');}});
  assert.equal(r.executed,true);assert.equal(r.observation.tree,'[field] value=A');assert.equal(r.verificationError,'format changed');assert.equal(r.fieldVerification.status,'unverified');
});
