import test from 'node:test';
import assert from 'node:assert/strict';
import { createCuaApi } from '@deepseek-ai/dsh-cua/api';
import { observeWindow, clickAndObserve, fillAndVerify, invokeAndObserve, runWorkflow } from '../src/workflow.js';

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

// Short workflows use real public CUA objects; only the native dispatcher is simulated.
test('exact field predicate waits for delayed value without replaying setValue', async () => {
  const { window, calls } = await fixture(['[field] value=old', '[field] value=old', '[field] value=项目 A']);
  await window.getAccessibilityTree(); calls.length = 0;
  const result = await fillAndVerify(window, 'field', '项目 A', { pollMs:50, timeoutMs:400, verifyValue:(tree,text)=>tree === '[field] value=' + text });
  assert.equal(result.fieldVerification.status, 'matched');
  assert.deepEqual(calls.map(op=>op.method), ['setValue','getState','getState']);
});
test('predicate contract rejects async results and preserves observation for diagnosis', async () => {
  const { window } = await fixture();
  const result = await observeWindow(window, { expect:async()=>true });
  assert.equal(result.condition.status, 'error'); assert.match(result.condition.error, /boolean/);
  assert.equal(typeof result.tree, 'string');
});
test('local reads are bounded independently of time and unchanged reads back off', async () => {
  const { window, calls } = await fixture(['waiting']); calls.length=0;
  const result = await observeWindow(window, { expect:()=>false, pollMs:50, maxPollMs:100, maxReads:3, timeoutMs:1000, includeTree:false });
  assert.equal(result.condition.reason, 'read_limit'); assert.equal(result.metrics.accessibilityReads, 3);
  assert.equal(result.metrics.unchangedReads, 2); assert.ok(result.metrics.waitMs >= 140);
  assert.equal(result.tree, undefined); assert.equal(result.metrics.returnedTreeChars, 0);
  assert.equal(calls.length, 3);
});
test('observed default action uses native invoke with no pointer fallback', async () => {
  const { window, calls } = await fixture(); await window.getAccessibilityTree(); calls.length=0;
  const result = await invokeAndObserve(window, 'field', { expectText:'项目 A' });
  assert.equal(result.executed, true); assert.deepEqual(calls.map(op=>op.method), ['invoke','getState']);
});
test('one workflow resolves changed IDs from each fresh snapshot and returns compact evidence', async () => {
  const { window, calls } = await fixture(['[first] value=old', '[second] value=A', '[done] value=B']); calls.length=0;
  const result = await runWorkflow(window, [
    {kind:'fill', text:'A', resolveTarget:tree=>tree.startsWith('[first]') ? 'first' : [], expect:tree=>tree==='[second] value=A'},
    {kind:'fill', text:'B', resolveTarget:tree=>tree.startsWith('[second]') ? 'second' : [], expect:tree=>tree==='[done] value=B'},
  ], { includeImage:true });
  assert.equal(result.status, 'completed'); assert.equal(result.completedSteps, 2); assert.equal(result.tree, undefined);
  assert.deepEqual(calls.map(op=>op.method), ['getState','setValue','getState','setValue','getState','screenshot']);
  assert.deepEqual(calls.filter(op=>op.method==='setValue').map(op=>[op.params.elementId,op.params.snapshotId]), [['first','snapshot-0'],['second','snapshot-1']]);
  assert.equal(result.metrics.accessibilityReads, 3); assert.equal(result.metrics.screenshotCalls, 1);
  assert.ok(!JSON.stringify(result).includes('value=B'));
});
test('ambiguous target or failed precondition stops before any input', async () => {
  for (const step of [
    {kind:'invoke',resolveTarget:()=>['a','b'],expect:()=>true},
    {kind:'invoke',resolveTarget:()=>[],expect:()=>true},
    {kind:'invoke',before:()=>false,resolveTarget:()=> 'a',expect:()=>true},
  ]) {
    const { window, calls } = await fixture(); calls.length=0;
    const result = await runWorkflow(window,[step]);
    assert.equal(result.status,'stopped'); assert.equal(result.metrics.actionCalls,0);
    assert.deepEqual(calls.map(op=>op.method),['getState']);
  }
});
test('postcondition timeout prevents next input and retains fresh recovery state', async () => {
  const { window, calls } = await fixture(['waiting']); calls.length=0;
  const step={kind:'invoke',resolveTarget:()=> 'field',expect:()=>false};
  const result=await runWorkflow(window,[step,step],{timeoutMs:0});
  assert.equal(result.reason,'postcondition');assert.equal(result.completedSteps,0);
  assert.equal(result.tree,'waiting');assert.match(result.recovery,/重放/);
  assert.deepEqual(calls.map(op=>op.method),['getState','invoke','getState']);
});
test('uncertain input is not replayed, and obsolete pre-action tree is discarded', async () => {
  let actions=0;
  const window={windowId:'window',getAccessibilityTree:async()=> '[field]',invoke:async()=>{actions++;throw new Error('partial input');}};
  const step={kind:'invoke',resolveTarget:()=> 'field',expect:()=>true};
  const result=await runWorkflow(window,[step,step]);
  assert.equal(actions,1);assert.equal(result.reason,'action_error');assert.equal(result.steps[0].inputUncertain,true);
  assert.equal(result.tree,undefined);assert.match(result.error,/partial input/);
});
test('failure to observe posted input never triggers a second action', async () => {
  let actions=0, reads=0;
  const window={getAccessibilityTree:async()=>{if(reads++)throw new Error('lost window');return '[field]';},invoke:async()=>{actions++;return {dispatched:true};}};
  const step={kind:'invoke',resolveTarget:()=> 'field',expect:()=>true};
  const result=await runWorkflow(window,[step,step]);
  assert.equal(actions,1);assert.equal(result.steps[0].executed,true);assert.equal(result.tree,undefined);
  assert.equal(result.status,'stopped');assert.match(result.error,/lost window/);
});
test('cancel during input stops workflow and never captures an image or another input', async () => {
  const controller=new AbortController();let images=0, actions=0;
  const window={getAccessibilityTree:async()=> '[field]',invoke:async()=>{actions++;controller.abort(new Error('user stop'));return {dispatched:true};},getScreenshot:async()=>{images++;}};
  const step={kind:'invoke',resolveTarget:()=> 'field',expect:()=>true};
  const result=await runWorkflow(window,[step,step],{signal:controller.signal,includeImage:true});
  assert.equal(result.status,'cancelled');assert.equal(actions,1);assert.equal(images,0);assert.equal(result.tree,undefined);
});
test('non-dispatched action does not complete workflow despite matching text', async () => {
  let actions=0;
  const window={getAccessibilityTree:async()=> '[field]',invoke:async()=>{actions++;return {dispatched:false};}};
  const step={kind:'invoke',resolveTarget:()=> 'field',expect:()=>true};
  const result=await runWorkflow(window,[step,step]);
  assert.equal(result.reason,'not_dispatched');assert.equal(result.completedSteps,0);assert.equal(actions,1);
});
test('whole program budget is checked after reads and before dispatch', async () => {
  let actions=0;
  const window={getAccessibilityTree:async()=>{await new Promise(resolve=>setTimeout(resolve,30));return '[field]';},invoke:async()=>{actions++;}};
  const step={kind:'invoke',resolveTarget:()=> 'field',expect:()=>true};
  const result=await runWorkflow(window,[step],{budgetMs:10});
  assert.equal(result.reason,'budget');assert.equal(actions,0);
});
test('invalid later step is rejected before first input, and empty budget performs no reads', async () => {
  const { window, calls } = await fixture(); calls.length=0;
  const step={kind:'invoke',resolveTarget:()=> 'field',expect:()=>true};
  await assert.rejects(runWorkflow(window,[step,{...step,kind:'fill',text:'A\nB'}]),/单行/);
  assert.equal(calls.length,0);
  const result=await runWorkflow(window,[step],{budgetMs:0});assert.equal(result.reason,'budget');assert.equal(calls.length,0);
});
test('field verification and a separate UI condition report independent evidence', async () => {
  const {window}=await fixture(['[field] value=A']);await window.getAccessibilityTree();
  const result=await fillAndVerify(window,'field','A',{timeoutMs:0,expectText:'saved',verifyValue:(tree,text)=>tree==='[field] value='+text});
  assert.equal(result.fieldVerification.status,'matched');assert.equal(result.observation.condition.status,'timeout');
});
test('failed dispatch observes once without waiting for a value that was not sent', async () => {
  let reads=0;const window={setValue:async()=>({dispatched:false}),getAccessibilityTree:async()=>{reads++;return 'old';}};
  const result=await fillAndVerify(window,'field','A',{verifyValue:()=>false});
  assert.equal(result.fieldVerification.status,'unverified');assert.equal(reads,1);
});
test('postcondition callback error retains fresh state and stops later input', async () => {
  const {window,calls}=await fixture(['[field] value=A']);calls.length=0;
  const step={kind:'invoke',resolveTarget:()=>'field',expect:()=>{throw new Error('changed format');}};
  const result=await runWorkflow(window,[step,step]);
  assert.equal(result.reason,'postcondition');assert.equal(result.tree,'[field] value=A');
  assert.equal(result.steps[0].condition.error,'changed format');
  assert.equal(calls.filter(op=>op.method==='invoke').length,1);
});
test('budget expiring during input stops before further reads or input', async () => {
  let reads=0,actions=0;
  const window={getAccessibilityTree:async()=>{reads++;return '[field]';},invoke:async()=>{actions++;await new Promise(resolve=>setTimeout(resolve,30));return {dispatched:true};}};
  const step={kind:'invoke',resolveTarget:()=>'field',expect:()=>true};
  const result=await runWorkflow(window,[step,step],{budgetMs:10});
  assert.equal(result.reason,'budget');assert.equal(result.tree,undefined);
  assert.equal(actions,1);assert.equal(reads,1);assert.equal(result.steps[0].executed,true);
});
test('final screenshot failure preserves verified steps without replaying input', async () => {
  let actions=0;
  const window={getAccessibilityTree:async()=>'[field]',invoke:async()=>{actions++;return {dispatched:true};},getScreenshot:async()=>{throw new Error('attachment unavailable');}};
  const result=await runWorkflow(window,[{kind:'invoke',resolveTarget:()=>'field',expect:()=>true}],{includeImage:true});
  assert.equal(result.status,'stopped');assert.equal(result.completedSteps,1);
  assert.match(result.error,/attachment unavailable/);assert.equal(actions,1);assert.equal(result.tree,'[field]');
});
