import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('published locale resources are exported and carry valid English and Chinese metadata', async () => {
  const manifest = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
  assert.ok(manifest.files.includes('locale'));
  assert.equal(manifest.exports['./locale/*.json'], './locale/*.json');
  for (const language of ['en', 'zh']) {
    const exported = import.meta.resolve('dsh-plugin-skybridge/locale/' + language + '.json');
    const dictionary = JSON.parse(await readFile(new URL(exported), 'utf8'));
    assert.equal(typeof dictionary.meta.title, 'string');
    assert.ok(dictionary.meta.title.trim());
    assert.equal(typeof dictionary.meta.description, 'string');
    assert.ok(dictionary.meta.description.trim());
  }
});

test('distributed client entry enables the embedded DSH sidebar', async () => {
  const manifest = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
  assert.ok(manifest.files.includes('client.js'));
  assert.equal(manifest.exports['./client'], './client.js');
  assert.equal(manifest.dsh.client.platform, 'web');
  assert.equal(manifest.dsh.client.immediately, true);
  const client = await readFile(new URL(import.meta.resolve('dsh-plugin-skybridge/client')), 'utf8');
  assert.match(client, /sidebarRightTabs\.register/);
  assert.match(client, /sidebarRight\.openTabIn/);
});

test('manifest and both icon resource exports resolve to the distributed SVG', async () => {
  const manifest = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
  assert.ok(manifest.files.includes('icon.svg'));
  assert.equal(manifest.icon, './icon.svg');
  const iconPath = new URL('../icon.svg', import.meta.url);
  const bytes = await readFile(iconPath);
  assert.ok(bytes.length > 0 && bytes.length <= 256 * 1024);
  for (const resource of ['icon', 'icon.svg']) {
    assert.equal(manifest.exports['./' + resource], './icon.svg');
    assert.equal(import.meta.resolve('dsh-plugin-skybridge/' + resource), iconPath.href);
  }
});
