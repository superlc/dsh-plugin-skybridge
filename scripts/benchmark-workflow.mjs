import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createCuaApi } from '@deepseek-ai/dsh-cua/api';
import { fillAndVerify, runWorkflow } from '../src/workflow.js';

// Deterministic native dispatcher simulation; no desktop or model is contacted.
async function fixture() {
  const calls=[]; let version=0;
  const tree=()=> '[field-'+version+'] value='+version+'\n' + ('Static application context. '.repeat(200));
  const capabilities={platform:'darwin',permissions:{accessibility:true,screenRecording:true},appLevelAccessibility:true,systemInput:false,methods:[],keyboard:['app','window'],browser:false,coordinateSpace:'screenshot-pixels',sessionLocked:false};
  const cua=createCuaApi(async op=> {
    calls.push(op);
    if(op.method==='getCapabilities')return capabilities;
    if(op.method==='getApp')return {appHandle:'handle',name:'Editor',running:true};
    if(op.method==='getState')return {appHandle:'handle',windowId:'window',snapshotId:'snapshot-'+version,tree:tree(),windows:[],truncated:false};
    if(op.method==='setValue') {
      assert.equal(op.params.elementId,'field-'+version);
      assert.equal(op.params.snapshotId,'snapshot-'+version);
      version++; assert.equal(op.params.value,String(version)); return {dispatched:true};
    }
    throw new Error('Unexpected method: '+op.method);
  });
  const window=await (await cua.getApp('Editor')).getWindow('window');calls.length=0;
  return {window,calls,get version(){return version;}};
}
const baseline=await fixture(); await baseline.window.getAccessibilityTree();
const baselineOutputs=[];
for(let index=0;index<3;index++) baselineOutputs.push(await fillAndVerify(baseline.window,'field-'+index,String(index+1),{verifyValue:(tree,text)=>tree.startsWith('[field-'+text+'] value='+text)}));
const optimized=await fixture();
const optimizedOutput=await runWorkflow(optimized.window,Array.from({length:3},(_,index)=>({
  kind:'fill',text:String(index+1),
  resolveTarget:tree=>tree.startsWith('[field-'+index+']') ? 'field-'+index : [],
  expect:tree=>tree.startsWith('[field-'+(index+1)+'] value='+(index+1)),
})));
assert.equal(optimizedOutput.status,'completed');assert.equal(optimized.version,baseline.version);
const counts=calls=>({actionCalls:calls.filter(op=>op.method==='setValue').length,accessibilityReads:calls.filter(op=>op.method==='getState').length});
assert.deepEqual(counts(optimized.calls),counts(baseline.calls));
// Wall-clock fields vary by machine and are not part of this payload comparison.
const payloadBytes=value=>Buffer.byteLength(JSON.stringify(value,(key,value)=>key.endsWith('Ms') ? undefined : value));
const baselineBytes=baselineOutputs.reduce((sum,value)=>sum+payloadBytes(value),0);
const optimizedBytes=payloadBytes(optimizedOutput);
assert.ok(optimizedBytes<baselineBytes);
console.log(JSON.stringify({kind:'synthetic_facade_comparison',sdk:JSON.parse(await readFile(new URL('../node_modules/@deepseek-ai/dsh-cua/package.json',import.meta.url),'utf8')).version,
  scenario:'Three known field edits with changed IDs and 5400 characters of static AX context',
  baseline:{...counts(baseline.calls),returnedJsonBytes:baselineBytes,workflowProgramsInExample:3},
  optimized:{...counts(optimized.calls),returnedJsonBytes:optimizedBytes,workflowProgramsInExample:1},
  reductionPercent:Math.round((1-optimizedBytes/baselineBytes)*1000)/10,
  limitations:'Native dispatch is simulated. Program grouping is prescribed, not measured model-request reduction; no live speed or task-success rate measured.'},null,2));
