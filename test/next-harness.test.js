import test from 'node:test';
import assert from 'node:assert/strict';
import { Context } from '@deepseek-ai/cordis';
import * as plugin from '../src/index.js';
import { nativeGuidance } from '../src/guidance.js';
function fixture(){
  const ctx=new Context();const definitions=new Map();const hooks=new Map();
  ctx.reflect.provide('tools',{register:d=>definitions.set(d.name,d),guard:fn=>{hooks.set('guard',fn);}});
  ctx.reflect.provide('systemPrompt',{section:s=>{hooks.set('prompt',s);}});
  ctx.reflect.provide('cuaPrograms',{releaseInputs:async()=>{}});
  const on=ctx.on.bind(ctx);ctx.on=(name,fn)=>{hooks.set(name,fn);return on(name,fn);};
  const result=plugin.apply(ctx);return {ctx,definitions,hooks,...result};
}
test('actual installed SDK registers only monitor tools, no competing execution tools',async()=>{
  const f=fixture();assert.deepEqual([...f.definitions.keys()],['sky_start','sky_status','sky_stop']);
  assert.ok(plugin.inject.includes('cuaAccess'));assert.ok(plugin.inject.includes('cuaPrograms'));await f.hooks.get('dispose')();
});
test('actual SDK start/stop executes without a native helper or permission grant',async()=>{
  const f=fixture();const exec={agent:{id:'one'},signal:new AbortController().signal};
  const status=await f.definitions.get('sky_start').execute({},exec);assert.equal(status.engine,'next-cua');
  await f.definitions.get('sky_stop').execute({},exec);assert.match(f.hooks.get('guard')({...exec,name:'cua'}),/停止/);await f.hooks.get('dispose')();
});
test('SDK rejects arbitrary action parameters before any operation',async()=>{
  const f=fixture();await assert.rejects(f.definitions.get('sky_start').execute({authorization:'session'},{agent:{id:'one'},signal:new AbortController().signal}));await f.hooks.get('dispose')();
});
test('guidance uses current public Next bridge and one-program verification',()=>{
  const text=nativeGuidance();assert.match(text,/@deepseek-ai\/dsh-cua\/lib\/bridge.js/);assert.match(text,/ONE program/);assert.match(text,/computer-use skill/);
});
