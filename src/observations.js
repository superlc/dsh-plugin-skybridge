import { validateAction, validateWait } from './controller.js';
const modes = new Set(['auto', 'vision', 'ocr', 'hybrid']);
const elapsed = start => Math.round((performance.now() - start) * 10) / 10;
const privacy = '截图作为 Harness 会话附件保存，并会发给当前模型提供方；坐标归一化为 0–1。';

/** Capability routing and attachment persistence; native UI still owns consent. */
export class ObservationTools {
  constructor(ctx, controller) { this.ctx = ctx; this.controller = controller; this.capability = null; }
  guard(exec, epoch) {
    this.controller.assertOwner(exec);
    if (epoch !== this.controller.epoch) throw new Error('桌面会话已改变，丢弃迟到结果');
  }
  metrics() {
    if (this.metricsEpoch !== this.controller.epoch) {
      this.metricsEpoch = this.controller.epoch;
      this.counts = { observationCalls: 0, actionCalls: 0, fillCalls: 0, fieldMatches: 0, partialInputs: 0, conditionMatches: 0, conditionTimeouts: 0, observationFailures: 0, actionFailures: 0 };
    }
    return { ...this.counts };
  }
  record(value, action = false, kind) {
    this.metrics();
    if (value.actionError) this.counts.actionFailures++;
    if (value.fieldVerification?.status === 'matched') this.counts.fieldMatches++;
    if (value.partial === true) this.counts.partialInputs++;
    if (value.observationError) this.counts.observationFailures++;
    const condition = action ? value.observation?.condition : value.condition;
    if (condition?.status === 'matched') this.counts.conditionMatches++;
    if (condition?.status === 'timeout') this.counts.conditionTimeouts++;
  }
  attempt(action = false, kind) {
    this.metrics(); this.counts[action ? 'actionCalls' : 'observationCalls']++;
    if (kind === 'fill') this.counts.fillCalls++;
  }
  async resolve(args, exec) {
    validateWait(args);
    let mode = args.observationMode ?? 'auto';
    if (!modes.has(mode)) throw new Error('无效的观察模式');
    if (args.includeImage !== undefined) {
      if (typeof args.includeImage !== 'boolean') throw new Error('includeImage 必须是布尔值');
      const legacyMode = args.includeImage ? 'vision' : 'ocr';
      if (mode !== 'auto' && (args.includeImage ? mode === 'ocr' : mode !== 'ocr')) throw new Error('观察模式与 includeImage 冲突');
      if (mode === 'auto') mode = legacyMode;
    }
    if (mode === 'ocr') return { mode };
    // Auto uses only an existing local screenshot-sharing grant. It never grants it.
    if (mode === 'auto') {
      const status = await this.controller.run('status', {}, exec);
      if (!status.shareImages) return { mode: 'ocr', routing: '未开启截图共享，使用本地 OCR。' };
    }
    const attachments = this.ctx.get('attachments');
    const llm = this.ctx.get('llm');
    const route = exec.agent?.session?.requestHeader?.()?.config ?? exec.agent?.options;
    if (!attachments || !llm || !route?.provider || !route?.model) {
      if (mode === 'auto') return { mode: 'ocr', routing: '缺少图片附件服务或模型信息，使用本地 OCR。' };
      throw new Error('缺少图片附件服务或模型信息，请使用 OCR 模式');
    }
    const epoch = this.controller.epoch;
    let cached = this.capability;
    if (!cached || cached.llm !== llm || cached.provider !== route.provider || cached.model !== route.model || cached.epoch !== epoch || cached.until < performance.now()) {
      const info = await llm.resolveModelInfo(route.provider, route.model, exec.signal);
      cached = { llm, provider: route.provider, model: route.model, epoch, until: performance.now() + 15_000, image: info.inputModalities?.includes('image') === true };
      if (epoch === this.controller.epoch && !exec.signal?.aborted) this.capability = cached;
    }
    if (!cached.image) {
      if (mode === 'auto') return { mode: 'ocr', routing: '当前模型未声明图片输入，使用本地 OCR。' };
      throw new Error('当前模型未声明图片输入，请使用 observationMode=ocr');
    }
    const resolved = mode === 'auto' ? 'vision' : mode;
    return { mode: args.expectText !== undefined && resolved === 'vision' ? 'hybrid' : resolved, attachments };
  }
  async attach(value, options, exec, epoch) {
    this.guard(exec, epoch);
    const { jpeg, ...metadata } = value;
    if (options.mode === 'ocr') return metadata;
    if (typeof jpeg !== 'string') throw new Error('辅助进程未返回已授权图片');
    const start = performance.now();
    const image = await options.attachments.saveImage({ data: Buffer.from(jpeg, 'base64'), mediaType: 'image/jpeg', name: `skybridge-${value.frameId}.jpg` });
    this.guard(exec, epoch);
    return { ...metadata, image, privacy, timings: { ...metadata.timings, attachmentMs: elapsed(start) } };
  }
  async observe(args, exec) {
    const start = performance.now(); const epoch = this.controller.epoch;
    const options = await this.resolve(args, exec);
    this.guard(exec, epoch);
    const routingMs = elapsed(start); const nativeStart = performance.now();
    this.attempt();
    let value;
    try { value = await this.controller.observe(exec, { observationMode: options.mode, ...(args.expectText === undefined ? {} : { expectText: args.expectText, waitTimeoutMs: args.waitTimeoutMs ?? 1500 }) }); }
    catch (error) { if (epoch === this.controller.epoch) this.counts.observationFailures++; throw error; }
    const nativeRoundTripMs = elapsed(nativeStart);
    let result;
    try { result = await this.attach(value, options, exec, epoch); }
    catch (error) { if (epoch === this.controller.epoch) this.counts.observationFailures++; throw error; }
    this.record(result);
    return { ...result, ...(options.routing ? { routing: options.routing } : {}), timings: { ...result.timings, routingMs, nativeRoundTripMs, toolTotalMs: elapsed(start) } };
  }
  async action(args, exec) {
    validateAction({ ...args, observationMode: args.observationMode === 'auto' ? undefined : args.observationMode });
    const start = performance.now(); const epoch = this.controller.epoch;
    const observeAfter = args.observeAfter !== false;
    const options = observeAfter ? await this.resolve(args, exec) : { mode: 'ocr' };
    this.guard(exec, epoch);
    const routingMs = elapsed(start); const nativeStart = performance.now();
    this.attempt(true, args.kind);
    let value;
    try { value = await this.controller.action({ ...args, observeAfter, observationMode: options.mode }, exec); }
    catch (error) { if (epoch === this.controller.epoch) this.counts.actionFailures++; throw error; }
    const nativeRoundTripMs = elapsed(nativeStart);
    this.guard(exec, epoch);
    let result = value;
    if (value.observation) {
      const { observation, ...action } = value;
      try {
        const { image, ...metadata } = await this.attach(observation, options, exec, epoch);
        result = { ...action, observation: metadata, ...(image ? { image } : {}) };
      } catch (error) {
        this.guard(exec, epoch);
        // The input has already happened. Never turn attachment failure into a retryable input error.
        result = { ...action, observationError: String(error.message), verification: '输入已执行，但结果图片不可用。不要重复操作；调用 sky_observe 重新观察。' };
      }
    }
    this.record(result, true, args.kind);
    return { ...result, ...(options.routing ? { routing: options.routing } : {}), timings: { ...result.timings, routingMs, nativeRoundTripMs, toolTotalMs: elapsed(start) } };
  }
}
