const $ = id => document.getElementById(id);
const native = !!window.webkit?.messageHandlers?.skybridge;
let state = { active: false, connected: !native, mode: 'guide', authorization: 'per-action', displayId: 1, shareImages: false, screenPermission: false, accessibilityPermission: false, microphoneActive: false, displays: [{ id: 1, name: '1 · 主显示器（预览）' }] };
let frameTime = 0;
let approvalRequestId = null;
function renderAuthorization() {
  const assist = document.querySelector('input[name="mode"]:checked').value === 'assist';
  const continuous = assist && $('authorization').value === 'session';
  $('authorization-options').hidden = !assist;
  $('authorization').disabled = state.active;
  $('authorization-help').textContent = continuous ? '点击开始即授权本次会话连续执行点击、输入和快捷键，不再逐次确认。授权最长 10 分钟；停止或双击 Esc 即撤销。' : '每一步先显示操作详情，确认后执行。';
  if (!state.active && state.connected) $('start').innerHTML = continuous ? '授权并开始连续控制 <span>↗</span>' : '开始协作 <span>↗</span>';
  $('authorization-status').hidden = !state.active;
  $('authorization-status').textContent = state.mode !== 'assist' ? '引导模式 · 仅观察与标注' : state.authorization === 'session' ? '连续控制已授权 · 本次会话有效，最长 10 分钟' : '逐次确认 · 每个操作由你确认';
}
const kindLabels = { click: '单击', double_click: '双击', right_click: '右键单击', type: '输入文字', fill: '填写输入框（点击、替换全文、验证）', key: '按键', scroll: '滚动' };
function renderState(next) {
  state = next;
  document.body.classList.toggle('active', state.active);
  $('status').classList.toggle('active', state.active);
  $('status').replaceChildren(document.createElement('i'), document.createTextNode(state.active ? (state.pending ? '等待确认' : state.executing ? '执行中' : '协作中') : '未开始'));
  $('start').disabled = state.active || !state.connected;
  $('start').innerHTML = state.active ? '协作已开启 <span>✓</span>' : state.connected ? '开始协作 <span>↗</span>' : '请从 Harness 重新连接 <span>↗</span>';
  $('mode-options').disabled = state.active; $('display').disabled = state.active; $('share-image').disabled = state.active;
  for (const id of ['instruction', 'mic', 'stop']) $(id).disabled = !state.active;
  $('send').disabled = !state.active || !$('instruction').value.trim();
  for (const [id, permission, label] of [['screen-permission', 'screenPermission', '录屏'], ['input-permission', 'accessibilityPermission', '控制']]) {
    $(id).classList.toggle('granted', state[permission]);
    $(id).replaceChildren(document.createElement('i'), document.createTextNode(label + (state[permission] ? '已授权' : '待授权')));
  }
  const selected = state.active ? state.displayId : Number($('display').value) || state.displayId;
  $('display').replaceChildren(...(state.displays ?? []).map(display => { const o = document.createElement('option'); o.value = display.id; o.textContent = display.name; return o; }));
  $('display').value = (state.displays ?? []).some(d => d.id === selected) ? selected : state.displayId;
  $('mic').classList.toggle('listening', state.microphoneActive);
  $('mic').querySelector('span').textContent = state.microphoneActive ? '结束听写' : '听写';
  $('mic').setAttribute('aria-label', state.microphoneActive ? '结束本机听写' : '开始本机听写');
  renderAuthorization();
}
function post(command, data = {}) {
  if (native) { window.webkit.messageHandlers.skybridge.postMessage({ command, ...data }); return; }
  // Explicit UI preview: no OS access, requests, or simulated model completion.
  if (command === 'start') { renderState({ ...state, ...data, active: true }); $('notice').textContent = '预览中的按钮状态已切换。原生版需录屏授权，当前没有读取屏幕。'; }
  if (command === 'stop') window.skybridgeReceive({ type: 'stopped', text: '交互预览已停止' });
  if (command === 'send') $('notice').textContent = '这是交互预览，未向 Harness 发送指令。请安装插件使用真实会话。';
  if (command === 'mic') $('notice').textContent = '本机听写仅在安装后的 macOS 辅助应用中可用。';
  if (command === 'refresh') $('notice').textContent = '预览没有系统权限；安装后的面板会显示真实权限状态。';
}
window.skybridgeReceive = message => {
  if (message.type === 'state') renderState(message.state);
  if (message.type === 'notice') $('notice').textContent = message.text;
  if (message.type === 'draft') { $('instruction').value = message.text; $('send').disabled = !state.active || !message.text.trim(); }
  if (message.type === 'frame') {
    $('frame').src = 'data:image/jpeg;base64,' + message.jpeg; $('frame').hidden = false; $('screen-empty').hidden = true;
    $('screen-app').textContent = message.app; $('frame-meta').textContent = message.width + ' × ' + message.height + ' · ' + (message.observationMode === 'vision' ? '视觉 · 跳过 OCR' : message.count + ' 段文字') + (message.timings ? ' · ' + Math.round(message.timings.observeTotalMs) + ' ms' : '');
    frameTime = Date.now(); $('frame-age').textContent = '刚刚';
  }
  if (message.type === 'approval') {
    approvalRequestId = message.requestId;
    const a = message.action; $('approval').hidden = false; $('action-reason').textContent = a.reason;
    $('action-detail').textContent = [kindLabels[a.kind] || a.kind, a.text !== undefined ? '完整输入：\n' + a.text : '', a.key ? (a.modifiers ?? []).join('+') + (a.modifiers?.length ? '+' : '') + a.key : '', a.x !== undefined ? '位置：' + (a.x * 100).toFixed(1) + '%, ' + (a.y * 100).toFixed(1) + '%' : '', a.deltaY !== undefined ? '滚动：' + a.deltaY + ' 像素' : ''].filter(Boolean).join('\n');
    $('action-focus').textContent = '确认后会切回「' + message.app + '」，1 秒后执行。这一步可能发送、修改或删除内容，请核对。';
    $('approval').scrollIntoView({ block: 'nearest' });
  }
  if (message.type === 'cancelled') { approvalRequestId = null; $('approval').hidden = true; }
  if (message.type === 'stopped') {
    approvalRequestId = null; $('authorization').value = 'per-action';
    renderState({ ...state, active: false, connected: !native, authorization: 'per-action', executing: false, pending: false, microphoneActive: false });
    $('approval').hidden = true; $('frame').removeAttribute('src'); $('frame').hidden = true; $('screen-empty').hidden = false;
    $('screen-app').textContent = '你的工作，留在你的桌面'; $('frame-meta').textContent = '按需采集 · 不连续录制';
    $('frame-age').textContent = '—'; frameTime = 0; $('notice').textContent = message.text;
  }
};
$('start').addEventListener('click', () => post('start', { mode: document.querySelector('input[name="mode"]:checked').value, authorization: $('authorization').value, displayId: Number($('display').value), shareImages: $('share-image').checked }));
$('mode-options').addEventListener('change', renderAuthorization);
$('authorization').addEventListener('change', renderAuthorization);
$('stop').addEventListener('click', () => post('stop'));
$('refresh').addEventListener('click', () => post('refresh'));
$('mic').addEventListener('click', () => post('mic'));
$('send').addEventListener('click', () => { if (state.active && $('instruction').value.trim()) post('send', { text: $('instruction').value.trim() }); });
$('instruction').addEventListener('input', () => { $('send').disabled = !state.active || !$('instruction').value.trim(); });
$('approve').addEventListener('click', () => { if (approvalRequestId !== null) { const requestId = approvalRequestId; approvalRequestId = null; $('approval').hidden = true; post('approve', { requestId }); } });
$('reject').addEventListener('click', () => { if (approvalRequestId !== null) { const requestId = approvalRequestId; approvalRequestId = null; $('approval').hidden = true; post('reject', { requestId }); } });
let lastEscape = 0;
document.addEventListener('keydown', event => { if (event.key === 'Escape') { const now = Date.now(); if (now - lastEscape < 700 && state.active) post('stop'); lastEscape = now; } });
setInterval(() => { if (frameTime) $('frame-age').textContent = Math.floor((Date.now() - frameTime) / 1000) + ' 秒前'; }, 1000);
document.body.classList.toggle('native', native);
$('preview-banner').hidden = native;
renderState(state);
