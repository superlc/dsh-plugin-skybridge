/** Helpers run inside Next PTC/cua_run_code using authorized CuaWindow objects. */
const readOptions = { maxElements: 250, maxDepth: 12, showDiff: false };
function validate(options) {
  const timeoutMs = options.timeoutMs ?? 1500;
  const pollMs = options.pollMs ?? 150;
  if (!Number.isInteger(timeoutMs) || timeoutMs < 0 || timeoutMs > 5000) throw new Error('timeoutMs 必须为 0–5000');
  if (!Number.isInteger(pollMs) || pollMs < 50 || pollMs > 1000) throw new Error('pollMs 必须为 50–1000');
  if (options.expectText !== undefined && (typeof options.expectText !== 'string' || !options.expectText.trim() || options.expectText.length > 200)) throw new Error('expectText 必须为 1–200 字符');
  if (options.includeImage !== undefined && typeof options.includeImage !== 'boolean') throw new Error('includeImage 必须是布尔值');
  return { timeoutMs, pollMs };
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

/** Poll reads only, return one final tree and at most one screenshot. Never repeat input. */
export async function observeWindow(window, options = {}) {
  const { timeoutMs, pollMs } = validate(options);
  const started = performance.now(); const deadline = started + timeoutMs;
  let tree, reads = 0, matched;
  do {
    options.signal?.throwIfAborted();
    tree = await window.getAccessibilityTree(readOptions); reads++;
    if (typeof tree !== 'string') throw new Error('CUA 未返回辅助功能树');
    matched = options.expectText === undefined || tree.includes(options.expectText);
    if (matched || performance.now() >= deadline) break;
    await delay(Math.min(pollMs, Math.max(0, deadline - performance.now())), options.signal);
  } while (true);
  options.signal?.throwIfAborted();
  const image = options.includeImage ? await window.getScreenshot() : undefined;
  options.signal?.throwIfAborted();
  return { windowId: window.windowId, tree, ...(image ? { image } : {}),
    ...(options.expectText === undefined ? {} : { condition: { status: matched ? 'matched' : 'timeout', scope: 'accessibility_text' } }),
    metrics: { accessibilityReads: reads, screenshotCalls: image ? 1 : 0, elapsedMs: Math.round(performance.now() - started) } };
}
async function actAndObserve(window, action, options) {
  validate(options); options.signal?.throwIfAborted();
  let result;
  try { result = await action(); }
  catch (error) {
    throw new Error('CUA 操作失败，可能已产生部分输入。重新读取状态后判断，不要盲目重复：' + error.message, { cause: error });
  }
  const executed = result?.dispatched === true;
  try { return { action: result, executed, observation: await observeWindow(window, options) }; }
  catch (error) { return { action: result, executed, observationError: error.message, verification: '操作已返回，后续观察失败；重新观察，不要重复输入。' }; }
}
export function clickAndObserve(window, target, options = {}) {
  return actAndObserve(window, () => window.click(target, options.click), options);
}
/** Exact field success requires a predicate based on the observed field format. */
export async function fillAndVerify(window, elementId, text, options = {}) {
  if (typeof elementId !== 'string' || !elementId || typeof text !== 'string' || !text || text.length > 2000 || [...text].some(ch => [9,10,13].includes(ch.charCodeAt(0)))) throw new Error('需要最新元素 ID 和单行文本');
  if (options.verifyValue !== undefined && typeof options.verifyValue !== 'function') throw new Error('verifyValue 必须是函数');
  const result = await actAndObserve(window, () => window.setValue(elementId, text), options);
  if (result.observation) {
    let status = 'unverified';
    try {
      if (result.executed && options.verifyValue) status = options.verifyValue(result.observation.tree, text) === true ? 'matched' : 'mismatch';
    } catch (error) { result.verificationError = error.message; }
    result.fieldVerification = { status, scope: 'accessibility_field_value' };
  }
  return result;
}
