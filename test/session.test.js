import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { snapshotSessionEvent, buildSessionHeader, checkSessionLog } from '@deepseek-ai/dsh-session';
import { Session } from '@deepseek-ai/dsh-session-store';
import { ArraySessionData } from '@deepseek-ai/dsh-session-data';
import { SkyController } from '../src/controller.js';

function restore(id, events) {
  const header = buildSessionHeader(id);
  const log = checkSessionLog(id, header, events);
  return Session.fromData(new ArraySessionData(log), { mode: 'restore' });
}

test('panel instructions and stop notices survive durable session replay with stable identities', async () => {
  const bridge = new EventEmitter();
  bridge.request = async () => ({});
  const controller = new SkyController(bridge);
  const events = [];
  const messages = [];
  const receive = message => {
    messages.push(message);
    events.push({ type: 'agent/inbox/spliced', seq: events.length, time: 1, data: { target: 'next-step', start: 0, inserted: [message] } });
    events.push({ type: 'agent/inbox/spliced', seq: events.length, time: 2, data: { target: 'next-step', start: 0, removedCount: 1, inserted: [] } });
    events.push({ type: 'user/message', seq: events.length, time: 3, surfaceOp: 'append', data: message });
  };
  const agent = { steer: receive, inject: receive };
  await controller.start({ agent });
  bridge.emit('event', { event: 'instruction', text: '  同一指令  ' });
  bridge.emit('event', { event: 'instruction', text: '同一指令' });
  bridge.emit('event', { event: 'instruction', text: '   ' });
  bridge.emit('event', { event: 'stopped', reason: 'Esc' });
  bridge.emit('event', { event: 'instruction', text: 'late input' });
  assert.equal(messages.length, 3);
  // Use the actual gateway/load validator, not a mock of its contract.
  const persisted = JSON.parse(JSON.stringify(events));
  persisted.forEach(snapshotSessionEvent);
  const restored = restore('skybridge-replay-regression', persisted);
  const restoredAgain = restore(restored.id, JSON.parse(JSON.stringify(restored.snapshotEvents())));
  assert.equal(new Set(messages.map(m => m.id)).size, 3);
  messages.forEach((message, i) => {
    assert.ok(message.id);
    assert.equal(message.role, 'user');
    assert.ok(Object.isFrozen(message));
    assert.ok(Object.isFrozen(message.content));
    assert.equal(restoredAgain.eventAt(i * 3).data.inserted[0].id, message.id);
    assert.deepEqual(restoredAgain.eventAt(i * 3 + 2).data, message);
  });
  assert.deepEqual(messages[0].source, { kind: 'user' });
  assert.equal(messages[0].content[0].text, '同一指令');
  assert.deepEqual(messages[2].source, { kind: 'plugin', plugin: 'dsh-plugin-skybridge' });
});

test('DSH replay rejects the incomplete message shape emitted by Skybridge 0.1.2', () => {
  const event = { type: 'user/message', seq: 0, time: 1, surfaceOp: 'append', data: { content: [{ type: 'text', text: 'legacy' }], source: { kind: 'user' } } };
  assert.throws(() => snapshotSessionEvent(event), /lacks an identified message/);
  assert.throws(() => restore('legacy-replay', [event]), /lacks an identified message/);
});
