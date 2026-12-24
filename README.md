# Skybridge · Next 原生电脑协作

本版本要求 Harness SDK **0.3.0-rc.3 及以上**，依赖范围为 `>=0.3.0-rc.3`，不设置上限。它直接使用 Next 自带的 Computer Use；不再运行独立的 Skybridge Swift 截图和键鼠引擎。

应用选择、窗口截图、辅助功能读取、输入、授权、实时预览、窗口边框和虚拟指针均由 Next 原生 CUA 提供。Skybridge 提供内嵌状态面板、会话停止与 PTC 内的本地验证辅助函数。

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
- `clickAndObserve(window, elementId, options)`：一次已知点击加结果观察，在一个程序中完成。
- `fillAndVerify(window, elementId, text, options)`：通过 CUA `setValue` 填入字段，并观察结果。只有提供基于真实字段格式的 `verifyValue(tree,text)` 函数，才报告精确字段匹配；否则保持 `unverified`。

`expectText` 验证辅助功能树中的文字，默认等待 1500ms，上限 5000ms。等待预算不包含无法中断的单次原生调用耗时。图片仅在 `includeImage:true` 时取一次最终截图，需要用 `inspect(result.observation.image)` 显式展示。不要直接传入旧版整屏 0–1 坐标，遵循 Next 的窗口坐标 API。

输入失败可能已经产生部分输入；观察失败保留已执行的操作结果。两种情况均不自动重复输入。

## 验证

```sh
npm install
npm run check
npm test
```

测试使用真实 rc.3 和 rc.5 CUA 对象 API，原生通道由测试 dispatcher 模拟；不操作真实桌面。迁移范围、验证及限制见 [NEXT-MIGRATION.md](docs/NEXT-MIGRATION.md)。
