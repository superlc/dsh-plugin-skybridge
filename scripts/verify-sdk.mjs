import { mkdtemp, cp, symlink, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
const sdk = process.argv[2];
if (!sdk) throw new Error('Usage: node scripts/verify-sdk.mjs /path/to/verified-sdk-install');
const root = fileURLToPath(new URL('..', import.meta.url));
const manifest = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));
// These peers deliberately enumerate exact verified prereleases. Check the
// declaration as well as execution, so SDK tests cannot hide an install block.
for (const [name, range] of Object.entries(manifest.peerDependencies)) {
  const installed = JSON.parse(await readFile(join(resolve(sdk), 'node_modules', name, 'package.json'), 'utf8')).version;
  if (!range.split('||').map(value => value.trim()).includes(installed)) {
    throw new Error('Plugin manifest does not admit ' + name + '@' + installed);
  }
}
const version = JSON.parse(await readFile(join(resolve(sdk), 'node_modules/@deepseek-ai/dsh-tools/package.json'), 'utf8')).version;
const temp = await mkdtemp(join(tmpdir(), 'skybridge-sdk-'));
try {
  for (const directory of ['src', 'test', 'locale']) await cp(join(root, directory), join(temp, directory), { recursive: true });
  await cp(join(root, 'package.json'), join(temp, 'package.json'));
  await cp(join(root, 'icon.svg'), join(temp, 'icon.svg'));
  await cp(join(root, 'client.js'), join(temp, 'client.js'));
  await symlink(join(resolve(sdk), 'node_modules'), join(temp, 'node_modules'), 'dir');
  const result = spawnSync(process.execPath, ['--test', 'test'], { cwd: temp, encoding: 'utf8' });
  const lines = result.stdout.split(String.fromCharCode(10));
  console.log('Harness SDK ' + version);
  console.log('Declared peer compatibility: passed');
  console.log(lines.filter(line => /^# (tests|pass|fail|skipped) /.test(line)).join(String.fromCharCode(10)));
  if (result.status !== 0 || !lines.includes('# skipped 0')) {
    console.error(result.stdout, result.stderr);
    throw new Error('SDK ' + version + ' failed or skipped required checks');
  }
} finally { await rm(temp, { recursive: true, force: true }); }
