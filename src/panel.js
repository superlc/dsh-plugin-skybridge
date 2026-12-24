import { EventEmitter } from 'node:events';
import { randomUUID } from 'node:crypto';
import { Remote, TypertRemoteService } from '@deepseek-ai/dsh-typert-protocol';

const initializers = [];
const COMMANDS = new Set(['start', 'stop', 'approve', 'reject', 'refresh', 'mic', 'send']);

/** Native UI state is ephemeral and visible only to its owning conversation. */
export class PanelState extends EventEmitter {
  constructor(controller) {
    super(); this.controller = controller; this.version = 0; this.boot = randomUUID(); this.value = {}; this.sessionId = null;
    this.listener = event => {
      if (event.event === 'ui') {
        const m = event.message;
        if (m.type === 'state') this.value.state = m.state;
        else if (m.type === 'frame') this.value.frame = m;
        else if (m.type === 'approval') this.value.approval = m;
        else if (m.type === 'cancelled') this.value.approval = null;
        else if (m.type === 'draft') this.value.draft = m.text;
        else if (m.type === 'notice') this.value.notice = m.text;
        else if (m.type === 'stopped') this.value = { state: { connected: false, active: false }, notice: m.text };
        this.changed();
      }
      if (event.event === 'stopped') {
        this.value = { state: { connected: false, active: false }, notice: event.reason }; this.changed();
      }
    };
    controller.bridge.on('event', this.listener);
  }
  bind(agent) {
    if (this.sessionId !== agent.id) { this.sessionId = agent.id; this.value = {}; }
    this.changed();
  }
  changed() { this.version++; this.emit('change'); }
  snapshot(sessionId) {
    return { boot: this.boot, version: this.version, ...(sessionId === this.sessionId ? this.value : {}),
      occupied: !!this.controller.owner && this.controller.owner.id !== sessionId };
  }
  async wait(sessionId, version, signal) {
    signal?.throwIfAborted();
    if (version === this.version) await new Promise((resolve, reject) => {
      const finish = () => { cleanup(); resolve(); };
      const abort = () => { cleanup(); reject(signal.reason); };
      const timer = setTimeout(finish, 20_000);
      const cleanup = () => { clearTimeout(timer); this.off('change', finish); signal?.removeEventListener('abort', abort); };
      this.on('change', finish); signal?.addEventListener('abort', abort, { once: true });
      if (signal?.aborted) abort();
    });
    return this.snapshot(sessionId);
  }
  dispose() { this.controller.bridge.off('event', this.listener); this.changed(); this.removeAllListeners(); }
}

/** Only authenticated, answering owner UIs can grant native consent. No agent tool exposes this service. */
export class SkybridgeUI extends TypertRemoteService {
  constructor(ctx, controller, panel) {
    super(ctx, 'skybridgeUI', { namespace: 'skybridge-ui' });
    this.controller = controller; this.panel = panel;
    for (const init of initializers) init.call(this);
  }
  check(sessionId) {
    const peer = this.ctx.invocation?.peer;
    if (!peer || peer.principal?.kind !== 'owner' || peer.interactions !== 'answer')
      throw new Error('仅已登录的用户界面可以操作 Skybridge 面板');
    if (typeof sessionId !== 'string' || !sessionId || sessionId.length > 200) throw new Error('无效的会话');
  }
  async watch(sessionId, version, signal) {
    this.check(sessionId);
    if (!Number.isSafeInteger(version)) throw new Error('无效的状态版本');
    return this.panel.wait(sessionId, version, signal);
  }
  async connect(sessionId, signal) {
    this.check(sessionId); signal.throwIfAborted();
    const found = await this.ctx.sessionController.resolveAgent(sessionId);
    if ('error' in found) throw new Error(found.error.message);
    await this.controller.start({ agent: found.agent, signal });
    return this.panel.snapshot(sessionId);
  }
  async command(sessionId, body, signal) {
    this.check(sessionId); signal.throwIfAborted();
    if (!body || typeof body !== 'object' || Array.isArray(body) || !COMMANDS.has(body.command)) throw new Error('不支持的面板操作');
    if (this.controller.owner?.id !== sessionId) throw new Error('当前会话未连接桌面，请先连接');
    if ((body.command === 'start' && body.mode === 'assist') || body.command === 'approve') {
      const policy = this.ctx.get('approval');
      const effective = policy && typeof policy.overrideOf === 'function'
        ? policy.overrideOf(this.controller.owner.session) ?? policy.config?.policy ?? 'ask'
        : undefined;
      if (effective !== 'ask') throw new Error('当前 Harness 审批策略不允许桌面输入');
    }
    // Parameters stay on the private helper pipe. Native code revalidates state and request IDs.
    await this.controller.bridge.request('ui', body, { signal, timeout: 90_000 });
    return this.panel.snapshot(sessionId);
  }
}

// Standard decorators expressed as JavaScript (the SDK supports source-mode Remote discovery).
for (const name of ['watch', 'connect', 'command']) {
  Remote(SkybridgeUI.prototype[name], { kind: 'method', name, static: false, private: false,
    addInitializer: init => initializers.push(init) });
}
