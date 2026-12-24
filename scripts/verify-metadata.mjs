import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';

const [artifact, sdk, mode] = process.argv.slice(2);
if (!artifact || !sdk) throw new Error('Usage: node --expose-internals scripts/verify-metadata.mjs package.tgz /path/to/sdk-install [--profile]');
const sdkModules = join(resolve(sdk), 'node_modules/@deepseek-ai');
const { ModuleLoader } = await import(pathToFileURL(join(sdkModules, 'cordis-plugin-loader/lib/index.js')));
const { readPluginMeta, PluginPackages } = await import(pathToFileURL(join(sdkModules, 'dsh-app-boot/lib/index.js')));
assert.ok(ModuleLoader.fromInternal(), 'Use Node 22+ with --expose-internals; the actual Node resolver is required');
const temp = await mkdtemp(join(tmpdir(), 'skybridge-metadata-'));
let context;
try {
  execFileSync('/usr/bin/tar', ['-xzf', resolve(artifact), '-C', temp]);
  let root = join(temp, 'package');
  const manifest = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));
  assert.ok(manifest.files.includes('locale'));
  assert.equal(manifest.exports['./locale/*.json'], './locale/*.json');
  assert.ok(manifest.files.includes('icon.svg'));
  assert.equal(manifest.icon, './icon.svg');
  for (const resource of ['icon', 'icon.svg']) assert.equal(manifest.exports['./' + resource], './icon.svg');
  let parentURL = pathToFileURL(join(root, 'metadata-entry.js')).href;
  if (mode === '--profile') {
    // Use the SDK's real profile interception service, with only the harmless
    // extracted artifact installed in an isolated temporary profile.
    const profileDir = join(temp, 'profiles/desktop');
    const packageDir = join(profileDir, 'node_modules', manifest.name);
    await mkdir(join(profileDir, 'node_modules'), { recursive: true });
    await rename(root, packageDir);
    root = packageDir;
    await writeFile(join(profileDir, 'package.json'), JSON.stringify({ name: 'skybridge-metadata-test-profile', private: true, type: 'module', dependencies: { [manifest.name]: manifest.version } }));
    const { Context } = await import(pathToFileURL(join(sdkModules, 'cordis/lib/index.js')));
    context = new Context();
    new PluginPackages(context, { resolution: { profilesDir: join(temp, 'profiles'), profileDir, localPackageNames: [manifest.name], linkedRoots: [], entries: [{ name: manifest.name, packageDir, version: manifest.version, declarer: join(profileDir, 'package.json'), scope: 'profile' }], bundlePlugins: [] } });
    parentURL = pathToFileURL(join(profileDir, 'metadata-entry.js')).href;
  } else if (mode !== undefined) {
    throw new Error('Unknown metadata verification mode: ' + mode);
  }
  const read = () => readPluginMeta(manifest.name, parentURL);
  const result = read();
  assert.ok(result);
  assert.equal(result.error, undefined, JSON.stringify(result));
  const iconBytes = await readFile(join(root, 'icon.svg'));
  assert.equal(result.icon, 'data:image/svg+xml;base64,' + iconBytes.toString('base64'));
  for (const language of ['en', 'zh']) {
    const dictionary = JSON.parse(await readFile(join(root, 'locale', language + '.json'), 'utf8'));
    assert.equal(result.title[language], dictionary.meta.title);
    assert.equal(result.description[language], dictionary.meta.description);
  }
  // Exercise the real reader and resolver on the reported missing-directory
  // failure, then restore the resource and verify recovery on the same package.
  await rename(join(root, 'locale'), join(root, 'locale.hidden'));
  const broken = read();
  assert.match(broken.error, /ENOENT.*scandir/);
  await rename(join(root, 'locale.hidden'), join(root, 'locale'));
  assert.deepEqual(read(), result);
  await rename(join(root, 'icon.svg'), join(root, 'icon.hidden'));
  const brokenIcon = read();
  assert.match(brokenIcon.error, /ENOENT.*icon\.svg/);
  assert.deepEqual(brokenIcon.title, result.title);
  assert.deepEqual(brokenIcon.description, result.description);
  await rename(join(root, 'icon.hidden'), join(root, 'icon.svg'));
  assert.deepEqual(read(), result);
  console.log(JSON.stringify({ artifact: resolve(artifact), version: manifest.version, sdk: JSON.parse(await readFile(join(sdkModules, 'dsh-app-boot/package.json'), 'utf8')).version, node: process.version, actualNodeResolver: true, actualProfileInterception: mode === '--profile', metadata: { ...result, icon: 'SVG data URI (' + iconBytes.length + ' bytes)' }, missingLocaleRegression: 'passed', missingIconRegression: 'passed' }, null, 2));
} finally {
  await context?.fiber.dispose();
  await rm(temp, { recursive: true, force: true });
}
