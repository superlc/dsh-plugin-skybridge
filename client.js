window.__ModuleLoader__.load({
  id: 'dsh-plugin-skybridge',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const ID = 'dsh-plugin-skybridge';
    const NS = 'skybridge';
    const css =
      '.sky-panel{height:100%;min-height:0;display:flex;flex-direction:column;color:var(--dsw-alias-label-primary);font-family:var(--dsw-font-family);font-size:14px;line-height:1.6;background:var(--dsw-alias-bg-base)}' +
      '.sky-panel *{box-sizing:border-box}.sky-body{overflow:auto;flex:1;padding:20px}.sky-title{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:4px}.sky-title h2{font-size:16px;font-weight:600;margin:0}.sky-muted{color:var(--dsw-alias-label-secondary);font-size:12px}.sky-section{padding:20px 0;border-bottom:1px solid var(--dsw-alias-border-l2)}.sky-section:last-child{border-bottom:0}.sky-section h3{font-size:13px;font-weight:600;margin:0 0 12px}.sky-stack{display:grid;gap:12px}.sky-row{display:flex;gap:8px;align-items:center}.sky-field{display:grid;gap:6px;font-size:13px}.sky-field select,.sky-textarea{width:100%;color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-base);border:1px solid var(--dsw-alias-border-l3);border-radius:var(--dsw-radius-md);font:inherit;padding:8px 10px}.sky-field select{height:36px}.sky-field input{accent-color:var(--dsw-alias-button-primary-fill)}.sky-check{display:flex;gap:8px;align-items:flex-start;font-size:13px}.sky-check input{margin-top:4px}.sky-btn{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;gap:4px;border:0;border-radius:var(--dsw-radius-md);cursor:pointer;font:inherit;font-size:14px;line-height:22px;height:36px;padding:0 14px;color:var(--dsw-alias-label-primary);background:transparent}.sky-btn:disabled{cursor:not-allowed;opacity:.4}.sky-primary{background:var(--dsw-alias-button-primary-fill);color:var(--dsw-alias-label-primary-foreground)}.sky-outline{box-shadow:inset 0 0 0 1px var(--dsw-alias-border-l3)}.sky-small{height:28px;font-size:12px;padding:0 10px;border-radius:var(--dsw-radius-sm)}.sky-full{width:100%}.sky-btn:focus-visible,.sky-field select:focus-visible,.sky-textarea:focus-visible{outline:2px solid var(--dsw-alias-state-business-primary);outline-offset:2px}.sky-modes{display:flex;gap:4px;background:var(--dsw-alias-bg-module-platform);padding:4px;border-radius:var(--dsw-radius-md)}.sky-modes button{flex:1}.sky-modes button[aria-pressed=true]{background:var(--dsw-alias-bg-base);box-shadow:inset 0 0 0 1px var(--dsw-alias-border-l2)}.sky-status{display:flex;gap:6px;align-items:center;font-size:12px;color:var(--dsw-alias-label-secondary)}.sky-dot{width:6px;height:6px;border-radius:50%;background:var(--dsw-alias-state-idle-primary)}.sky-dot[data-active=true]{background:var(--dsw-alias-state-success-primary)}.sky-preview{border:1px solid var(--dsw-alias-border-l2);border-radius:var(--dsw-radius-md);overflow:hidden;min-height:150px;background:var(--dsw-alias-bg-module-platform);display:grid;place-items:center;text-align:center}.sky-empty{padding:24px 18px}.sky-empty svg{margin-bottom:12px;color:var(--dsw-alias-label-tertiary)}.sky-preview img{display:block;width:100%;max-height:280px;object-fit:contain}.sky-preview-caption{display:flex;justify-content:space-between;font-size:12px;color:var(--dsw-alias-label-secondary);margin-top:8px}.sky-footer{border-top:1px solid var(--dsw-alias-border-l2);padding:12px 20px;display:flex;justify-content:space-between;align-items:center;gap:12px;background:var(--dsw-alias-bg-base)}.sky-notice{font-size:12px;color:var(--dsw-alias-label-secondary);overflow-wrap:anywhere;margin:12px 0 0}.sky-error{color:var(--dsw-alias-state-error-primary)}.sky-approval{border:1px solid var(--dsw-alias-state-warn-primary);border-radius:var(--dsw-radius-md);padding:14px;margin-top:16px}.sky-approval h3{margin:0 0 8px;font-size:13px}.sky-approval pre{font-size:12px;white-space:pre-wrap;overflow-wrap:anywhere;max-height:160px;overflow:auto}.sky-textarea{min-height:72px;resize:vertical}.sky-permissions{display:grid;gap:6px;font-size:12px;margin-top:12px}.sky-permissions>div{display:flex;justify-content:space-between;gap:8px}.sky-progress{width:100%;height:3px;accent-color:var(--dsw-alias-state-business-primary)}.sky-head-icon{display:inline-flex;gap:6px;align-items:center}.sky-screen-icon{width:16px;height:16px}@media(hover:hover){.sky-btn:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover)}.sky-primary:hover:not(:disabled){background:var(--dsw-alias-button-primary-hover)}}';
    function Icon({ size = 20 }) {
      return h('svg', { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, 'aria-hidden': true },
        h('rect', { x: 3, y: 4, width: 18, height: 13, rx: 2 }), h('path', { d: 'M8 21h8M12 17v4M8 9l3 3 5-5' }));
    }
    function Button({ children, primary, small, ...props }) {
      return h('button', { type: 'button', ...props, className: 'sky-btn ' + (primary ? 'sky-primary ' : 'sky-outline ') + (small ? 'sky-small ' : '') + (props.className || '') }, children);
    }
    return {
      inject: ['slots', 'sidebarRight', 'sidebarRightTabs', 'connection', 'locale', 'theme'],
      apply(ctx) {
        const t = ctx.locale.bind(NS);
        const zh = {"title": "Skybridge", "description": "使用 Next 原生电脑操作，在当前会话中执行并验证任务", "open": "打开 Skybridge", "native": "原生电脑操作", "intro": "直接在对话中说明任务即可开始，应用授权由 Next 统一处理。此面板用于查看状态和停止操作。", "permissions": "权限与实时预览：插件 → 内置插件配置 → 自动电脑操作。", "occupied": "另一个会话正在操作桌面，请等待本轮结束。", "connect": "连接当前会话", "resume": "恢复当前会话", "disconnected": "尚未执行", "ready": "已连接", "active": "执行中", "stopped": "已停止", "stop": "停止电脑操作", "target": "当前应用与窗口", "window": "窗口", "preview": "应用实时预览由 Next 原生预览区显示，无需重复截图。", "metrics": "执行统计", "nativeCalls": "CUA 调用", "succeededCalls": "调用成功", "failedCalls": "调用失败", "programCalls": "含 CUA 的程序调用", "screenshotCalls": "截图调用", "accessibilityReads": "辅助功能读取", "metricsHelp": "调用成功仅表示该调用返回成功，不代表整个任务已完成；程序调用次数也不等于模型请求次数。", "operations": "最近操作", "empty": "等待 Next CUA 操作", "submitted": "已提交", "settled": "已结束", "feedback": "窗口边框与虚拟指针由 Next 原生电脑操作显示。", "busy": "处理中…", "retry": "重试", "version": "Next 原生版 0.3.0-next.2"};
        const en = {"title": "Skybridge", "description": "Operate and verify tasks with native Next Computer Use", "open": "Open Skybridge", "native": "Native Computer Use", "intro": "Describe your task in chat. Next owns application consent; this panel monitors operations and stops input.", "permissions": "Permissions and previews: Plugins \u2192 Built-in configuration \u2192 Computer Use.", "occupied": "Another conversation is operating the desktop. Wait for its turn to end.", "connect": "Connect this conversation", "resume": "Resume this conversation", "disconnected": "No operations yet", "ready": "Connected", "active": "Running", "stopped": "Stopped", "stop": "Stop Computer Use", "target": "Current app and window", "window": "Window", "preview": "Next shows native app previews without duplicate screenshot requests.", "metrics": "Operation counts", "nativeCalls": "CUA calls", "succeededCalls": "Successful calls", "failedCalls": "Failed calls", "programCalls": "Programs using CUA", "screenshotCalls": "Screenshot calls", "accessibilityReads": "Accessibility reads", "metricsHelp": "Call success does not prove task completion. Program counts are not model-request counts.", "operations": "Recent operations", "empty": "Waiting for Next CUA", "submitted": "Submitted", "settled": "Settled", "feedback": "Next native Computer Use draws window borders and the virtual pointer.", "busy": "Working\u2026", "retry": "Retry", "version": "Native Next 0.3.0-next.2"};
        ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'skybridge.locale');
        const stores = new Map();
        const lifetime = new AbortController();
        async function rpc(method, args, signal = lifetime.signal) {
          const result = await ctx.connection.rpc.call('/api', 'skybridge-ui/' + method, { args }, signal);
          if (!result.ok) throw new Error(result.error?.message || 'Skybridge request failed');
          return result.value;
        }
        function storeFor(sessionId) {
          let store = stores.get(sessionId);
          if (store) return store;
          const listeners = new Set(); const retiredBoots = new Set();
          let snapshot = { version: -1 }, abort, disposed = false;
          const publish = next => {
            if (next.boot && retiredBoots.has(next.boot)) return;
            if (snapshot.boot && next.boot && snapshot.boot !== next.boot) retiredBoots.add(snapshot.boot);
            else if (next.version < snapshot.version) return;
            snapshot = next; for (const fn of listeners) fn();
          };
          const run = async () => {
            abort = new AbortController(); const signal = AbortSignal.any([abort.signal, lifetime.signal]);
            try {
              while (!signal.aborted) { const next = await rpc('watch', { sessionId, version: snapshot.version }, signal); if (!signal.aborted) publish(next); }
            } catch (error) { if (!signal.aborted) publish({ ...snapshot, error: error.message }); }
          };
          store = {
            getSnapshot: () => snapshot,
            subscribe(fn) { listeners.add(fn); if (listeners.size === 1 && !disposed) void run(); return () => { listeners.delete(fn); if (!listeners.size) abort?.abort(); }; },
            async action(method, body) { const result = await rpc(method, { sessionId, ...(body ? { body } : {}) }); publish(result); },
            retry() { abort?.abort(); snapshot = { ...snapshot, version: -1, error: undefined }; if (listeners.size) void run(); },
            dispose() { disposed = true; abort?.abort(); listeners.clear(); },
          };
          stores.set(sessionId, store); return store;
        }
        function usePanel(sessionId) {
          const store = storeFor(sessionId);
          return [React.useSyncExternalStore(store.subscribe, store.getSnapshot), store];
        }
        function Header({ sessionId }) {
          const [data] = usePanel(sessionId); const opened = React.useRef(false);
          React.useEffect(() => {
            if (data.state?.connected && !opened.current) ctx.sidebarRight.openTabIn(sessionId, 'skybridge');
            opened.current = !!data.state?.connected;
          }, [sessionId, data.state?.connected]);
          return h(React.Fragment, null, h('style', null, css),
            h('button', { type:'button', className:'sky-btn sky-small sky-head-icon', title:t('open'), 'aria-label':t('open'), onClick:() => ctx.sidebarRight.openTabIn(sessionId,'skybridge') }, h(Icon,{size:16}), 'Skybridge'));
        }
        function Panel({ sessionId, useTabInfo }) {
          const [data, store] = usePanel(sessionId); const info = useTabInfo();
          const state = data.state || {}; const metrics = state.metrics || {};
          const [busy,setBusy] = React.useState(false); const [error,setError] = React.useState('');
          const act = async (method,body) => { setBusy(true); setError(''); try { await store.action(method,body); } catch(e) { setError(e.message); } finally { setBusy(false); } };
          const help = text => h('div',{className:'sky-muted'},text);
          return h('section',{className:'sky-panel','aria-label':'Skybridge',hidden:!info.tab.visible},
            h('style',null,css),busy&&h('progress',{className:'sky-progress','aria-label':t('busy')}),
            h('div',{className:'sky-body'},
              h('div',{className:'sky-title'},h('h2',null,'Skybridge'),h('div',{className:'sky-status'},h('span',{className:'sky-dot','data-active':!!state.active}),t(state.stopped?'stopped':state.active?'active':state.connected?'ready':'disconnected'))),
              help(t('description')),
              h('div',{className:'sky-section sky-stack'},h('h3',null,t('native')),help(t('intro')),help(t('permissions')),
                state.occupied&&help(t('occupied')),
                (!state.connected||state.stopped)&&h(Button,{primary:true,disabled:busy||state.stopping||state.occupied,onClick:()=>act('connect')},t(state.stopped?'resume':'connect'))),
              h('div',{className:'sky-section sky-stack'},h('h3',null,t('target')),help(state.app||t('empty')),
                state.windowId&&help(t('window')+' '+state.windowId),help(t('preview'))),
              h('div',{className:'sky-section sky-stack'},h('h3',null,t('metrics')),
                ...['nativeCalls','succeededCalls','failedCalls','programCalls','screenshotCalls','accessibilityReads'].map(key=>h('div',{className:'sky-row',key},h('span',null,t(key)),h('strong',null,String(metrics[key]||0)))),help(t('metricsHelp'))),
              h('div',{className:'sky-section sky-stack'},h('h3',null,t('operations')),
                !(state.operations||[]).length&&help(t('empty')),
                ...(state.operations||[]).map((op,i)=>h('div',{className:'sky-row',key:i},h('code',null,op.method),help(op.app||''),help(t(op.phase)))),
                help(t('feedback'))),
              (error||data.error)&&h('p',{className:'sky-notice sky-error',role:'alert'},error||data.error),
              data.error&&h(Button,{small:true,onClick:()=>store.retry()},t('retry'))),
            h('div',{className:'sky-footer'},help(t('version')),h(Button,{small:true,disabled:busy||state.stopping||!state.connected||state.stopped,onClick:()=>act('command',{command:'stop'})},t('stop'))));
        }
        ctx.effect(() => ctx.sidebarRightTabs.register({id:ID,kind:'skybridge',title:()=>t('title'),keepMounted:true,guide:[{id:'skybridge',order:35,title:()=>t('title'),description:()=>t('description'),icon:Icon}]}),'skybridge.tab');
        ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab',()=>ctx.slots.register({name:'sidebar.right.pane.tab',key:ID,locale:NS},Panel)),'skybridge.panel');
        ctx.effect(() => ctx.slots.inject('conversation.session.header.actions',()=>ctx.slots.register({name:'conversation.session.header.actions',id:ID,locale:NS,order:20},Header)),'skybridge.entry');
        ctx.effect(() => () => { lifetime.abort(); for(const store of stores.values()) store.dispose(); stores.clear(); },'skybridge.dispose');
      },
    };
  },
});
