import { EventEmitter } from 'node:events';
import { randomUUID } from 'node:crypto';
import { Remote, TypertRemoteService } from '@deepseek-ai/dsh-typert-protocol';

const initializers = [];
export class PanelState extends EventEmitter {
  constructor(sessions) {
    super(); this.sessions = sessions; this.boot = randomUUID(); this.versions = new Map(); this.disposed = false;
    this.listener = id => { this.versions.set(id, (this.versions.get(id) ?? 0) + 1); this.emit('change', id); };
    sessions.on('change', this.listener);
  }
  snapshot(sessionId) { return { boot: this.boot, version: this.versions.get(sessionId) ?? 0, state: this.sessions.status(sessionId) }; }
  async wait(sessionId, version, signal) {
    signal.throwIfAborted();
    if (!this.disposed && version === (this.versions.get(sessionId) ?? 0)) await new Promise((resolve, reject) => {
      const finish = id => { if (id !== undefined && id !== sessionId) return; cleanup(); resolve(); };
      const abort = () => { cleanup(); reject(signal.reason); };
      const timer = setTimeout(() => finish(), 20_000);
      const cleanup = () => { clearTimeout(timer); this.off('change', finish); signal.removeEventListener('abort', abort); };
      this.on('change', finish); signal.addEventListener('abort', abort, { once: true });
      if (signal.aborted) abort();
    });
    return this.snapshot(sessionId);
  }
  dispose() { this.disposed = true; this.sessions.off('change', this.listener); this.emit('change'); this.removeAllListeners(); }
}

/** UI controls monitoring/stop. All app and system-input grants remain with Next. */
export class SkybridgeUI extends TypertRemoteService {
  constructor(ctx, sessions, panel) {
    super(ctx, 'skybridgeUI', { namespace: 'skybridge-ui' }); this.sessions = sessions; this.panel = panel;
    for (const init of initializers) init.call(this);
  }
  check(sessionId) {
    const peer = this.ctx.invocation?.peer;
    if (!peer || peer.principal?.kind !== 'owner' || peer.interactions !== 'answer') throw new Error('仅已登录的用户界面可以操作 Skybridge 面板');
    if (typeof sessionId !== 'string' || !sessionId || sessionId.length > 200) throw new Error('无效会话');
  }
  async watch(sessionId, version, signal) {
    this.check(sessionId); if (!Number.isSafeInteger(version)) throw new Error('无效状态版本');
    return this.panel.wait(sessionId, version, signal);
  }
  async connect(sessionId, signal) {
    this.check(sessionId); signal.throwIfAborted();
    const found = await this.ctx.sessionController.resolveAgent(sessionId);
    if ('error' in found) throw new Error(found.error.message);
    this.sessions.start(found.agent); return this.panel.snapshot(sessionId);
  }
  async command(sessionId, body, signal) {
    this.check(sessionId); signal.throwIfAborted();
    if (!body || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).some(k => k !== 'command') || body.command !== 'stop') throw new Error('不支持的面板操作');
    await this.sessions.stop(sessionId); return this.panel.snapshot(sessionId);
  }
}
for (const name of ['watch', 'connect', 'command']) {
  Remote(SkybridgeUI.prototype[name], { kind: 'method', name, static: false, private: false, addInitializer: init => initializers.push(init) });
}
