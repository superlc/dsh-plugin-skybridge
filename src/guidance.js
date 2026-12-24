export function nativeGuidance() {
  const workflow = new URL('./workflow.js', import.meta.url).href;
  const bridge = import.meta.resolve('@deepseek-ai/dsh-cua/bridge');
  return [
    'Skybridge uses only Next native Computer Use. Read the installed computer-use skill and obey Next CUA guidance before any operation.',
    'Use Next PTC or cua_run_code directly; sky_start is optional and never grants access. There are no sky_action, sky_observe or sky_annotate tools.',
    'Prefer a target application window and its accessibility tree. Use latest element IDs for click/setValue, never guess IDs or coordinates. Bound AX reads; screenshots only for visual ambiguity. Next owns app permissions, system-input permissions, previews, window borders and pointer feedback. Never start another helper or synthesize CUA events.',
    'In PTC follow the provider initialization: var { connectCua } = await import(' + JSON.stringify(bridge) + '); var cua = connectCua(() => tools.cua); retain objects only in persistent mode. In cua_run_code global cua is already ready.',
    'Optional local helpers: var sky = await import(' + JSON.stringify(workflow) + ');',
    'sky.observeWindow(window,{expectText,timeoutMs:1500,includeImage:false}) polls AX reads only and returns one final observation. sky.clickAndObserve(window,elementId,options) executes one click and returns its observation. sky.fillAndVerify(window,elementId,text,options) sets one field through CUA; exact field success requires a verifyValue(tree,text) predicate based on the observed field format. Without that predicate field success remains unverified.',
    'Execute known input and verification in ONE program. inspect only the final result and reuse it. Explicitly inspect result.observation.image if requesting an image. Polling budgets cover local waits, not native call deadlines. A condition proves AX text only, never task success. Do not retry input automatically, including after partial failure or observation failure. Read fresh state before deciding.',
    'Window coordinates use Next rules, not normalized whole-display 0–1. Do not combine unrelated irreversible actions. Stop on user interruption; a stopped Skybridge session requires explicit user request before sky_start resumes it. Verify the task expected result before claiming success.'
  ].join(String.fromCharCode(10));
}
