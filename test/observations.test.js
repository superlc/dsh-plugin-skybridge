import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { SkyController } from '../src/controller.js';
import { ObservationTools } from '../src/observations.js';

const action = { kind: 'click', x: .2, y: .3, frameId: 'before', reason: 'Open menu' };
async function fixture({ shared = true, vision = true, save, resolve, respond } = {}) {
  const calls = []; const saved = [];
  const bridge = new EventEmitter();
  bridge.close = () => {};
  bridge.request = async (method, params) => {
    calls.push({ method, params });
    if (respond) { const result = await respond(method, params); if (result) return result; }
    if (method === 'status') return { shareImages: shared };
    const observation = { frameId: 'after', observationMode: params.observationMode, timings: { captureMs: 1, ocrMs: params.observationMode === 'vision' ? 0 : 10 }, text: [], ...(params.observationMode !== 'ocr' ? { jpeg: Buffer.from('image bytes').toString('base64') } : {}) };
    if (method === 'observe') return observation;
    if (method === 'action') return { executed: true, kind: params.kind, ...(params.observeAfter ? { observation } : {}) };
    return {};
  };
  const controller = new SkyController(bridge);
  const abort = new AbortController();
  const exec = { agent: { session: { requestHeader: () => ({ config: { provider: 'deepseek', model: 'flash' } }) } }, signal: abort.signal };
  const services = {
    llm: { resolveModelInfo: resolve ?? (async () => ({ inputModalities: vision ? ['text', 'image'] : ['text'] })) },
    attachments: { saveImage: async data => { saved.push(data); if (save) return save(data); return { attachmentId: 'saved-image', mediaType: data.mediaType }; } },
  };
  const observations = new ObservationTools({ get: name => services[name] }, controller);
  await controller.start(exec); calls.length = 0;
  return { controller, observations, calls, saved, exec, abort, services };
}

