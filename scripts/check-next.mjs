import { readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
const files = [...readdirSync('src').filter(x => x.endsWith('.js')).map(x => 'src/' + x), 'client.js',
  ...readdirSync('scripts').filter(x => x.endsWith('.mjs')).map(x => 'scripts/' + x)];
for (const file of files) {
  const r = spawnSync(process.execPath, ['--check', file], { stdio: 'inherit' });
  if (r.status) process.exit(r.status);
}
console.log(files.length + ' JavaScript modules checked');
