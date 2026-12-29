/** Helpers run inside Next PTC/cua_run_code using authorized CuaWindow objects. */
const readOptions = { maxElements: 250, maxDepth: 12, showDiff: false };
function integer(value, min, max, name) {
  if (!Number.isInteger(value) || value < min || value > max) throw new Error(name + ' 必须为 ' + min + '–' + max);
  return value;
}
function validate(options) {
  const timeoutMs = integer(options.timeoutMs ?? 1500, 0, 5000, 'timeoutMs');
  const pollMs = integer(options.pollMs ?? 150, 50, 1000, 'pollMs');
  const maxPollMs = integer(options.maxPollMs ?? Math.max(pollMs, 600), pollMs, 1000, 'maxPollMs');
  const maxReads = integer(options.maxReads ?? 20, 1, 100, 'maxReads');
  if (options.expectText !== undefined && (typeof options.expectText !== 'string' || !options.expectText.trim() || options.expectText.length > 200)) throw new Error('expectText 必须为 1–200 字符');
  if (options.expect !== undefined && typeof options.expect !== 'function') throw new Error('expect 必须是同步布尔函数');
  for (const key of ['includeImage', 'includeTree']) if (options[key] !== undefined && typeof options[key] !== 'boolean') throw new Error(key + ' 必须是布尔值');
  return { timeoutMs, pollMs, maxPollMs, maxReads };
}
function check(predicate, tree) {
  const result = predicate(tree);
  // Diagnose accidental async callbacks without leaving their rejection unhandled.
  if (result instanceof Promise) result.catch(() => {});
  if (typeof result !== 'boolean') throw new Error('验证函数必须同步返回 boolean');
  return result;
}
function delay(ms, signal) {
  signal?.throwIfAborted();
  return new Promise((resolve, reject) => {
    const done = () => { signal?.removeEventListener('abort', abort); resolve(); };
    const timer = setTimeout(done, ms);
    const abort = () => { clearTimeout(timer); signal.removeEventListener('abort', abort); reject(signal.reason); };
    signal?.addEventListener('abort', abort, { once: true });
  });
}
function message(error) { return error instanceof Error ? error.message : String(error); }

