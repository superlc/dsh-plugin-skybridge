import test from 'node:test';
import assert from 'node:assert/strict';
import { NativeSessions } from '../src/native-sessions.js';
import { PanelState, SkybridgeUI } from '../src/panel.js';
import { Context } from '@deepseek-ai/cordis';
import { remoteMethods } from '@deepseek-ai/dsh-typert-protocol';
function fixture() {
  const releases=[];const ctx={get:()=>({releaseInputs:async agent=>{releases.push(agent.id);}})};
  const sessions=new NativeSessions(ctx);const agent={id:'one'};
  const exec={name:'cua',agent,signal:new AbortController().signal,arguments:{method:'click'},rootCallId:'root',parent:{}};
  return {sessions,agent,exec,releases};
}
test('native calls need no extra start call and do not grant permissions',async()=>{
  const {sessions,exec}=fixture();await sessions.execute(exec,async()=>({isError:false}));
  assert.equal(sessions.status('one').engine,'next-cua');assert.equal(sessions.status('one').connected,true);await sessions.dispose();
});
test('stop aborts in-flight CUA, drains it, releases input, blocks later calls',async()=>{
  const {sessions,exec,releases,agent}=fixture();const original=exec.signal;
  const running=sessions.execute(exec,()=>new Promise((resolve,reject)=>{exec.signal.addEventListener('abort',()=>reject(exec.signal.reason),{once:true});}));
  await Promise.resolve();const stopped=sessions.stop('one');await assert.rejects(running,/停止/);await stopped;
  assert.deepEqual(releases,['one']);assert.equal(exec.signal,original);assert.match(sessions.guard(exec),/停止/);
  sessions.start(agent);assert.equal(sessions.guard(exec),undefined);await sessions.dispose();
});
test('stop before any operation blocks future CUA in that conversation',async()=>{
  const {sessions,exec}=fixture();await sessions.stop('one');assert.match(sessions.guard(exec),/停止/);await sessions.dispose();
});
test('concurrent stop returns a complete status to both callers',async()=>{
  const {sessions,agent}=fixture();sessions.start(agent);const [a,b]=await Promise.all([sessions.stop('one'),sessions.stop('one')]);
  assert.equal(a.stopped,true);assert.equal(b.stopped,true);await sessions.dispose();
});
test('cleanup failure stays visible and session remains stopped',async()=>{
  const {sessions,agent}=fixture();sessions.ctx.get=()=>({releaseInputs:async()=>{throw new Error('release failed');}});sessions.start(agent);
  await assert.rejects(sessions.stop('one'),/release failed/);assert.equal(sessions.status('one').stopped,true);
  await assert.rejects(sessions.dispose(),AggregateError);
});
test('caller cancellation remains fused and original signal is restored',async()=>{
  const {sessions,exec}=fixture();const abort=new AbortController();exec.signal=abort.signal;
  await sessions.execute(exec,async()=>{abort.abort();assert.equal(exec.signal.aborted,true);});assert.equal(exec.signal,abort.signal);await sessions.dispose();
});
test('different conversations cannot interleave desktop actions within a turn',async()=>{
  const {sessions,exec}=fixture();await sessions.execute(exec,async()=>{});
  const other={...exec,agent:{id:'two'}};assert.match(sessions.guard(other),/另一个/);
  sessions.endTurn('one');assert.equal(sessions.guard(other),undefined);await sessions.dispose();
});
test('settled event never counts as task/call success and cannot revive stopped state',async()=>{
  const {sessions,agent}=fixture();sessions.start(agent);let finish;
  sessions.submitted({sessionId:'one',method:'click',target:{appName:'Editor'},finished:new Promise(r=>{finish=r;})});
  await sessions.stop('one');finish({windowId:'late'});await Promise.resolve();
  assert.equal(sessions.status('one').windowId,undefined);assert.equal(sessions.status('one').metrics.succeededCalls,0);await sessions.dispose();
});
test('metrics distinguish failures and count programs once per root call',async()=>{
  const {sessions,agent,exec}=fixture();sessions.start(agent);
  sessions.result(exec,{isError:false});sessions.result({...exec,arguments:{method:'getState'}},{isError:true});
  const m=sessions.status('one').metrics;assert.equal(m.nativeCalls,2);assert.equal(m.failedCalls,1);assert.equal(m.programCalls,1);assert.equal(m.accessibilityReads,1);await sessions.dispose();
});
test('side panel state and versions isolate different conversations',async()=>{
  const {sessions,agent}=fixture();const panel=new PanelState(sessions);sessions.start(agent);
  sessions.submitted({sessionId:'one',method:'typeText',target:{appName:'Private app'},finished:Promise.resolve({})});
  assert.equal(panel.snapshot('two').state.app,undefined);assert.equal(panel.snapshot('two').state.operations.length,0);assert.equal(panel.snapshot('two').version,0);
  assert.equal(JSON.stringify(panel.snapshot('one')).includes('typed text'),false);panel.dispose();await sessions.dispose();
});
test('cancelled panel polling removes event listeners',async()=>{
  const {sessions}=fixture();const panel=new PanelState(sessions);const abort=new AbortController();
  const waiting=panel.wait('one',0,abort.signal);abort.abort();await assert.rejects(waiting);assert.equal(panel.listenerCount('change'),0);panel.dispose();await sessions.dispose();
});
test('actual installed remote reflection exposes only authenticated monitor controls',async()=>{
  const {sessions}=fixture();const panel=new PanelState(sessions);const ctx=new Context();const ui=new SkybridgeUI(ctx,sessions,panel);
  assert.deepEqual(remoteMethods(ui).map(x=>x.method).sort(),['command','connect','watch']);
  for(const peer of [undefined,{principal:{kind:'agent'},interactions:'answer'},{principal:{kind:'owner'},interactions:'none'}]) assert.throws(()=>ui.check.call({ctx:{invocation:{peer}}},'one'),/用户界面/);
  panel.dispose();await sessions.dispose();
});
test('model/UI cannot inject input or application grants through panel commands',async()=>{
  let called=false;const receiver={check(){},sessions:{stop(){called=true;}},panel:{snapshot(){}}};const signal=new AbortController().signal;
  await assert.rejects(SkybridgeUI.prototype.command.call(receiver,'one',{command:'approve'},signal));
  await assert.rejects(SkybridgeUI.prototype.command.call(receiver,'one',{command:'stop',text:'secret'},signal));assert.equal(called,false);
});
