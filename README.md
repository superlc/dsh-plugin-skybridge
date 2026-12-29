# Skybridge · Next 原生电脑协作

本版本要求 Harness SDK **0.3.0-rc.3 及以上**，依赖范围为 `>=0.3.0-rc.3`，不设置上限。它直接使用 Next 自带的 Computer Use；不再运行独立的 Skybridge Swift 截图和键鼠引擎。

应用选择、窗口截图、辅助功能读取、输入、授权、实时预览、窗口边框和虚拟指针均由 Next 原生 CUA 提供。Skybridge 提供内嵌状态面板、会话停止与 PTC 内的本地验证；当前源码进一步支持逐步验证的短流程，减少中间结果交回模型。

## 安装

启用 Next 的“插件 → 内置插件配置 → 自动电脑操作”，完成该原生插件需要的系统与应用权限。默认安装最新正式版：

```sh
dsh plugin add dsh-plugin-skybridge
```

默认安装跟随 npm 的 `latest` 标签，0.3.0 正式版使用原生 Next CUA。固定安装本次正式版可使用 `dsh plugin add dsh-plugin-skybridge@0.3.0`；`next` 标签保留预发布版本。低于 rc.3 的 SDK 会被 peerDependencies 拒绝。DSH 的版本检查包含预发布版本，rc.3、rc.5 和更高版本均可通过此范围。插件不安装第二份 CUA provider，不修改 Next 的授权设置。

## 使用

直接在对话中描述任务，智能体通过 Next `run_code`/`cua_run_code` 执行。无需先调用 `sky_start`。右侧 Skybridge 面板可查看当前应用、窗口、原生调用统计与最近操作；实时画面由 Next 原生预览区显示。

`sky_start` 用于连接状态面板或在用户明确要求后恢复已停止的会话；`sky_status` 查询统计；`sky_stop` 取消在途 CUA、等待其结束并释放持有的输入，阻止该会话继续调用 CUA。停止不撤销 Next 已保存的应用授权。停止按钮不等于撤销已发送的输入。

## 减少模型往返

在 Next PTC 中按照原生 CUA 的指引初始化 `connectCua(() => tools.cua)`；`cua_run_code` 已提供全局 `cua`。两者都应先读取 Next 的 `computer-use` 技能。插件指导模型通过可解析的文件 URL 导入 workflow；安装包也导出 `dsh-plugin-skybridge/workflow`。

辅助函数接受原生 `CuaWindow`：

- `observeWindow(window, options)`：辅助功能优先，条件等待只轮询读取，返回最终状态；默认不截图。
- `invokeAndObserve(window, elementId, options)`：调用观察到的默认辅助功能动作并观察；不支持时不会自动改用鼠标。
- `clickAndObserve(window, elementId, options)`：一次已知点击加结果观察，在一个程序中完成。
- `fillAndVerify(window, elementId, text, options)`：通过 CUA `setValue` 填入字段，并观察结果。只有提供基于真实字段格式的 `verifyValue(tree,text)` 函数，才报告精确字段匹配；否则保持 `unverified`。
- `runWorkflow(window, steps, options)`：在一个 PTC 程序中执行最多 8 个已知步骤；每步从新状态解析唯一目标、执行一次、验证后置条件后才继续。成功默认返回精简步骤证据；`includeTree:true` 返回最终完整树。

`expectText` 验证辅助功能树中的文字，默认等待 1500ms，上限 5000ms。本地截止时间在原生调用返回后检查，不能强行限制无法中断的单次调用。图片仅在 `includeImage:true` 时取一次最终截图，需要用 `inspect(result.observation.image)`（流程结果用 `inspect(result.image)`）显式展示。不要直接传入旧版整屏 0–1 坐标，遵循 Next 的窗口坐标 API。

输入失败可能已经产生部分输入；观察失败保留已执行的操作结果。两种情况均不自动重复输入。

本地源码新增的 `expect(tree)` 与 `verifyValue(tree,text)` 在每次读取时执行，必须同步返回布尔值。相同状态会延长轮询间隔；默认 `maxReads:20` 限制读取次数。`runWorkflow` 默认总预算 15 秒，遇到目标歧义、条件未匹配、取消或未派发立即停止。它只验证调用者的后置条件，持久保存和整任务结果仍需独立检查；遵守 Next 技能要求的单独复核/提交边界。详见 [Skydive 设计与程序示例](docs/SKYDIVE-DESIGN.md)。这些新增优化尚未发布至 npm，当前 `latest` 仍为 0.3.0。

## 验证

```sh
npm install
npm run check
npm test
npm run benchmark:workflow
```

测试使用真实 rc.3 和 rc.5 CUA 对象 API，原生通道由测试 dispatcher 模拟；不操作真实桌面。迁移范围、验证及限制见 [NEXT-MIGRATION.md](docs/NEXT-MIGRATION.md)。