test('auto vision sends only one observation and stores a real attachment', async () => {
  const f = await fixture(); const value = await f.observations.observe({}, f.exec);
  assert.equal(value.observationMode, 'vision'); assert.equal(value.timings.ocrMs, 0);
  assert.equal(value.jpeg, undefined); assert.equal(value.image.attachmentId, 'saved-image');
  assert.equal(f.saved.length, 1); assert.deepEqual(f.calls.map(x => x.method), ['status', 'observe']);
  for (const name of ['routingMs', 'nativeRoundTripMs', 'toolTotalMs', 'attachmentMs']) assert.ok(value.timings[name] >= 0);
});
test('auto without local image consent stays OCR and never resolves a vision model', async () => {
  const f = await fixture({ shared: false, resolve: () => { throw Error('must not resolve'); } });
  const value = await f.observations.observe({}, f.exec);
  assert.equal(value.observationMode, 'ocr'); assert.equal(f.saved.length, 0); assert.equal(value.image, undefined);
});
test('auto text-only model or missing attachment service falls back to OCR', async () => {
  for (const missing of [false, true]) {
    const f = await fixture({ vision: false }); if (missing) delete f.services.attachments;
    const value = await f.observations.observe({}, f.exec);
    assert.equal(value.observationMode, 'ocr'); assert.match(value.routing, /OCR/); assert.equal(f.saved.length, 0);
  }
});
test('explicit vision rejects incompatible model before capture or input', async () => {
  const f = await fixture({ vision: false });
  await assert.rejects(f.observations.observe({ observationMode: 'vision' }, f.exec), /未声明图片/);
  await assert.rejects(f.observations.action({ ...action, observationMode: 'vision' }, f.exec), /未声明图片/);
  assert.equal(f.calls.length, 0);
});
test('OCR is explicit and hybrid retains OCR plus images', async () => {
  const f = await fixture();
  for (const mode of ['ocr', 'hybrid']) {
    const value = await f.observations.observe({ observationMode: mode }, f.exec);
    assert.equal(value.observationMode, mode); assert.equal(!!value.image, mode === 'hybrid');
  }
  assert.equal(f.calls.filter(x => x.method === 'status').length, 0);
});
test('legacy includeImage maps to vision/OCR; contradictory modes fail', async () => {
  const f = await fixture();
  for (const includeImage of [true, false]) {
    const value = await f.observations.observe({ includeImage }, f.exec);
    assert.equal(value.observationMode, includeImage ? 'vision' : 'ocr');
  }
  await assert.rejects(f.observations.observe({ observationMode: 'vision', includeImage: false }, f.exec), /冲突/);
});
test('default action returns usable next frame and image without another observe request', async () => {
  const f = await fixture(); const value = await f.observations.action(action, f.exec);
  assert.equal(value.executed, true); assert.equal(value.observation.frameId, 'after');
  assert.equal(value.observation.jpeg, undefined); assert.equal(value.observation.image, undefined);
  assert.equal(value.image.attachmentId, 'saved-image');
  assert.deepEqual(f.calls.map(x => x.method), ['status', 'action']);
  assert.equal(f.calls[1].params.observeAfter, true);
  assert.equal(f.calls[1].params.observationMode, 'vision');
});
test('opt-out action avoids image resolution and capture', async () => {
  const f = await fixture({ resolve: () => { throw Error('must not resolve'); } });
  const value = await f.observations.action({ ...action, observeAfter: false }, f.exec);
  assert.equal(value.executed, true); assert.equal(value.observation, undefined);
  assert.deepEqual(f.calls.map(x => x.method), ['action']); assert.equal(f.saved.length, 0);
});
test('post-input native capture failure remains executed=true without automatic retry', async () => {
  const f = await fixture({ respond: method => method === 'action' ? { executed: true, observationError: 'focus changed' } : null });
  const value = await f.observations.action(action, f.exec);
  assert.equal(value.executed, true); assert.equal(value.observationError, 'focus changed');
  assert.equal(f.saved.length, 0); assert.equal(f.calls.filter(x => x.method === 'action').length, 1);
});
test('post-input attachment failure removes unusable frame and pixels but preserves executed status', async () => {
  const f = await fixture({ save: () => { throw Error('disk full'); } });
  const value = await f.observations.action(action, f.exec);
  assert.equal(value.executed, true); assert.equal(value.observation, undefined); assert.equal(value.image, undefined);
  assert.match(value.verification, /不要重复/); assert.match(value.observationError, /disk full/);
  assert.equal(f.calls.filter(x => x.method === 'action').length, 1);
});
test('stop during capability resolution prevents capture even if the same agent reconnects', async () => {
  let finish; const f = await fixture({ resolve: () => new Promise(r => { finish = r; }) });
  const pending = f.observations.observe({ observationMode: 'vision' }, f.exec);
  await f.controller.stop(f.exec); await f.controller.start(f.exec);
  finish({ inputModalities: ['image'] });
  await assert.rejects(pending, /会话已改变/);
  assert.equal(f.calls.filter(x => x.method === 'observe').length, 0);
});
test('stop during attachment save discards late result after reconnect', async () => {
  let finish; let saving; const started = new Promise(r => { saving = r; });
  const f = await fixture({ save: () => { saving(); return new Promise(r => { finish = r; }); } });
  const pending = f.observations.action(action, f.exec); await started;
  await f.controller.stop(f.exec); await f.controller.start(f.exec); finish({ attachmentId: 'late' });
  await assert.rejects(pending, /会话已改变/);
});
test('abort during attachment save is not converted into a successful actionable result', async () => {
  let finish; let saving; const started = new Promise(r => { saving = r; });
  const f = await fixture({ save: () => { saving(); return new Promise(r => { finish = r; }); } });
  const pending = f.observations.action(action, f.exec); await started;
  f.abort.abort(new Error('cancelled')); finish({ attachmentId: 'late' });
  await assert.rejects(pending, /cancelled/);
});
test('settle wait is bounded before any input is sent', async () => {
  const f = await fixture();
  for (const settleMs of [-1, 2001, .5, '250']) {
    await assert.rejects(f.observations.action({ ...action, observeAfter: false, settleMs }, f.exec), /settleMs/);
  }
  assert.equal(f.calls.length, 0);
});
test('wait conditions are passed to one native action and never replay input on timeout', async () => {
  const f = await fixture({ respond: method => method === 'action' ? { executed: true, inputSent: true, observation: { frameId: 'final', text: [], condition: { status: 'timeout', scope: 'visible_screen_text' } } } : null });
  const value = await f.observations.action({ ...action, observationMode: 'ocr', expectText: '保存成功', waitTimeoutMs: 2000 }, f.exec);
  assert.equal(value.observation.condition.status, 'timeout'); assert.equal(value.executed, true);
  assert.deepEqual(f.calls.map(x => x.method), ['action']);
  assert.equal(f.calls[0].params.expectText, '保存成功'); assert.equal(f.calls[0].params.waitTimeoutMs, 2000);
});
test('visual text verification uses hybrid and saves only the returned final image', async () => {
  const f = await fixture();
  const result = await f.observations.observe({ expectText: 'Ready', waitTimeoutMs: 5000 }, f.exec);
  assert.equal(result.observationMode, 'hybrid'); assert.equal(f.saved.length, 1);
  assert.equal(f.calls.at(-1).params.expectText, 'Ready');
});
test('invalid local wait options reject before capture or input', async () => {
  const f = await fixture();
  for (const options of [{ waitTimeoutMs: 1 }, { expectText: '' }, { expectText: 'x', waitTimeoutMs: 5001 }, { expectText: 'x', waitTimeoutMs: -1 }]) {
    await assert.rejects(f.observations.observe(options, f.exec));
    await assert.rejects(f.observations.action({ ...action, ...options }, f.exec));
  }
  await assert.rejects(f.observations.action({ ...action, expectText: 'x', observeAfter: false }, f.exec));
  assert.equal(f.calls.length, 0);
});
test('partial fill preserves evidence and connection without replay or attachment capture', async () => {
  const f = await fixture({ respond: method => method === 'action' ? { executed: false, inputSent: true, partial: true, charactersSent: 2, actionError: '用户中断', nextStep: 'wait_for_user' } : null });
  const result = await f.observations.action({ ...action, kind: 'fill', text: 'hello' }, f.exec);
  assert.equal(result.executed, false); assert.equal(result.partial, true);
  assert.equal(result.nextStep, 'wait_for_user'); assert.equal(result.charactersSent, 2);
  assert.equal(f.controller.owner, f.exec.agent);
  assert.equal(f.saved.length, 0); assert.equal(f.calls.filter(x => x.method === 'action').length, 1);
});
test('metadata cache reuses the exact route but invalidates on route and session change', async () => {
  let resolves = 0; const f = await fixture({ resolve: async () => { resolves++; return { inputModalities: ['text', 'image'] }; } });
  await f.observations.observe({}, f.exec); await f.observations.action(action, f.exec);
  assert.equal(resolves, 1);
  f.exec.agent.session.requestHeader = () => ({ config: { provider: 'other', model: 'flash' } });
  await f.observations.observe({}, f.exec); assert.equal(resolves, 2);
  await f.controller.stop(f.exec); await f.controller.start(f.exec);
  await f.observations.observe({}, f.exec); assert.equal(resolves, 3);
  assert.equal(f.calls.filter(x => x.method === 'status').length, 4);
});
test('session metrics include rejected native actions and reset after stop/reconnect', async () => {
  let reject = true;
  const f = await fixture({ respond: method => { if (method === 'action' && reject) throw new Error('readonly'); return null; } });
  await assert.rejects(f.observations.action({ ...action, kind: 'fill', text: 'A', observationMode: 'ocr' }, f.exec), /readonly/);
  assert.equal(f.observations.metrics().actionCalls, 1); assert.equal(f.observations.metrics().actionFailures, 1);
  reject = false; await f.observations.action({ ...action, observationMode: 'ocr' }, f.exec);
  assert.equal(f.observations.metrics().actionCalls, 2);
  await f.controller.stop(f.exec); await f.controller.start(f.exec);
  assert.equal(f.observations.metrics().actionCalls, 0);
});
