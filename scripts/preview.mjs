import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
const paths = { '/': ['index.html', 'text/html'], '/style.css': ['style.css', 'text/css'], '/app.js': ['app.js', 'text/javascript'] };
const server = createServer(async (req, res) => {
  const item = paths[req.url];
  if (!item) { res.writeHead(404); res.end(); return; }
  try {
    const data = await readFile(new URL('../ui/' + item[0], import.meta.url));
    res.writeHead(200, { 'Content-Type': item[1] + '; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(data);
  } catch { res.writeHead(500); res.end('Preview unavailable'); }
});
server.listen(Number(process.env.SKYBRIDGE_PREVIEW_PORT || 4178), '127.0.0.1', () => console.log('Skybridge UI preview: http://127.0.0.1:' + server.address().port));
