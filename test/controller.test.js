import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { SkyController, validateAction } from '../src/controller.js';
class FakeBridge extends EventEmitter {
  calls = []; result = { active: false }; closed = false;
  async request(method, params, options) { this.calls.push({ method, params, options }); return typeof this.result === 'function' ? this.result(method) : this.result; }
  close() { this.closed = true; }
}
function fixture() { const bridge = new FakeBridge(); const controller = new SkyController(bridge); const inputs = []; const exec = { agent: { steer: x => inputs.push(x), inject: x => inputs.push(x) }, signal: new AbortController().signal }; return { bridge, controller, exec, inputs }; }
const action = { kind: 'click', frameId: 'frame-1', x: .5, y: .2, reason: '打开导出菜单' };
test('requires an owning Harness session', async () => { const {controller} = fixture(); await assert.rejects(controller.start({}), /Harness/); });
test('opening does not authorize capture or input', async () => { const {bridge,controller,exec} = fixture(); await controller.start(exec); assert.deepEqual(bridge.calls.map(x => x.method), ['open']); });
test('another conversation cannot capture or steal desktop ownership', async () => {
  const {controller,exec,bridge} = fixture(); await controller.start(exec); const other = { ...exec, agent: {} };
  await assert.rejects(controller.start(other), /另一个/); await assert.rejects(controller.observe(other), /未连接/); assert.equal(bridge.calls.length, 1);
});
test('stop invalidates an in-flight observation and prevents further access', async () => {
  const {controller,exec,bridge} = fixture(); await controller.start(exec); let finish;
  bridge.result = method => method === 'observe' ? new Promise(r => finish = r) : { stopped: true };
  const pending = controller.observe(exec); await controller.stop(exec); finish({ jpeg: 'private', frameId: 'old' });
  await assert.rejects(pending, /停止/); await assert.rejects(controller.observe(exec), /未连接/);
});
test('native stop releases ownership and drops late user input', async () => {
  const {controller,exec,bridge,inputs} = fixture(); await controller.start(exec); bridge.emit('event', {event:'stopped',reason:'Esc'});
  bridge.emit('event',{event:'instruction',text:'late'}); assert.equal(inputs.length, 1); assert.match(inputs[0].content[0].text,/Esc/);
  await assert.rejects(controller.observe(exec), /未连接/);
});
test('human-confirmed instruction is routed only to bound conversation', async () => {
  const {controller,exec,bridge,inputs} = fixture(); await controller.start(exec); bridge.emit('event',{event:'instruction',text:'  导出此表  '});
  assert.equal(inputs[0].content[0].text,'导出此表'); assert.deepEqual(inputs[0].source,{kind:'user'});
});
test('parallel inputs are refused; stop is available while an input waits', async () => {
  const {controller,exec,bridge} = fixture(); await controller.start(exec); let finish;
  bridge.result = method => method === 'action' ? new Promise(r => finish = r) : {};
  const first = controller.action(action,exec); await assert.rejects(controller.action(action,exec),/串行/);
  await controller.stop(exec); finish({executed:false}); await assert.rejects(first,/停止/);
});
test('aborted request is not sent to the native helper', async () => {
  const {controller,exec,bridge} = fixture(); await controller.start(exec); const abort = new AbortController(); abort.abort(new Error('cancelled'));
  await assert.rejects(controller.observe({...exec,signal:abort.signal}),/cancelled/); assert.equal(bridge.calls.length,1);
});
test('dispose tears down the helper and bound agent', async () => { const {controller,exec,bridge} = fixture(); await controller.start(exec); controller.dispose(); assert.equal(bridge.closed,true); assert.equal(controller.owner,null); });
test('rejects unbounded, stale-unbound or arbitrary-command actions', () => {
  for (const extra of [{x:NaN},{x:-1},{x:1.01},{y:Infinity},{kind:'shell'},{reason:''},{frameId:''},{kind:'type',text:'x'.repeat(2001)},{kind:'type',text:'\x00'},{kind:'key',key:'F99'},{kind:'key',key:'a',modifiers:['sudo']},{kind:'scroll',deltaY:801},{kind:'scroll',deltaY:0}]) assert.throws(()=>validateAction({...action,...extra}));
});
test('accepts normalized boundary coordinates, Unicode and named hotkeys', () => {
  assert.equal(validateAction({...action,x:0,y:1}).y,1);
  assert.equal(validateAction({...action,kind:'type',text:'你好，世界 🌏'}).text,'你好，世界 🌏');
  assert.equal(validateAction({...action,kind:'key',key:'s',modifiers:['command']}).key,'s');
});
test('annotation is limited to observed coordinates and short text', async () => { const {controller,exec} = fixture(); await controller.start(exec); assert.throws(()=>controller.annotate({x:3,y:.2,text:'x'},exec)); });
test('compound fill validates its target and cannot submit or traverse fields', () => {
  assert.equal(validateAction({ ...action, kind: 'fill', text: '项目 A' }).kind, 'fill');
  for (const extra of [{ x: undefined }, ...[10,9,13].map(code => ({ text: 'x' + String.fromCharCode(code) })), { text: '' }]) {
    assert.throws(() => validateAction({ ...action, kind: 'fill', text: 'A', ...extra }));
  }
});
test('an interrupted action preserves owner and accepts a fresh observation and action', async () => {
  const {controller,exec,bridge} = fixture(); await controller.start(exec);
  bridge.result = () => { throw new Error('用户输入中断本次操作，连接保留'); };
  await assert.rejects(controller.action(action,exec), /中断/);
  assert.equal(controller.owner,exec.agent); assert.equal(controller.busy,false);
  bridge.result = { frameId:'new-frame' };
  assert.equal((await controller.observe(exec)).frameId,'new-frame');
  bridge.result = {executed:true}; assert.equal((await controller.action({...action,frameId:'new-frame'},exec)).executed,true);
  assert.equal(bridge.calls.filter(x=>x.method==='open').length,1);
});
