import { EventEmitter } from 'node:events';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const sdkVersion = JSON.parse(readFileSync(fileURLToPath(import.meta.resolve('@deepseek-ai/dsh-cua/package.json')), 'utf8')).version;

const isCua = exec => exec.name === 'cua' && !!exec.agent;
const emptyMetrics = () => ({ nativeCalls: 0, succeededCalls: 0, failedCalls: 0, programCalls: 0, screenshotCalls: 0, accessibilityReads: 0 });

/** Observes public Next events; never calls a native helper or bypasses its tool pipeline. */
export class NativeSessions extends EventEmitter {
  constructor(ctx) { super(); this.ctx = ctx; this.records = new Map(); this.owner = null; this.disposed = false; }
  record(id, agent) {
    if (this.disposed) throw new Error('Skybridge 已卸载');
    let record = this.records.get(id);
    if (!record) {
      record = { id, agent, connected: false, active: false, stopped: false, generation: 0, abort: new AbortController(),
        pending: new Set(), roots: new Set(), metrics: emptyMetrics(), operations: [] };
      this.records.set(id, record);
    }
    if (agent) record.agent = agent;
    return record;
  }
  changed(id) { this.emit('change', id); }
  status(id) {
    const r = this.records.get(id);
    return { engine: 'next-cua', sdk: sdkVersion, connected: r?.connected ?? false, active: r?.active ?? false,
      stopped: r?.stopped ?? false, stopping: r?.stopping ?? false, app: r?.app, windowId: r?.windowId,
      metrics: { ...(r?.metrics ?? emptyMetrics()) }, operations: (r?.operations ?? []).map(x => ({ ...x })),
      occupied: this.owner !== null && this.owner !== id };
  }
  start(agent) {
    const r = this.record(agent.id, agent);
    if (r.stopping || r.pending.size) throw new Error('等待正在执行的操作结束后再开始');
    if (r.stopped) { r.abort = new AbortController(); r.generation++; }
    r.connected = true; r.stopped = false; this.changed(agent.id); return this.status(agent.id);
  }
  guard(exec) {
    if (!isCua(exec) && exec.name !== 'cua_run_code') return;
    const id = exec.agent?.id;
    if (!id) return;
    if (this.disposed || this.closing || this.records.get(id)?.stopped) return 'Skybridge 已停止此会话的电脑操作；必须等待用户明确要求恢复。';
    if (isCua(exec) && this.owner !== null && this.owner !== id) return '另一个会话正在操作桌面，请等待其本轮结束。';
  }
  async execute(exec, next) {
    if (!isCua(exec)) return next();
    const denial = this.guard(exec);
    if (denial) throw new Error(denial);
    const r = this.record(exec.agent.id, exec.agent);
    this.owner = r.id; r.active = true; r.connected = true;
    const original = exec.signal;
    exec.signal = AbortSignal.any([original, r.abort.signal]);
    this.changed(r.id);
    const operation = Promise.resolve().then(next);
    r.pending.add(operation);
    try { return await operation; }
    finally { exec.signal = original; r.pending.delete(operation); this.changed(r.id); }
  }
  submitted(event) {
    const r = this.record(event.sessionId);
    if (r.stopped) return;
    const generation = r.generation;
    if (event.target) { r.app = event.target.appName; r.windowId = event.target.windowId; }
    const entry = { method: event.method, app: event.target?.appName, windowId: event.target?.windowId, phase: 'submitted' };
    r.operations = [...r.operations.slice(-15), entry];
    this.changed(r.id);
    // finished means settled, not successful. Never retain typed text or images.
    void event.finished.then(value => {
      if (this.disposed || this.records.get(r.id) !== r || generation !== r.generation || r.stopped) return;
      entry.phase = 'settled';
      if (value.windowId) r.windowId = value.windowId;
      this.changed(r.id);
    }).catch(() => {});
  }
  result(exec, result) {
    if (!isCua(exec)) return;
    const r = this.records.get(exec.agent.id);
    if (!r) return;
    const method = exec.arguments?.method;
    r.metrics.nativeCalls++; r.metrics[result.isError ? 'failedCalls' : 'succeededCalls']++;
    if (method === 'screenshot') r.metrics.screenshotCalls++;
    if (method === 'getState') r.metrics.accessibilityReads++;
    if (exec.parent && !r.roots.has(exec.rootCallId)) { r.roots.add(exec.rootCallId); r.metrics.programCalls++; }
    this.changed(r.id);
  }
  endTurn(id) {
    const r = this.records.get(id);
    if (r) { r.active = false; r.roots.clear(); this.changed(id); }
    if (this.owner === id) this.owner = null;
  }
  async stop(id) {
    const r = this.record(id);
    if (r.stopPromise) { await r.stopPromise; return this.status(id); }
    r.stopped = true; r.stopping = true; r.active = false; r.generation++; r.abort.abort(new Error('用户停止电脑操作')); this.changed(id);
    r.stopPromise = (async () => {
      await Promise.allSettled([...r.pending]);
      const programs = this.ctx.get('cuaPrograms');
      if (r.agent) {
        if (!programs) throw new Error('Next CUA 输入释放服务不可用；停止状态保留，请检查原生插件。');
        await programs.releaseInputs(r.agent);
      }
    })().finally(() => { r.stopping = false; r.stopPromise = null; if (this.owner === id) this.owner = null; this.changed(id); });
    await r.stopPromise; return this.status(id);
  }
  remove(id) {
    const r = this.records.get(id);
    r?.abort.abort(new Error('会话已释放')); this.records.delete(id); if (this.owner === id) this.owner = null; this.changed(id);
  }
  async dispose() {
    this.closing = true;
    const results = await Promise.allSettled([...this.records.keys()].map(id => this.stop(id)));
    this.disposed = true; this.records.clear(); this.removeAllListeners();
    const failures = results.filter(x => x.status === 'rejected').map(x => x.reason);
    if (failures.length) throw new AggregateError(failures, '部分 Next CUA 输入释放失败');
  }
}
