import test from 'node:test';
import assert from 'node:assert/strict';
import { Context } from '@deepseek-ai/cordis';
import ToolsService, { defineTool } from '@deepseek-ai/dsh-tools';
import { NativeToolRegistry } from '@deepseek-ai/dsh-tool-registry-native';
import { apply } from '../src/index.js';

function fixture(body) {
  const ctx=new Context();const releases=[];
  ctx.reflect.provide('systemPrompt',{tools(){},section(){},getSectionOrder(){return 75;}});
  ctx.reflect.provide('cuaPrograms',{releaseInputs:async agent=>{releases.push(agent.id);}});
  const tools=new ToolsService(ctx);tools.setRoot(new NativeToolRegistry());
  tools.register(defineTool({name:'cua',description:'Test native provider',parameters:{},output:{schema:{type:'json'},render:(_a,v)=>[{type:'text',text:JSON.stringify(v)}]},execute:(_args,exec)=>body(exec)}));
  const plugin=apply(ctx);const agent={id:'one'};
  const call=async name=>tools.execute({calls:[{type:'tool-call',id:'call-'+name,name,arguments:'{}'}],agent,signal:new AbortController().signal});
  return {ctx,tools,releases,...plugin,agent,call};
}
test('real installed tool pipeline runs the native provider and records its final outcome',async()=>{
  const f=fixture(async()=>({dispatched:true}));
  const value=await f.call('cua');assert.equal(value.results[0].result.isError,false);
  assert.equal(f.sessions.status('one').metrics.succeededCalls,1);
  await f.sessions.dispose();f.panel.dispose();
});
test('real installed guard refuses CUA after stop without dispatching input',async()=>{
  let inputs=0;const f=fixture(async()=>{inputs++;return {dispatched:true};});
  f.sessions.start(f.agent);await f.sessions.stop('one');const value=await f.call('cua');
  assert.equal(value.results[0].result.isError,true);assert.equal(inputs,0);assert.deepEqual(f.releases,['one']);
  await f.sessions.dispose();f.panel.dispose();
});
test('real installed cancellation wrapper stops a running native tool and drains it',async()=>{
  let started;const ready=new Promise(r=>{started=r;});
  const f=fixture(exec=>new Promise((resolve,reject)=>{started();exec.signal.addEventListener('abort',()=>reject(exec.signal.reason),{once:true});}));
  const running=f.call('cua');await ready;await f.sessions.stop('one');const value=await running;
  assert.equal(value.results[0].result.isError,true);assert.equal(f.sessions.status('one').stopped,true);
  assert.deepEqual(f.releases,['one']);await f.sessions.dispose();f.panel.dispose();
});
