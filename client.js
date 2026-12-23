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
        const zh = {
          title:'Skybridge', description:'在当前会话中观察、引导和协助操作桌面', open:'打开 Skybridge', connect:'连接当前会话', connecting:'连接中…', disconnected:'未连接', ready:'已连接', active:'协作中', occupied:'桌面正在另一个会话中使用，请先在那里停止。', intro:'控制面板已融入 DSH。连接后选择屏幕与协作方式。', settings:'协作设置', guide:'引导我', assist:'协助我', guideHelp:'观察屏幕并标注位置，不执行键鼠操作。', assistHelp:'在你选择的授权范围内执行键鼠操作。', display:'屏幕', choose:'选择屏幕', authorization:'键鼠授权', perAction:'逐次确认', session:'本次会话连续控制', grantHelp:'连续授权最长 10 分钟，停止后立即失效。', images:'允许模型接收截图', imagesHelp:'开启后截图会进入 Harness 会话，并发送给所选模型提供方。', start:'开始协作', startSession:'授权并开始连续控制', stop:'停止协作', screenPermission:'屏幕录制', accessibility:'辅助功能', granted:'已授权', missing:'未授权', refresh:'刷新权限', preview:'屏幕预览', empty:'等待首次观察', emptyHelp:'开始后切换到目标应用，在当前对话中说明任务。', previewAlt:'最近一次屏幕观察', approval:'等待你确认', approve:'确认并执行', reject:'拒绝', focusHelp:'确认后将切回目标应用执行。', voice:'听写', voiceStop:'停止听写', draft:'语音草稿', send:'发送到当前会话', placeholder:'听写或输入指令，确认后发送', footer:'双击 Esc 可停止', noCapture:'连接面板不会开始录屏。', error:'连接中断，请点击重试。', retry:'重试', busy:'正在处理…', version:'内嵌版 0.2.0', stopped:'已停止', close:'收起面板不会撤销授权；结束时请点击停止。'
        };
        const en = {
          title:'Skybridge', description:'Observe, guide and assist in this conversation', open:'Open Skybridge', connect:'Connect this conversation', connecting:'Connecting…', disconnected:'Disconnected', ready:'Connected', active:'Active', occupied:'The desktop is in use by another conversation. Stop it there first.', intro:'Your desktop controls, inside DSH. Connect to choose a display and mode.', settings:'Session setup', guide:'Guide me', assist:'Assist me', guideHelp:'Observe and annotate without keyboard or mouse input.', assistHelp:'Act within the input authorization you choose.', display:'Display', choose:'Choose a display', authorization:'Input authorization', perAction:'Confirm each action', session:'Authorize this session', grantHelp:'Session authorization expires after 10 minutes or when stopped.', images:'Allow screenshots to reach the model', imagesHelp:'Screenshots enter the Harness conversation and are sent to your selected model provider.', start:'Start session', startSession:'Authorize and start', stop:'Stop session', screenPermission:'Screen recording', accessibility:'Accessibility', granted:'Granted', missing:'Not granted', refresh:'Refresh permissions', preview:'Screen preview', empty:'Waiting for an observation', emptyHelp:'After starting, switch to the target app and describe your task in the conversation.', previewAlt:'Most recent screen observation', approval:'Your confirmation is required', approve:'Confirm and execute', reject:'Reject', focusHelp:'Confirming returns focus to the target app.', voice:'Dictate', voiceStop:'Stop dictation', draft:'Instruction draft', send:'Send to this conversation', placeholder:'Dictate or type, then confirm to send', footer:'Double-press Esc to stop', noCapture:'Connecting does not start screen capture.', error:'Connection interrupted. Retry to reconnect.', retry:'Retry', busy:'Working…', version:'Embedded 0.2.0', stopped:'Stopped', close:'Collapsing this panel keeps authorization active. Use Stop to end it.'
        };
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
          const state = data.state || {};
          const [mode, setMode] = React.useState('guide');
          const [authorization, setAuthorization] = React.useState('per-action');
          const [display, setDisplay] = React.useState('');
          const [shareImages, setShareImages] = React.useState(false);
          const [draft, setDraft] = React.useState('');
          const [busy, setBusy] = React.useState(false);
          const [error, setError] = React.useState('');
          React.useEffect(() => { if (data.draft !== undefined) setDraft(data.draft); }, [data.draft]);
          React.useEffect(() => { if (state.active) { setMode(state.mode); setAuthorization(state.authorization); setShareImages(state.shareImages); } }, [state.active, state.mode, state.authorization, state.shareImages]);
          const selected = display || String(state.displayId || state.displays?.[0]?.id || '');
          const act = async (method, body) => { setBusy(true); setError(''); try { await store.action(method,body); return true; } catch(e) { setError(e.message); return false; } finally { setBusy(false); } };
          const command = (name, body = {}) => act('command', {command:name,...body});
          const button = (label,onClick,props={}) => h(Button,{onClick,disabled:busy,...props},label);
          const help = text => h('div',{className:'sky-muted'},text);
          const frame = data.frame;
          const approval = data.approval;
          return h('section', { className:'sky-panel','aria-label':'Skybridge', hidden:!info.tab.visible },
            h('style',null,css), busy && h('progress',{className:'sky-progress','aria-label':t('busy')}),
            h('div',{className:'sky-body'},
              h('div',{className:'sky-title'},h('h2',null,'Skybridge'),h('div',{className:'sky-status'},h('span',{className:'sky-dot','data-active':!!state.active}),t(state.active?'active':state.connected?'ready':'disconnected'))),
              help(t('description')),
              !state.connected ? h('div',{className:'sky-section sky-stack'},help(t(data.occupied?'occupied':'intro')),
                button(t('connect'),()=>act('connect'),{primary:true,disabled:busy||data.occupied}),help(t('noCapture'))) :
              h('div',{className:'sky-section sky-stack'},
                !state.active && h(React.Fragment,null,
                  h('h3',null,t('settings')),
                  h('div',{className:'sky-modes',role:'group','aria-label':t('settings')},
                    ...['guide','assist'].map(value => h('button',{type:'button',className:'sky-btn',key:value,'aria-pressed':mode===value,onClick:()=>setMode(value),disabled:busy},t(value)))),
                  help(t(mode==='guide'?'guideHelp':'assistHelp')),
                  h('label',{className:'sky-field'},t('display'),h('select',{value:selected,onChange:e=>setDisplay(e.target.value),disabled:busy},!state.displays?.length&&h('option',{value:''},t('choose')),...(state.displays||[]).map(d=>h('option',{key:d.id,value:String(d.id)},d.name)))),
                  mode==='assist'&&h('label',{className:'sky-field'},t('authorization'),h('select',{value:authorization,onChange:e=>setAuthorization(e.target.value),disabled:busy},h('option',{value:'per-action'},t('perAction')),h('option',{value:'session'},t('session'))),help(t('grantHelp'))),
                  h('label',{className:'sky-check'},h('input',{type:'checkbox',checked:shareImages,onChange:e=>setShareImages(e.target.checked),disabled:busy}),h('span',null,t('images'),help(t('imagesHelp')))),
                  button(t(mode==='assist'&&authorization==='session'?'startSession':'start'),()=>command('start',{mode,authorization,displayId:Number(selected),shareImages}),{primary:true,disabled:busy||!selected})
                ),
                state.active && h('div',{className:'sky-stack'},help(t(state.mode==='assist'?'assist':'guide')+' · '+(state.mode==='assist'?t(state.authorization==='session'?'session':'perAction'):t('guideHelp'))),help(t('close'))),
                h('div',{className:'sky-permissions'},...['screenPermission','accessibility'].map((label,i)=>h('div',{key:label},h('span',null,t(label)),h('span',{className:'sky-muted'},t(state[i===0?'screenPermission':'accessibilityPermission']?'granted':'missing'))))),
                !state.active && button(t('refresh'),()=>command('refresh'),{small:true})
              ),
              approval&&h('div',{className:'sky-approval',role:'alert'},h('h3',null,t('approval')),h('p',null,approval.action.reason),help(approval.app),h('pre',null,JSON.stringify(approval.action,null,2)),help(t('focusHelp')),h('div',{className:'sky-row'},button(t('reject'),()=>command('reject',{requestId:approval.requestId})),button(t('approve'),()=>command('approve',{requestId:approval.requestId}),{primary:true}))),
              h('div',{className:'sky-section'},h('h3',null,t('preview')),h('div',{className:'sky-preview'},frame?.jpeg?h('img',{src:'data:image/jpeg;base64,'+frame.jpeg,alt:t('previewAlt')}):h('div',{className:'sky-empty'},h(Icon,{size:32}),h('div',null,t('empty')),help(t('emptyHelp')))),frame&&h('div',{className:'sky-preview-caption'},h('span',null,frame.app),h('span',null,frame.observationMode))),
              state.active&&h('div',{className:'sky-section sky-stack'},h('h3',null,t('draft')),h('textarea',{className:'sky-textarea',value:draft,onChange:e=>setDraft(e.target.value),placeholder:t('placeholder'),'aria-label':t('draft'),maxLength:8000}),h('div',{className:'sky-row'},button(t(state.microphoneActive?'voiceStop':'voice'),()=>command('mic'),{small:true}),button(t('send'),async()=>{if (await command('send',{text:draft})) setDraft('');},{small:true,disabled:busy||!draft.trim()}))),
              data.notice&&h('p',{className:'sky-notice',role:'status'},data.notice),
              (error||data.error)&&h('p',{className:'sky-notice sky-error',role:'alert'},error||data.error),
              data.error&&button(t('retry'),()=>store.retry(),{small:true})
            ),
            h('div',{className:'sky-footer'},help(t(state.active?'footer':'version')),button(t('stop'),()=>command('stop'),{small:true,disabled:!state.connected}))
          );
        }
        ctx.effect(() => ctx.sidebarRightTabs.register({id:ID,kind:'skybridge',title:()=>t('title'),keepMounted:true,guide:[{id:'skybridge',order:35,title:()=>t('title'),description:()=>t('description'),icon:Icon}]}),'skybridge.tab');
        ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab',()=>ctx.slots.register({name:'sidebar.right.pane.tab',key:ID,locale:NS},Panel)),'skybridge.panel');
        ctx.effect(() => ctx.slots.inject('conversation.session.header.actions',()=>ctx.slots.register({name:'conversation.session.header.actions',id:ID,locale:NS,order:20},Header)),'skybridge.entry');
        ctx.effect(() => () => { lifetime.abort(); for(const store of stores.values()) store.dispose(); stores.clear(); },'skybridge.dispose');
      },
    };
  },
});
