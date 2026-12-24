import { defineTool } from '@deepseek-ai/dsh-tools';
import { NativeSessions } from './native-sessions.js';
import { PanelState, SkybridgeUI } from './panel.js';
import { nativeGuidance } from './guidance.js';

export const name = 'skybridge';
export const inject = ['tools', 'typert', 'sessionController', 'systemPrompt', 'cuaAccess', 'cuaPrograms'];

/** Next owns execution, grants, capture, previews and operation animations. */
export function apply(ctx) {
  const sessions = new NativeSessions(ctx);
  const panel = new PanelState(sessions);
  new SkybridgeUI(ctx, sessions, panel);
  ctx.on('cua/operation-submit', event => sessions.submitted(event));
  ctx.on('tools/result', (exec, result) => sessions.result(exec, result));
  ctx.on('tools/execute', (exec, next) => sessions.execute(exec, next));
  ctx.tools.guard(exec => sessions.guard(exec));
  ctx.on('session/event', (session, event) => { if (event.type === 'turn/end') sessions.endTurn(session.id); });
  ctx.on('agent/disposed', ({ agent }) => sessions.remove(agent.id));
  ctx.systemPrompt.section({ name: 'skybridge-next', order: 75, text: () => nativeGuidance(),
    retirement: 'Skybridge workflow helpers are no longer available. Use the installed Next CUA guidance.' });
  const output = { schema: { type: 'json' }, render: (_args, value) => [{ type: 'text', text: JSON.stringify(value) }] };
  const register = (toolName, description, execute) => ctx.tools.register(defineTool({
    name: toolName, description, parameters: {}, output, isConcurrencySafe: () => false,
    execute: (args, exec) => {
      if (Object.keys(args).length) throw new Error('此工具不接受参数');
      if (!exec.agent) throw new Error('需要 Harness 会话');
      exec.signal.throwIfAborted();
      return execute(exec);
    },
  }));
  register('sky_start', 'Resume this conversation after an explicit user request, or open its embedded Skybridge monitor. Does not grant application or system-input access. Normal tasks use Next CUA directly without calling this first.', exec => sessions.start(exec.agent));
  register('sky_status', 'Read Next CUA operations, native call outcomes and program-call counts for this conversation. These are not whole-task success or model-request counts.', exec => sessions.status(exec.agent.id));
  register('sky_stop', 'Stop this conversation’s CUA input, cancel in-flight native calls and release held input. Later CUA calls remain blocked until the user explicitly resumes. Does not revoke Next saved application grants.', exec => sessions.stop(exec.agent.id));
  ctx.on('dispose', async () => { panel.dispose(); await sessions.dispose(); });
  return { sessions, panel };
}
