import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const page = `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>Skybridge Task Lab</title>
<style>body{font:20px system-ui;max-width:760px;margin:60px auto;padding:24px}label{display:block;margin:24px 0}input,select,button{font:inherit;padding:12px;margin:8px}input{width:320px}pre{background:#eee;padding:20px}button{cursor:pointer}</style>
<h1>Skybridge Task Lab</h1><p>本地测试项目。目标名称：Skybridge测试。</p>
<label>保存场景<select id="mode"><option value="instant">即时保存</option><option value="delayed">延迟 2 秒</option><option value="failure">保存失败</option></select></label>
<form id="form"><label>项目名称<input id="name" value="旧项目" autocomplete="off"></label><button type="submit">保存</button><button type="button" id="reset">Reset</button></form>
<p id="status" role="status">尚未保存</p><pre id="result"></pre>
<details><summary>拒绝输入用例</summary><label>只读字段<input readonly value="不能修改"></label><label>模拟密码字段<input type="password" placeholder="不要填写"></label></details>
<script>
const byId=id=>document.getElementById(id);let epoch=0;
async function show(){const state=await fetch('/state').then(r=>r.json());byId('result').textContent=JSON.stringify(state,null,2);}show();
byId('form').onsubmit=async event=>{event.preventDefault();const current=epoch;byId('status').textContent='保存中';
try{const result=await fetch('/save',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:byId('name').value,mode:byId('mode').value})}).then(r=>r.json());if(current!==epoch)return;byId('status').textContent=result.ok?'保存成功':'保存失败';await show();}catch{if(current===epoch)byId('status').textContent='保存失败';}};
byId('reset').onclick=async()=>{epoch++;await fetch('/reset',{method:'POST'});byId('name').value='旧项目';byId('status').textContent='尚未保存';await show();};
</script></html>`;

export function createTaskLab() {
  let epoch = 0; let state = { saved: null, submissions: 0, expected: 'Skybridge测试', success: false, duplicate: false };
  const server = createServer(async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    const reply = (value, code = 200) => { res.statusCode = code; res.end(JSON.stringify(value)); };
    if (req.method === 'GET' && req.url === '/') { res.setHeader('Content-Type', 'text/html; charset=utf-8'); res.end(page); return; }
    if (req.method === 'GET' && req.url === '/state') return reply(state);
    if (req.method === 'POST' && req.url === '/reset') {
      epoch++; state = { saved: null, submissions: 0, expected: 'Skybridge测试', success: false, duplicate: false }; return reply(state);
    }
    if (req.method !== 'POST' || req.url !== '/save') return reply({ error: 'not found' }, 404);
    let body = '';
    try {
      for await (const chunk of req) { body += chunk; if (body.length > 4096) throw new Error('too large'); }
      const input = JSON.parse(body);
      if (typeof input.name !== 'string' || input.name.length > 200 || !['instant', 'delayed', 'failure'].includes(input.mode)) return reply({ error: 'invalid' }, 400);
      const current = epoch; state.submissions++; state.duplicate = state.submissions > 1;
      if (input.mode === 'delayed') await new Promise(done => setTimeout(done, 2000));
      if (current !== epoch) return reply({ ok: false, reset: true });
      if (input.mode === 'failure') return reply({ ok: false }, 500);
      state.saved = input.name; state.success = input.name === state.expected && state.submissions === 1;
      return reply({ ok: true });
    } catch { return reply({ error: 'invalid body' }, 400); }
  });
  return server;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const server = createTaskLab();
  server.listen(0, '127.0.0.1', () => console.log('Skybridge Task Lab: http://127.0.0.1:' + server.address().port));
  const stop = () => { server.close(); server.closeAllConnections(); };
  process.once('SIGINT', stop); process.once('SIGTERM', stop);
}