/** Poll reads only. A matched condition proves only the caller's AX predicate. */
export async function observeWindow(window, options = {}) {
  const { timeoutMs, pollMs, maxPollMs, maxReads } = validate(options);
  const started = performance.now(); const deadline = started + timeoutMs;
  let tree, previous, reads = 0, unchangedReads = 0, interval = pollMs, status, reason, conditionError;
  let readMs = 0, waitMs = 0, screenshotMs = 0;
  const conditioned = options.expectText !== undefined || options.expect !== undefined;
  do {
    options.signal?.throwIfAborted();
    const readStarted = performance.now();
    tree = await window.getAccessibilityTree(readOptions); reads++;
    readMs += performance.now() - readStarted;
    options.signal?.throwIfAborted();
    if (typeof tree !== 'string') throw new Error('CUA 未返回辅助功能树');
    if (previous === tree) { unchangedReads++; interval = Math.min(maxPollMs, interval * 2); }
    else interval = pollMs;
    previous = tree;
    try {
      // Evaluate every fresh read, even if the text condition has not yet matched.
      const exact = options.expect === undefined || check(options.expect, tree);
      if ((options.expectText === undefined || tree.includes(options.expectText)) && exact) { status = 'matched'; break; }
    } catch (error) { status = 'error'; conditionError = message(error); break; }
    if (performance.now() >= deadline) { status = 'timeout'; reason = 'deadline'; break; }
    if (reads >= maxReads) { status = 'timeout'; reason = 'read_limit'; break; }
    const waiting = performance.now();
    await delay(Math.min(interval, Math.max(0, deadline - performance.now())), options.signal);
    waitMs += performance.now() - waiting;
  } while (true);
  options.signal?.throwIfAborted();
  const imageStarted = performance.now();
  const image = options.includeImage ? await window.getScreenshot() : undefined;
  if (options.includeImage) screenshotMs = performance.now() - imageStarted;
  options.signal?.throwIfAborted();
  return { windowId: window.windowId, ...(options.includeTree === false ? {} : { tree }), ...(image ? { image } : {}),
    ...(conditioned ? { condition: { status, scope: options.expect ? 'accessibility_predicate' : 'accessibility_text', ...(reason ? { reason } : {}), ...(conditionError ? { error: conditionError } : {}) } } : {}),
    metrics: { accessibilityReads: reads, unchangedReads, screenshotCalls: image ? 1 : 0,
      readMs: Math.round(readMs), waitMs: Math.round(waitMs), screenshotMs: Math.round(screenshotMs),
      returnedTreeChars: options.includeTree === false ? 0 : tree.length, elapsedMs: Math.round(performance.now() - started) } };
}
async function actAndObserve(window, action, options) {
  validate(options); options.signal?.throwIfAborted();
  let result; const started = performance.now();
  try { result = await action(); }
  catch (error) {
    throw new Error('CUA 操作失败，可能已产生部分输入。重新读取状态后判断，不要盲目重复：' + message(error), { cause: error });
  }
  const actionMs = Math.round(performance.now() - started);
  const executed = result?.dispatched === true;
  try { return { action: result, executed, actionMs, observation: await observeWindow(window, executed ? options : { ...options, timeoutMs: 0 }) }; }
  catch (error) { return { action: result, executed, actionMs, observationError: message(error), verification: '操作已返回，后续观察失败；重新观察，不要重复输入。' }; }
}
export function clickAndObserve(window, target, options = {}) {
  return actAndObserve(window, () => window.click(target, options.click), options);
}
/** No pointer fallback if the observed default accessibility action fails. */
export function invokeAndObserve(window, elementId, options = {}) {
  return actAndObserve(window, () => window.invoke(elementId), options);
}
function validateField(elementId, text) {
  if (typeof elementId !== 'string' || !elementId || typeof text !== 'string' || !text || text.length > 2000 || [...text].some(ch => [9,10,13].includes(ch.charCodeAt(0)))) throw new Error('需要最新元素 ID 和单行文本');
}
/** Exact field verification drives the local wait instead of testing only the final read. */
export async function fillAndVerify(window, elementId, text, options = {}) {
  validateField(elementId, text);
  if (options.verifyValue !== undefined && typeof options.verifyValue !== 'function') throw new Error('verifyValue 必须是函数');
  const suppliedExpect = options.expect;
  validate(options);
  let fieldMatched;
  const expect = options.verifyValue ? tree => {
    fieldMatched = check(t => options.verifyValue(t, text), tree);
    return (suppliedExpect === undefined || check(suppliedExpect, tree)) && fieldMatched;
  } : suppliedExpect;
  const result = await actAndObserve(window, () => window.setValue(elementId, text), { ...options, expect });
  if (result.observation) {
    const condition = result.observation.condition;
    let status = 'unverified';
    if (result.executed && options.verifyValue && condition?.status !== 'error') status = fieldMatched ? 'matched' : 'mismatch';
    if (condition?.error) result.verificationError = condition.error;
    result.fieldVerification = { status, scope: 'accessibility_field_value' };
  }
  return result;
}

/** Short, known workflows. Resolve targets from fresh AX text, verify each step, never replay input.
 * Callbacks must be synchronous/pure and use the application's observed AX format.
 * This is not a task planner or a replacement for Next's computer-use skill/authorization.
 */
