import { createUserMessage } from '@deepseek-ai/dsh-llm';

const TYPES = new Set(['click', 'double_click', 'right_click', 'scroll', 'type', 'fill', 'key']);
const KEYS = new Set(['Return', 'Tab', 'Escape', 'Space', 'Backspace', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End', 'PageUp', 'PageDown', 'a', 'c', 'v', 'x', 'z', 's', 'f', 'l']);

export function validateAction(action) {
  if (!TYPES.has(action.kind)) throw new Error('不支持的操作');
  if (typeof action.frameId !== 'string' || !action.frameId) throw new Error('需要来自最新观察结果的 frameId');
  if (typeof action.reason !== 'string' || !action.reason.trim() || action.reason.length > 500) throw new Error('需要简短说明操作目的');
  if (['click', 'double_click', 'right_click', 'scroll', 'fill'].includes(action.kind)) {
    if (![action.x, action.y].every(x => Number.isFinite(x) && x >= 0 && x <= 1)) throw new Error('坐标必须是 0 到 1 的归一化坐标');
  }
  if (['type', 'fill'].includes(action.kind) && (typeof action.text !== 'string' || action.text.length === 0 || action.text.length > 2000 || /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(action.text))) throw new Error('输入文本需为 1–2000 字符，且不能包含控制字符');
  if (action.kind === 'fill' && /[\r\n\t]/.test(action.text)) throw new Error('fill 只填写一个输入框，不能包含换行或 Tab');
  if (action.kind === 'key') {
    if (!KEYS.has(action.key)) throw new Error('按键不在允许列表中');
    if (action.modifiers !== undefined && (!Array.isArray(action.modifiers) || action.modifiers.length > 3 || action.modifiers.some(x => !['command', 'shift', 'option', 'control'].includes(x)))) throw new Error('无效的修饰键');
  }
  if (action.kind === 'scroll' && (!Number.isInteger(action.deltaY) || Math.abs(action.deltaY) > 800 || action.deltaY === 0)) throw new Error('滚动量必须是 -800 到 800 的非零整数');
  if (action.observeAfter !== undefined && typeof action.observeAfter !== 'boolean') throw new Error('observeAfter 必须是布尔值');
  if (action.observationMode !== undefined && !['vision', 'ocr', 'hybrid'].includes(action.observationMode)) throw new Error('无效的原生观察模式');
  if (action.settleMs !== undefined && (!Number.isInteger(action.settleMs) || action.settleMs < 0 || action.settleMs > 2000)) throw new Error('settleMs 必须是 0–2000 的整数');
  validateWait(action);
  if (action.expectText !== undefined && action.observeAfter === false) throw new Error('条件验证需要 observeAfter=true');
  return { ...action };
}

export function validateWait(args) {
  if (args.expectText !== undefined && (typeof args.expectText !== 'string' || !args.expectText.trim() || args.expectText.length > 200)) throw new Error('expectText 需要 1–200 字符的预期屏幕文字');
  if (args.waitTimeoutMs !== undefined && (args.expectText === undefined || !Number.isInteger(args.waitTimeoutMs) || args.waitTimeoutMs < 0 || args.waitTimeoutMs > 5000)) throw new Error('waitTimeoutMs 需要 expectText，且必须是 0–5000 的整数');
}

/** Owns exactly one Harness agent at a time; native UI owns capture/input consent. */
export class SkyController {
  constructor(bridge) {
    this.bridge = bridge; this.owner = null; this.epoch = 0; this.busy = false;
    bridge.on('event', event => {
      if (event.event === 'stopped') {
        this.epoch++;
        const agent = this.owner; this.owner = null;
        agent?.inject?.(createUserMessage({ content: [{ type: 'text', text: `Skybridge 已停止：${event.reason}。不要重启或继续桌面操作，除非用户再次要求。` }], source: { kind: 'plugin', plugin: 'dsh-plugin-skybridge' } }));
      }
      if (event.event === 'instruction' && this.owner && typeof event.text === 'string') {
        const text = event.text.trim().slice(0, 8000);
        if (text) this.owner.steer(createUserMessage({ content: [{ type: 'text', text }], source: { kind: 'user' } }));
      }
    });
  }
  agent(exec) { if (!exec.agent) throw new Error('需要在 Harness 会话中使用'); return exec.agent; }
  assertOwner(exec) {
    const agent = this.agent(exec);
    if (this.owner !== agent) throw new Error('当前会话未连接桌面。先调用 sky_start，并在Skybridge 侧栏点击开始。');
    exec.signal?.throwIfAborted();
  }
  async start(exec) {
    const agent = this.agent(exec);
    if (this.owner && this.owner !== agent) throw new Error('桌面正由另一个会话使用，请先在Skybridge 侧栏停止。');
    if (this.busy) throw new Error('正在处理桌面请求');
    this.owner = agent; this.onConnect?.(agent); this.busy = true; const epoch = this.epoch;
    try {
      const value = await this.bridge.request('open', { embedded: true, presentationPid: process.ppid }, exec);
      if (epoch !== this.epoch) throw new Error('桌面连接已取消');
      return value;
    }
    catch (error) { if (this.owner === agent) this.owner = null; throw error; }
    finally { this.busy = false; }
  }
  async run(method, params, exec, timeout = 30_000) {
    this.assertOwner(exec);
    if (this.busy) throw new Error('桌面请求必须串行执行');
    this.busy = true; const epoch = this.epoch;
    try {
      const value = await this.bridge.request(method, params, { signal: exec.signal, timeout });
      if (epoch !== this.epoch || this.owner !== exec.agent) throw new Error('桌面已停止，丢弃迟到结果');
      return value;
    } finally { this.busy = false; }
  }
  observe(exec, options = {}) { return this.run('observe', typeof options === 'boolean' ? { includeImage: options } : options, exec); }
  action(params, exec) { return this.run('action', validateAction(params), exec, 90_000); }
  annotate(params, exec) {
    if (!params.frameId || typeof params.text !== 'string' || !params.text.trim() || params.text.length > 400 || ![params.x, params.y].every(x => Number.isFinite(x) && x >= 0 && x <= 1)) throw new Error('标注需要 frameId、简短文字和 0–1 坐标');
    return this.run('annotate', params, exec);
  }
  async stop(exec) {
    this.assertOwner(exec);
    this.epoch++; this.owner = null;
    return this.bridge.request('stop', {}, { timeout: 5000 });
  }
  dispose() { this.owner = null; this.epoch++; this.bridge.close(); }
}
