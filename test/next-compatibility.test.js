import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { evaluatePluginCompatibility } from '@deepseek-ai/dsh-app-boot';
import { NativeSessions } from '../src/native-sessions.js';

const manifest = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
test('every DSH peer uses an open range from rc.3', () => {
  assert.deepEqual([...new Set(Object.values(manifest.peerDependencies))], ['>=0.3.0-rc.3']);
});
test('real DSH installer rejects SDK versions below the minimum', () => {
  for (const version of ['0.2.9', '0.3.0-alpha.1', '0.3.0-rc.2']) {
    const issue = evaluatePluginCompatibility(manifest, {}, version);
    assert.ok(issue, version); assert.equal(issue.exempted, false);
    assert.deepEqual(issue.requirements, manifest.peerDependencies);
  }
});
test('real DSH installer accepts rc.3 and later stable and prerelease versions', () => {
  for (const version of ['0.3.0-rc.3', '0.3.0-rc.4', '0.3.0-rc.5', '0.3.0-rc.10', '0.3.0', '0.3.1-rc.1', '0.4.0-alpha.1', '0.4.0-rc.1', '0.4.0', '1.0.0']) {
    assert.equal(evaluatePluginCompatibility(manifest, {}, version), undefined, version);
  }
});
test('status reports the installed CUA SDK rather than a hardcoded baseline', async () => {
  const expected = JSON.parse(readFileSync(fileURLToPath(import.meta.resolve('@deepseek-ai/dsh-cua/package.json')), 'utf8')).version;
  const sessions = new NativeSessions({get(){}});
  assert.equal(sessions.status('one').sdk, expected); await sessions.dispose();
});
