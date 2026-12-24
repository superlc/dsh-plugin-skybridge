import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { Context } from '@deepseek-ai/cordis';
import { remoteMethods } from '@deepseek-ai/dsh-typert-protocol';
import { PanelState, SkybridgeUI } from '../src/panel.js';

function fixture() {
  const controller = { bridge: new EventEmitter(), owner: { id: 'one' } };
  const panel = new PanelState(controller); panel.bind(controller.owner);
  return {controller,panel};
}
test('panel snapshots isolate images and approval details between conversations',()=>{
  const {panel,controller}=fixture();
  controller.bridge.emit('event',{event:'ui',message:{type:'frame',jpeg:'private-image'}});
  controller.bridge.emit('event',{event:'ui',message:{type:'approval',requestId:4,action:{text:'private'}}});
  assert.equal(panel.snapshot('one').frame.jpeg,'private-image');
  assert.equal(panel.snapshot('two').frame,undefined);
  assert.equal(panel.snapshot('two').approval,undefined);
  assert.equal(panel.snapshot('two').occupied,true); panel.dispose();
});
test('stopping clears retained screen and approval, and wakes the state reader',async()=>{
  const {panel,controller}=fixture();
  controller.bridge.emit('event',{event:'ui',message:{type:'frame',jpeg:'image'}});
  const pending=panel.wait('one',panel.version,new AbortController().signal);
  controller.bridge.emit('event',{event:'stopped',reason:'User stopped'});
  const value=await pending;
  assert.equal(value.frame,undefined);assert.equal(value.approval,undefined);assert.equal(value.state.active,false);
  panel.dispose();
});
test('cancelled subscriptions remove listeners immediately',async()=>{
  const {panel}=fixture();const abort=new AbortController();
  const waiting=panel.wait('one',panel.version,abort.signal);abort.abort();
  await assert.rejects(waiting);assert.equal(panel.listenerCount('change'),0);panel.dispose();
});
test('source-mode SDK registers exactly three UI methods and no authority tool',()=>{
  const {panel,controller}=fixture();const ctx=new Context();const ui=new SkybridgeUI(ctx,controller,panel);
  assert.deepEqual(remoteMethods(ui).map(x=>x.method).sort(),['command','connect','watch']);panel.dispose();
});
test('UI authority requires an answering owner Peer',()=>{
  const check=SkybridgeUI.prototype.check;
  for(const peer of [undefined,{principal:{kind:'owner'},interactions:'none'},{principal:{kind:'agent'},interactions:'answer'}]) {
    assert.throws(()=>check.call({ctx:{invocation:peer?{peer}:undefined}},'one'),/用户界面/);
  }
  assert.doesNotThrow(()=>check.call({ctx:{invocation:{peer:{principal:{kind:'owner'},interactions:'answer'}}}},'one'));
});
test('commands cannot control another conversation or call arbitrary native methods',async()=>{
  let called=false;
  const receiver={check(){},controller:{owner:{id:'one'},bridge:{request(){called=true;}}}};
  const signal=new AbortController().signal;
  await assert.rejects(SkybridgeUI.prototype.command.call(receiver,'two',{command:'start'},signal),/未连接/);
  await assert.rejects(SkybridgeUI.prototype.command.call(receiver,'one',{command:'action',kind:'click'},signal),/不支持/);
  assert.equal(called,false);
});
test('assist authorization refuses a changed or missing Harness approval policy',async()=>{
  const receiver={check(){},ctx:{get(){return {overrideOf(){return 'never';},config:{policy:'ask'}};}},controller:{owner:{id:'one',session:{}},bridge:{request(){throw new Error('must not call');}}}};
  await assert.rejects(SkybridgeUI.prototype.command.call(receiver,'one',{command:'start',mode:'assist'},new AbortController().signal),/审批策略/);
});
test('sidebar assist and approval use the public SDK policy without a removed effectivePolicy method',async()=>{
  const calls=[];
  const receiver={check(){},ctx:{get(){return {overrideOf(){return undefined;},config:{policy:'ask'}};}},controller:{owner:{id:'one',session:{}},bridge:{request(method,body){calls.push({method,body});}}},panel:{snapshot(){return {version:1};}}};
  const signal=new AbortController().signal;
  await SkybridgeUI.prototype.command.call(receiver,'one',{command:'start',mode:'assist'},signal);
  await SkybridgeUI.prototype.command.call(receiver,'one',{command:'approve',requestId:3},signal);
  assert.deepEqual(calls.map(x=>x.method),['ui','ui']);
});
