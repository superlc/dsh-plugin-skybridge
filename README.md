# Skybridge · DSH 内嵌桌面协作

Skybridge is a community desktop collaboration plugin for DeepSeek Harness on macOS. Its controls live in the DSH sidebar and follow the host theme.

**预览版：0.2.0-dsh03.1 · npm 标签：next**

适配 **DSH NEXT 2.0.29-next / Harness 0.3.0-rc.3**；需要 **macOS 14+ / Apple Silicon**。SDK peer 精确匹配 0.3.0-rc.3，其他版本未验证。

## 安装与升级

升级前先停止 Skybridge 协作。在 DSH 的「设置 → 打开 DSH 终端」中执行：

```sh
dsh plugin add dsh-plugin-skybridge@next
```

也可固定版本：

```sh
dsh plugin add dsh-plugin-skybridge@0.2.0-dsh03.1
```

安装后在插件管理器核实版本和运行状态。若宿主提示需要重启，重启后继续。使用相同包名更新，无需先卸载；不要添加 SDK 版本豁免。

## 使用

1. 打开一个已有会话，点击顶部 **Skybridge**，或从右侧栏开始页进入。
2. 点击 **连接当前会话**，此操作不会开始录屏。
3. 选择屏幕与模式：**引导我**只观察和标注；**协助我**可执行授权范围内的键鼠操作。
4. 选择逐次确认或本次会话连续控制；可选开启图片共享。点击开始后切换到目标应用，在当前对话中说明任务。
5. 侧栏显示最近一次屏幕预览、操作确认和状态。结束时点击 **停止协作**；收起侧栏不等于停止。

工具 sky_start 也能连接当前会话的侧栏，随后由用户点击开始。引导圆圈和标注保留透明覆盖层。听写生成草稿，用户确认后才发送。

## 授权与数据流

- 开始、图片共享和操作确认由用户界面控制，模型工具不能授予这些权限。连续授权仅对当前会话有效，最长 10 分钟，停止即撤销。
- 输入前验证近期画面、目标应用、屏幕布局、辅助功能权限和 Harness 审批策略。逐次确认绑定请求 ID，过期确认不能执行新操作。
- 每次执行一个动作。用户实际点击、拖动、滚动或按键可中断当前动作；双击 Esc 停止依赖系统允许全局监听，始终可使用面板停止按钮。
- 面板与 Host 使用 Harness 已认证消息通道；Host 与原生辅助程序使用私有 stdin/stdout。插件不新增网络监听端口、遥测或单独的 API Key。
- 屏幕预览经认证通道显示在绑定会话的面板中。默认观察结果中的 OCR 文字、应用名和坐标进入 Harness 会话，并发送给所选模型提供方。
- 开启图片共享后，截图保存为 Harness 附件，并进入会话及模型请求。停止不会删除已保存的会话或附件。
- 语音仅在点击听写时采集，要求本机识别，不回退到云端；最长 60 秒，不保存音频。
- 停止清理当前预览、待确认操作、覆盖层和麦克风状态。屏幕按显示器采集，没有敏感字段自动遮罩。

## 平台与验证范围

预编译辅助程序为 arm64，使用本地 ad-hoc 签名，未做 Apple 公证或 Developer ID 签名。此包为开发预览；组织分发应自行签名、公证并验证。更新辅助程序后 macOS 可能要求重新确认已有权限。Windows、Linux 和 Intel Mac 不在此预编译包支持范围内。

已使用真实 Harness 0.3.0-rc.3 SDK 通过 **52 项测试**；原生自检通过 **25 项控制状态、14 项观察状态和坐标检查**。实际 DSH 界面已验证侧栏入口、连接、权限读取、模式选项、停止与明暗主题。真实录屏与键鼠任务、手机端完整流程尚未做端到端验证。

## 开发

源码和预编译辅助程序均包含在包内。原生构建需要 macOS、Xcode Command Line Tools 和 Node.js；直接安装不需要重新编译。测试需要对应 Harness SDK。

```sh
npm run check
npm test
npm run build
npm run pack:plugin
```

npm run preview 仅展示早期独立窗口的静态界面；当前内嵌面板请在匹配的 DSH 中验证。

详细记录见 [验证记录](docs/VALIDATION.md)、[架构](docs/ARCHITECTURE.md) 和 [更新记录](docs/CHANGELOG.md)。源码：[superlc/dsh-plugin-skybridge](https://github.com/superlc/dsh-plugin-skybridge)。

MIT License.
