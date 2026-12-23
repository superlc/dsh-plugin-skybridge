# Skybridge · DeepSeek Harness 桌面协作插件

面向 **macOS 14+ / Apple Silicon** 的桌面协作插件，借鉴 Skydive 的「观察屏幕、接受指令、引导和协助操作」体验。复用 Harness 当前会话和模型，不需要另填 API Key。

Skybridge is a community desktop-control preview for DeepSeek Harness: screen observation, OCR or image input, on-screen guidance, and locally authorized mouse/keyboard actions. The bundled helper targets macOS 14+ on Apple Silicon.

源代码：[superlc/dsh-plugin-skybridge](https://github.com/superlc/dsh-plugin-skybridge)。问题反馈：[GitHub Issues](https://github.com/superlc/dsh-plugin-skybridge/issues)。

**适配基线：本机 DSH Desktop 2.0.9 / Harness 0.1.5-rc.1。** 这是根据实际安装包接口开发的预览版本，未验证 Harness 0.2/0.3、新版官方桌面端或 Tauri 版。它不是 OpenAI 或 DeepSeek 官方产品。

## 已实现的能力

- **观察屏幕**：选择一个显示器，通过 ScreenCaptureKit 按需采集；本地 Vision OCR 返回文字、置信度和归一化坐标，文字模型也能使用。
- **自动视觉输入**：用户勾选「允许模型接收截图」，且当前模型声明支持图片时，默认直接发送截图并跳过 OCR；否则自动使用本地 OCR。支持显式选择 vision / ocr / hybrid。
- **操作后附带观察**：默认在动作完成后返回新截图或 OCR 与新 frameId，模型可以直接判断下一步，减少单独调用观察工具的往返。
- **耗时统计**：工具返回截图、OCR、编码、画面校验、执行、等待、附件保存与插件总耗时；面板显示本次观察方式和原生观察耗时。
- **引导模式**：屏幕上显示可穿透点击的圆环和文字，8 秒后消失，不注入键鼠事件。
- **协助模式**：单击、双击、右键、滚动、Unicode 输入和有限快捷键。可选择「逐次确认」或「本次会话连续控制」。连续控制在本地面板授权一次后按任务执行，免去每一步确认；逐次确认仍显示完整操作详情。
- **语音指令**：本机中文离线听写，结果先进入文字草稿，用户确认后发送到当前 Harness 会话；没有离线识别模型时明确提示使用文字。
- **中断与停止**：普通鼠标移动不再中断。执行期间在面板之外真实点击、拖动、滚动或按键，只取消当前动作并保留连接。面板停止按钮、双击 Esc、10 分钟会话时限、宿主断开和插件卸载才会结束会话并撤销授权。
- **隔离**：一次只绑定一个 Harness 会话；请求串行执行；过期画面、前台应用变化、屏幕布局变化和明显画面变化会阻止输入。

这是「按需观察 → 模型决策 → 按授权方式执行单个动作 → 再观察」的实现。**未实现 Skydive 的原生实时音视频模型链路、连续视频理解、语音直接打断推理、TTS 或对应延迟/性能。** 不会把普通文字模型当作实时多模态模型。

## 安装

0.1.3 修复面板指令和停止通知缺少消息身份、导致会话恢复失败的问题。升级不会自动修复旧日志；请先备份并针对损坏记录补齐身份，保留正文、序号和时间。

当前预览可通过本地 `.tgz` 安装。0.1.3 发布到 npm 后，可在 DSH 专用终端使用 `dsh plugin add dsh-plugin-skybridge@0.1.3`。社区目录收录与 npm 发布是两个独立步骤；目录条目不代表运行兼容性审核。

1. 在 DSH Desktop 的「设置」中点击「打开 DSH 终端」。2.0.9 的社区市场没有本地包导入按钮，请在这个专用终端运行 `dsh plugin add "安装包的绝对路径/dsh-plugin-skybridge-0.1.3.tgz"`。该终端会自动指向当前桌面 Profile，无需另装 dsh 或指定一个新 Profile。也支持把参数换为完整插件文件夹的绝对路径。
2. 命令成功后，从 DSH 设置中的「重启」菜单重启桌面端。插件会随当前 Profile 加载。包内包含 `package.json`、`cordis.patch.yml`、Host 入口和已编译的 `native/Skybridge.app`。
3. 在一个普通 Harness 会话中输入：

   > 使用 Skybridge，先调用 sky_start 打开桌面协作面板。我想让你引导我找到当前页面的导出入口。

4. 在面板选屏幕和模式。希望免去逐步确认时，选择「协助我」→「键鼠授权方式：本次会话连续控制」→「授权并开始连续控制」；也可保留「逐次确认」。首次使用由 macOS 请求「屏幕与系统音频录制」权限；协助模式另外需要「辅助功能」权限。到系统设置 → 隐私与安全中为 **Skybridge** 授权。若系统要求重启辅助应用，关闭面板后让 Harness 再调用 `sky_start`。
5. 切换到目标应用，在面板输入具体任务并发送。模型用 `sky_observe` 观察，用 `sky_annotate` 引导，或用 `sky_action` 根据当前授权执行一个动作。观察时不要切换应用。
6. 要结束时点固定在面板底部的「停止」。再次使用需在 Harness 重新调用 `sky_start`，然后由用户手动开启。

0.1.3 升级：先在旧版面板停止协作，在上述 DSH 专用终端再次执行 `dsh plugin add`，参数使用新版 .tgz 的绝对路径，然后从设置重启 DSH。这个命令会按同一个包名更新，无需先卸载。新面板右上角应显示 **0.1.3 / PREVIEW**。

本次修复没有自动修改已安装的 DSH Profile 或重启正在运行的 DSH。0.1.2 已完成本地编译、真实 SDK 接口与原生状态回归；**新版在真实桌面上执行任务的端到端验证仍待完成**。

### 安装与兼容说明

- 分发包内的二进制为 **arm64**，采用本地 ad-hoc 签名，未做 Apple 公证，也没有 Developer ID 签名。适合本机开发预览；组织范围分发前应按组织流程签名、公证并测试。不要通过关闭 Gatekeeper 或关闭其他系统保护解决安装问题。
- Host 通过私有 stdin/stdout 启动独立辅助应用；无需让 Electron 的 utilityProcess 直接调用 BrowserWindow。
- `@deepseek-ai/dsh-tools` 是由宿主提供的可选 peer，声明匹配 `0.1.5-rc.1`。如果插件管理器报告 SDK 不匹配，请使用对应版本适配，不能仅放宽版本范围后宣称兼容。
- 如果本地文件夹安装显示模块找不到，请安装 `.tgz`，让宿主的包管理流程解析依赖和 bundle。不要手动复制单个 JS 文件。
- Windows / Linux 暂未实现。Intel Mac 可以基于源码编译原生部分，但未在 Intel 设备验证。

## 使用建议

使用支持图片的模型（例如 DeepSeek 4.1-Flash）时，在开始前勾选「允许模型接收截图」，默认 auto 即可启用 vision，跳过 OCR。DSH 必须正确声明该模型支持 image 输入；插件不会伪造模型能力。文字密集界面可显式使用 ocr 或 hybrid。简单任务可在 DSH 选择非思考模式，插件不会自动修改模型设置。

每一次操作都必须用最近 sky_observe.frameId 或 sky_action.observation.frameId。旧的操作前画面会失效，但操作成功返回的新观察可以直接用于下一步，无需重复 sky_observe。画面超过 30 秒、用户停止或画面发生变化后要重新观察。确认超时不会执行，也不释放会话连接。长文本输入被打断时可能已经输入了一部分，先观察再决定如何处理。用户主动中断或拒绝后，等待用户新指令，不自动重试。

连续授权仅对当前绑定会话有效，最长 10 分钟。停止会撤销授权，下次需要重新选择并开启。模型不能通过工具参数自行开启连续控制。当前模式与授权方式可以通过 `sky_status` 查看；执行错误不等于断连，画面失效时重新观察即可，不需要重启插件。

双击 Esc 的全局监听依赖 macOS 允许读取相应键盘事件。未授予辅助功能/输入监听时，引导模式的全局 Esc 可能不可用；面板有焦点时的 Esc 与面板停止按钮仍可用。协助模式会先检查辅助功能权限。

## 数据流与隐私

- 插件没有独立网络接口、网络监听端口、遥测或另外的 API Key；模型请求继续由 Harness 负责。
- 默认：截图只存于辅助进程内存和本地面板；观察返回的 **OCR 文字、应用名、坐标** 会进入 Harness 会话并发送给所选模型提供方。
- 开启图片共享：所观察截图会经 Harness `attachments.saveImage` 保存，并进入会话和模型请求。停止插件不会删除 Harness 已保存的会话或附件。
- 语音：仅在点击听写后采集；要求 Apple 的本机识别能力，不回退到云端识别；最长 60 秒；不保存音频。识别文字由用户确认发送。
- 停止时清除本地当前截图、覆盖层和麦克风状态；取消待执行操作。工具参数、OCR 和已发送文字仍受 Harness 自身日志策略管理。
- 屏幕以显示器为范围，首版没有窗口遮罩或敏感字段自动打码。只选择希望参与任务的显示器。

## 工具

| 名称 | 职责 |
|---|---|
| `sky_start` | 绑定当前会话并打开本地面板，不等于开始采集 |
| `sky_status` | 查看当前绑定的会话状态与权限 |
| `sky_observe` | 自动选择视觉或 OCR，返回画面、frameId 与耗时 |
| `sky_annotate` | 在当前画面标注位置和下一步说明 |
| `sky_action` | 按本地授权执行单个操作，默认附带新观察 |
| `sky_stop` | 中断当前绑定的桌面会话 |

协助模式还检查 Harness `approval.effectivePolicy()`，缺少审批服务或策略为 `never` 时拒绝输入。在该版本 Harness 中，`never` 的含义是拒绝审批，不是自动同意，不应改为此值来免确认。逐次确认或本次会话授权由原生面板负责。插件不会安装一个全局审批应答器，也不会自动批准 Harness 的其他工具。

## 0.1.2 性能选项

两个观察入口均支持 observationMode：auto（默认）、vision（只发图，跳过 OCR）、ocr（文字与坐标）、hybrid（图和 OCR）。旧参数 includeImage=true 对应 vision；false 对应 ocr；不再传这个旧参数即可使用自动选择。

sky_action 默认 observeAfter=true，在输入后等待 250 ms 再观察。可通过 settleMs 设置 0–2000 ms，或用 observeAfter=false 跳过后续观察。等待是有上限的固定间隔，不是页面加载完成检测。模型仍须检查返回画面；如果尚在加载或 frame 已过期，再观察。

如果返回 executed=true 和 observationError，说明输入已发送、后续截图或附件保存失败。不要重复执行原动作；先重新观察。用户主动中断时，仍须等用户的新指令。停止、过期、前台变化和旧结果丢弃机制保持生效。

工具结果中的 timings 使用毫秒：观察包含 captureMs / ocrMs / encodeMs / observeTotalMs，视觉模式 ocrMs=0；动作包含 approvalWaitMs / focusMs / sceneCheckMs / inputMs / settleMs / observeAfterMs / actionTotalMs。Host 另加 routingMs / nativeRoundTripMs / toolTotalMs，图片附件含 attachmentMs。动作新画面的细项在 observation.timings。总耗时字段包含各阶段，不能将所有字段相加。sky_status.lastTimings 仅记录最近成功请求的原生阶段。

插件耗时不包含模型生成、服务端排队或模型网络请求。自动模式会在插件内部读取授权和模型能力，不增加模型调用轮数。当前没有真实桌面任务的前后对比数据，不能将“跳过 OCR”和“减少一轮工具调用”换算成保证的提速倍数。

## 开发与验证

```sh
npm test
npm run check
npm run build
npm run preview
npm run pack:plugin
```

- 运行时 JS 无自带第三方依赖；原生部分依赖系统 AppKit、WebKit、ScreenCaptureKit、Vision、Speech 和 AVFoundation。
- 构建需要 macOS、Xcode Command Line Tools 和 Node.js；预编译包不需要用户重新编译。
- `npm run preview` 在 `http://127.0.0.1:4178` 提供真实面板的**交互预览**，不读取屏幕、不接入 Harness、不执行桌面操作。
- 35 项纯 Node 测试覆盖协议、取消后继续使用连接、会话隔离、参数校验、视觉路由与操作后返回观察。8 项 SDK 契约测试在安装了对应 SDK 时运行，否则标记为 skipped；本次使用本机安装包中的真实 SDK 跑过全部 43 项。
- `native/Skybridge.app/Contents/MacOS/Skybridge --self-test` 验证基础坐标、25 项原生控制状态检查和 14 项观察状态检查，包括确认后鼠标移动、连续动作免确认、取消关联、授权撤销和迟到确认；不请求录屏、语音或辅助功能权限，也不注入键鼠事件。

详细验证记录见 [docs/VALIDATION.md](docs/VALIDATION.md)，结构与扩展点见 [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)。

## 参考

- [OpenAI：Meet Skydive](https://openai.com/index/meet-skydive/) —— 功能参考，不代表使用了其私有接口。
- [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) —— 接口基线来自本机分发的 0.1.5-rc.1 包及其中的说明。
- [DSH Desktop](https://github.com/anywhere-labs/deepseek-harness-desktop) —— 本机实际安装的桌面宿主。