export async function runWorkflow(window, steps, options = {}) {
  validate(options);
  const budgetMs = integer(options.budgetMs ?? 15000, 0, 30000, 'budgetMs');
  if (!Array.isArray(steps) || steps.length < 1 || steps.length > 8) throw new Error('steps 必须包含 1–8 个已知步骤');
  for (const step of steps) {
    if (!step || !['invoke', 'click', 'fill'].includes(step.kind) || typeof step.resolveTarget !== 'function' || typeof step.expect !== 'function') throw new Error('每步需要 kind、resolveTarget(tree) 和 expect(tree)');
    if (step.kind === 'fill') validateField('resolved', step.text);
    if (step.before !== undefined && typeof step.before !== 'function') throw new Error('before 必须是同步布尔函数');
  }
  const started = performance.now(); const deadline = started + budgetMs;
  const evidence = []; let tree, status = 'completed', reason, error, image;
  const metrics = { actionCalls: 0, accessibilityReads: 0, unchangedReads: 0, screenshotCalls: 0, actionMs: 0, readMs: 0, waitMs: 0 };
  const absorb = observation => {
    tree = observation.tree;
    for (const key of ['accessibilityReads', 'unchangedReads', 'screenshotCalls', 'readMs', 'waitMs']) metrics[key] += observation.metrics[key];
  };
  try {
    options.signal?.throwIfAborted();
    if (performance.now() >= deadline) { status = 'stopped'; reason = 'budget'; }
    else absorb(await observeWindow(window, { signal: options.signal }));
    for (let index = 0; status === 'completed' && index < steps.length; index++) {
      options.signal?.throwIfAborted();
      if (performance.now() >= deadline) { status = 'stopped'; reason = 'budget'; break; }
      const step = steps[index];
      if (step.before && !check(step.before, tree)) { status = 'stopped'; reason = 'precondition'; break; }
      const resolved = step.resolveTarget(tree);
      const candidates = typeof resolved === 'string' ? [resolved] : resolved;
      if (!Array.isArray(candidates) || candidates.some(id => typeof id !== 'string' || !id.trim())) throw new Error('resolveTarget 必须返回观察到的 ID 或 ID 数组');
      if (candidates.length !== 1) { status = 'stopped'; reason = candidates.length ? 'ambiguous_target' : 'missing_target'; break; }
      options.signal?.throwIfAborted();
      if (performance.now() >= deadline) { status = 'stopped'; reason = 'budget'; break; }
      const entry = { index, kind: step.kind, executed: false }; evidence.push(entry);
      const actionStarted = performance.now(); metrics.actionCalls++;
      let action;
      try {
        action = await (step.kind === 'fill' ? window.setValue(candidates[0], step.text)
          : step.kind === 'invoke' ? window.invoke(candidates[0]) : window.click(candidates[0]));
      } catch (failure) {
        status = options.signal?.aborted ? 'cancelled' : 'stopped'; reason = 'action_error'; error = message(failure);
        entry.inputUncertain = true; tree = undefined; break;
      } finally { metrics.actionMs += Math.round(performance.now() - actionStarted); }
      entry.executed = action?.dispatched === true;
      // After any input, only the post-action observation can authorize a next step.
      tree = undefined;
      options.signal?.throwIfAborted();
      if (performance.now() >= deadline) { status = 'stopped'; reason = 'budget'; break; }
      const observation = await observeWindow(window, { ...options, expectText: undefined, expect: step.expect,
        includeImage: false, includeTree: true, timeoutMs: entry.executed ? Math.min(options.timeoutMs ?? 1500, Math.max(0, Math.floor(deadline - performance.now()))) : 0 });
      absorb(observation); entry.condition = observation.condition;
      if (!entry.executed) { status = 'stopped'; reason = 'not_dispatched'; break; }
      if (observation.condition.status !== 'matched') { status = 'stopped'; reason = 'postcondition'; break; }
    }
    options.signal?.throwIfAborted();
    if (status === 'completed' && performance.now() >= deadline) { status = 'stopped'; reason = 'budget'; }
    if (options.includeImage && tree !== undefined && performance.now() < deadline) {
      image = await window.getScreenshot(); metrics.screenshotCalls++;
      options.signal?.throwIfAborted();
      if (status === 'completed' && performance.now() >= deadline) { status = 'stopped'; reason = 'budget'; }
    }
  } catch (failure) { status = options.signal?.aborted ? 'cancelled' : 'stopped'; reason = 'observation_or_callback_error'; error = message(failure); image = undefined; }
  return { windowId: window.windowId, status, scope: 'workflow_postconditions', completedSteps: evidence.filter(e => e.executed && e.condition?.status === 'matched').length,
    ...(reason ? { reason } : {}), ...(error ? { error } : {}), steps: evidence,
    ...((options.includeTree === true || status !== 'completed') && tree !== undefined ? { tree } : {}), ...(image ? { image } : {}),
    ...(status !== 'completed' && evidence.length ? { recovery: '重新读取当前状态后判断；已发送或不确定的输入不得自动重放。' } : {}),
    metrics: { ...metrics, elapsedMs: Math.round(performance.now() - started) } };
}
