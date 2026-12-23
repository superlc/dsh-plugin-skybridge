import { spawn } from 'node:child_process';
import { EventEmitter } from 'node:events';
import { fileURLToPath } from 'node:url';
import { access } from 'node:fs/promises';

/** Private stdin/stdout transport. No TCP listener, shell, or user-controlled executable. */
export class NativeBridge extends EventEmitter {
  constructor({ spawnProcess = spawn, executable = fileURLToPath(new URL('../native/Skybridge.app/Contents/MacOS/Skybridge', import.meta.url)), checkFile = access } = {}) {
    super();
    this.spawnProcess = spawnProcess; this.executable = executable; this.checkFile = checkFile;
    this.child = null; this.pending = new Map(); this.sequence = 0; this.buffer = ''; this.starting = null; this.disposed = false;
  }
  async launch() {
    if (this.disposed) throw new Error('插件已停用');
    if (this.child) return;
    if (this.starting) return this.starting;
    this.starting = this.#launch();
    try { await this.starting; } finally { this.starting = null; }
  }
  async #launch() {
    await this.checkFile(this.executable);
    if (this.disposed) throw new Error('插件已停用');
    const child = this.spawnProcess(this.executable, [], { stdio: ['pipe', 'pipe', 'pipe'], shell: false });
    this.child = child;
    this.buffer = '';
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', chunk => {
      if (this.child !== child) return;
      this.buffer += chunk;
      if (this.buffer.length > 20_000_000) return this.#fail(new Error('辅助进程响应超过大小限制'), child);
      let end;
      while ((end = this.buffer.indexOf('\n')) >= 0) {
        const line = this.buffer.slice(0, end); this.buffer = this.buffer.slice(end + 1);
        let message;
        try { message = JSON.parse(line); } catch { this.#fail(new Error('辅助进程协议错误'), child); return; }
        if (message.event) this.emit('event', message);
        else {
          const pending = this.pending.get(message.id);
          if (pending) {
            this.pending.delete(message.id); pending.cleanup();
            message.error ? pending.reject(new Error(String(message.error))) : pending.resolve(message.result);
          }
        }
      }
    });
    // Native diagnostics may contain OS paths; never forward them into model context.
    child.stderr.on('data', () => {});
    child.stdin.on('error', error => this.#fail(error, child));
    child.on('error', error => this.#fail(error, child));
    child.on('exit', () => this.#fail(new Error('桌面辅助进程已退出'), child));
  }
  #fail(error, child) {
    if (this.child !== child) return;
    this.child = null; child.kill();
    for (const p of this.pending.values()) { p.cleanup(); p.reject(error); }
    this.pending.clear(); this.emit('event', { event: 'stopped', reason: error.message });
  }
  async request(method, params = {}, { signal, timeout = 30_000 } = {}) {
    signal?.throwIfAborted();
    await this.launch();
    signal?.throwIfAborted();
    const id = ++this.sequence;
    return new Promise((resolve, reject) => {
      const cancel = (error) => {
        if (!this.pending.has(id)) return;
        this.pending.delete(id); cleanup();
        // Withdraw native confirmation immediately; a late click must not execute.
        this.child?.stdin.write(JSON.stringify({ method: 'cancel', params: { requestId: id } }) + '\n');
        reject(error);
      };
      const abort = () => cancel(signal.reason ?? new Error('操作已取消'));
      const timer = setTimeout(() => cancel(new Error('桌面请求超时')), timeout);
      const cleanup = () => { clearTimeout(timer); signal?.removeEventListener('abort', abort); };
      this.pending.set(id, { resolve, reject, cleanup });
      signal?.addEventListener('abort', abort, { once: true });
      this.child.stdin.write(JSON.stringify({ id, method, params }) + '\n');
      if (signal?.aborted) abort();
    });
  }
  close() {
    this.disposed = true;
    const child = this.child;
    if (child) this.#fail(new Error('插件已停用'), child);
  }
}
