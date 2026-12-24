import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NativeBridge } from '../src/bridge.js';

// Uses the real helper without requesting capture, starting assistance or
// injecting input. It does not connect to the user's active DSH session.
const helper = process.argv[2] ? resolve(process.argv[2]) : fileURLToPath(new URL('../native/Skybridge.app/Contents/MacOS/Skybridge', import.meta.url));
const bridge = new NativeBridge({ executable: helper });
try {
  const before = await bridge.request('status');
  assert.equal(before.companionWindowVisible, false);
  const opened = await bridge.request('open', { embedded: true, presentationPid: process.pid });
  assert.equal(opened.connected, true);
  assert.equal(opened.active, false);
  assert.equal(opened.uiPresentation, 'dsh-sidebar');
  assert.equal(opened.companionWindowVisible, false);
  const refreshed = await bridge.request('ui', { command: 'refresh' });
  assert.equal(refreshed.companionWindowVisible, false);
  await bridge.request('ui', { command: 'stop' });
  const stopped = await bridge.request('status');
  assert.equal(stopped.active, false);
  assert.equal(stopped.connected, false);
  assert.equal(stopped.companionWindowVisible, false);
  console.log('Real helper: startup, sidebar open, refresh and stop kept the companion window hidden; no capture or input started.');
} finally {
  bridge.close();
}
