const modes = new Set(['auto', 'vision', 'ocr', 'hybrid']);
const elapsed = start => Math.round((performance.now() - start) * 10) / 10;
const privacy = '截图作为 Harness 会话附件保存，并会发给当前模型提供方；坐标归一化为 0–1。';

/** Capability routing and attachment persistence; native UI still owns consent. */
export class ObservationTools {
  constructor(ctx, controller) { this.ctx = ctx; this.controller = controller; }
  guard(exec, epoch) {
    this.controller.assertOwner(exec);
    if (epoch !== this.controller.epoch) throw new Error('桌面会话已改变，丢弃迟到结果');
  }
  async resolve(args, exec) {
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
    const info = await llm.resolveModelInfo(route.provider, route.model, exec.signal);
    if (!info.inputModalities?.includes('image')) {
      if (mode === 'auto') return { mode: 'ocr', routing: '当前模型未声明图片输入，使用本地 OCR。' };
      throw new Error('当前模型未声明图片输入，请使用 observationMode=ocr');
    }
    return { mode: mode === 'auto' ? 'vision' : mode, attachments };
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
    const value = await this.controller.observe(exec, { observationMode: options.mode });
    const nativeRoundTripMs = elapsed(nativeStart);
    const result = await this.attach(value, options, exec, epoch);
    return { ...result, ...(options.routing ? { routing: options.routing } : {}), timings: { ...result.timings, routingMs, nativeRoundTripMs, toolTotalMs: elapsed(start) } };
  }
  async action(args, exec) {
    const start = performance.now(); const epoch = this.controller.epoch;
    const observeAfter = args.observeAfter !== false;
    const options = observeAfter ? await this.resolve(args, exec) : { mode: 'ocr' };
    this.guard(exec, epoch);
    const routingMs = elapsed(start); const nativeStart = performance.now();
    const value = await this.controller.action({ ...args, observeAfter, observationMode: options.mode }, exec);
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
    return { ...result, ...(options.routing ? { routing: options.routing } : {}), timings: { ...result.timings, routingMs, nativeRoundTripMs, toolTotalMs: elapsed(start) } };
  }
}
