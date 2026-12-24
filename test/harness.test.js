import test from 'node:test';
import assert from 'node:assert/strict';
let plugin; let Context;
try { plugin = await import('../src/index.js'); ({ Context } = await import('@deepseek-ai/cordis')); }
catch (error) { if (error.code !== 'ERR_MODULE_NOT_FOUND') throw error; }
function fixture(services = {}) {
 const definitions = new Map(); const hooks = new Map();
 const ctx = new Context();
 ctx.reflect.provide('tools', {register: d => definitions.set(d.name,d)});
 for (const [name,value] of Object.entries(services)) ctx.reflect.provide(name,value);
 const disposers=[]; const originalOn=ctx.on.bind(ctx);
 ctx.on=(name,fn)=>{ if(name==='dispose') { disposers.push(fn); hooks.set(name,()=>disposers.forEach(f=>f())); } return originalOn(name,fn); };
 plugin.apply(ctx);
 return { definitions, hooks, exec: {agent:{session:{requestHeader:()=>({config:{provider:'test',model:'text-only'}})},options:{}},signal:new AbortController().signal} };
}
test('actual Harness SDK accepts all six tool schemas', {skip:!plugin}, () => {
 const {definitions,hooks}=fixture();
 assert.deepEqual([...definitions.keys()],['sky_start','sky_status','sky_observe','sky_action','sky_annotate','sky_stop']);
 assert.deepEqual(definitions.get('sky_action').parameters.required,['kind','frameId','reason']);
 hooks.get('dispose')();
});
test('SDK rejects unknown parameters before any native call', {skip:!plugin}, async()=>{
 const {definitions,exec,hooks}=fixture(); await assert.rejects(definitions.get('sky_status').execute({shell:'pwd'},exec)); hooks.get('dispose')();
});
test('vision tool fails closed on text-only model before capturing', {skip:!plugin}, async()=>{
 let saved=false;
 const {definitions,exec,hooks}=fixture({attachments:{saveImage(){saved=true;}},llm:{resolveModelInfo:async()=>({inputModalities:['text']})}});
 await assert.rejects(definitions.get('sky_observe').execute({includeImage:true},exec),/未声明图片/); assert.equal(saved,false); hooks.get('dispose')();
});
test('input rejects never approval policy and missing approval service', {skip:!plugin}, async()=>{
 for(const services of [{},{approval:{overrideOf:()=> 'never',config:{policy:'ask'}}}]) {
  const {definitions,exec,hooks}=fixture(services); await assert.rejects(definitions.get('sky_action').execute({kind:'key',frameId:'f',reason:'save',key:'s'},exec),/审批/); hooks.get('dispose')();
 }
});
test('renderer emits a Harness attachment block rather than base64 in text', {skip:!plugin}, ()=>{
 const {definitions,hooks}=fixture();const image={attachmentId:'id',mediaType:'image/jpeg',bytes:12,width:100,height:100};
 const blocks=definitions.get('sky_observe').output.render({}, {frameId:'f',image});
 assert.deepEqual(blocks[1],{type:'image',attachment:image}); assert.equal(JSON.parse(blocks[0].text).image,undefined); hooks.get('dispose')();
});
test('model cannot grant session authorization through tool parameters', {skip:!plugin}, async()=>{
 const {definitions,exec,hooks}=fixture({approval:{overrideOf:()=> undefined,config:{policy:'ask'}}});
 await assert.rejects(definitions.get('sky_action').execute({kind:'key',frameId:'f',reason:'save',key:'s',authorization:'session'},exec));
 hooks.get('dispose')();
});
test('actual SDK executes the default vision/action chain and renders the returned image', {skip:!plugin}, async t=>{
 const { NativeBridge } = await import('../src/bridge.js'); const calls=[];
 t.mock.method(NativeBridge.prototype,'request',async(method,params)=>{
  calls.push({method,params});
  if(method==='status') return {shareImages:true};
  if(method==='observe' || method==='action') {
   const observation={frameId:method==='observe'?'before':'after',observationMode:params.observationMode,jpeg:Buffer.from('test').toString('base64'),text:[],timings:{ocrMs:0}};
   return method==='action'?{executed:true,observation}:observation;
  }
  return {};
 });
 const {definitions,exec,hooks}=fixture({approval:{overrideOf:()=> undefined,config:{policy:'ask'}},llm:{resolveModelInfo:async()=>({inputModalities:['text','image']})},attachments:{saveImage:async()=>({attachmentId:'image',mediaType:'image/jpeg'})}});
 try {
  await definitions.get('sky_start').execute({},exec);
  assert.equal(calls[0].params.embedded,true);
  assert.equal(calls[0].params.presentationPid,process.ppid);
  const seen=await definitions.get('sky_observe').execute({},exec);
  assert.equal(seen.observationMode,'vision');
  const value=await definitions.get('sky_action').execute({kind:'click',frameId:seen.frameId,reason:'Open menu',x:.5,y:.2},exec);
  assert.equal(value.executed,true); assert.equal(value.observation.frameId,'after');
  const blocks=definitions.get('sky_action').output.render({},value);
  assert.equal(blocks[1].type,'image'); assert.equal(blocks[1].attachment.attachmentId,'image');
  assert.equal(JSON.parse(blocks[0].text).observation.jpeg,undefined);
  assert.deepEqual(calls.map(x=>x.method),['open','status','observe','status','action']);
 } finally { hooks.get('dispose')(); }
});
test('actual SDK rejects invalid observation modes and action options', {skip:!plugin}, async()=>{
 const {definitions,exec,hooks}=fixture();
 try {
  await assert.rejects(definitions.get('sky_observe').execute({observationMode:'unsafe'},exec));
  await assert.rejects(definitions.get('sky_action').execute({kind:'key',key:'s',frameId:'f',reason:'save',observeAfter:'yes'},exec));
 } finally { hooks.get('dispose')(); }
});
test('public approval policy override rejects input even when deployment default is ask', {skip:!plugin}, async()=>{
 const {definitions,exec,hooks}=fixture({approval:{overrideOf:()=> 'never',config:{policy:'ask'}}});
 try { await assert.rejects(definitions.get('sky_action').execute({kind:'fill',frameId:'f',reason:'Fill field',x:.2,y:.3,text:'A'},exec), /审批/); }
 finally { hooks.get('dispose')(); }
});
test('SDK executes a compound fill with local text wait in one model-visible action', {skip:!plugin}, async t=>{
 const { NativeBridge } = await import('../src/bridge.js'); const calls=[];
 t.mock.method(NativeBridge.prototype,'request',async(method,params)=>{
  calls.push({method,params});
  if (method==='action') return {executed:true,inputSent:true,fieldVerification:{status:'matched',scope:'editable_field_value'},observation:{frameId:'filled',text:[{text:'项目 A'}],condition:{status:'matched',scope:'visible_screen_text'}}};
  return {};
 });
 const {definitions,exec,hooks}=fixture({approval:{overrideOf:()=>undefined,config:{policy:'ask'}}});
 try {
  await definitions.get('sky_start').execute({},exec);
  const value=await definitions.get('sky_action').execute({kind:'fill',frameId:'before',reason:'Fill project name',x:.3,y:.4,text:'项目 A',observationMode:'ocr',expectText:'项目 A'},exec);
  assert.equal(value.fieldVerification.status,'matched'); assert.equal(value.observation.condition.status,'matched');
  assert.deepEqual(calls.map(x=>x.method),['open','action']);
 } finally {hooks.get('dispose')();}
});
