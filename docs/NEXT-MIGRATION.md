# 0.3.1 迁移说明

0.3.1 在 0.3.0 原生 Next CUA 实现上增加条件驱动等待、invokeAndObserve 和逐步验证的 runWorkflow。成功流程默认返回精简证据，失败与取消不自动重放输入。安装命令为 `dsh plugin add dsh-plugin-skybridge`；详见 [Skydive 设计说明](SKYDIVE-DESIGN.md)。

# 0.3.0 原生 CUA 迁移

将 0.3.0-next.2 的原生 Next CUA 实现提升为正式版。0.3.0 起默认使用原生 Next CUA；运行接口与最低 SDK 要求保持一致。

最低 SDK：`0.3.0-rc.3`。所有 DSH peer 使用 `>=0.3.0-rc.3`，不写死版本、不设置上限；DSH 的兼容检查包含预发布版本。rc.3 与 rc.5 已验证，其他更高版本允许安装，仍需随其 API 变化进行验证。状态中的 sdk 字段读取实际加载的 CUA 包版本。

## 执行路径

用户任务 → Next PTC/cua_run_code → Next 公共 CUA 对象 → 原生 provider。Skybridge 不获取私有原生定义、不调用其 execute 绕过 policy、不启动自己的 helper，也不伪造 cua/* 事件。内置 dsh-cua-animations 收到真实操作事件，负责窗口提示和虚拟指针；原生 app-cast 负责实时预览。

Skybridge 仅注册 sky_start/sky_status/sky_stop。旧 sky_action/sky_observe/sky_annotate 不再可用。插件文件 URL 指导 PTC 导入本地 workflow，执行辅助功能读取、一次输入和结果验证，不产生自己的模型请求。

## 状态与停止

监听公共 cua/operation-submit 和 tools/result，按会话保存最近 16 次操作。finished 表示已结束，不能作为成功证据。工具成功、失败和含 CUA 的程序调用独立计数，均不等于任务成功率或模型请求次数。日志不复制输入文字或截图。

tools/execute wrapper 将用户停止信号与调用方信号融合，保持身份不变；停止等待原生调用结束后调用公共 cuaPrograms.releaseInputs。下一次输入被 guard 拒绝，直到明确恢复。输入释放失败显式返回，停止状态保持。一个会话的整轮桌面操作阻止其他会话插入操作；turn/end、stop 或 agent/disposed 释放该协调权。跨独立 DSH 进程不受此协调器约束。

## 功能调整

内嵌面板保留，删除自建授权、整屏选择和语音听写控件；授权和预览改用 Next 原生设置。OCR 文字路径改为 Next 辅助功能树优先。未接入独立 OCR，复杂视觉任务仍需支持图片的模型与原生截图。包不含 native/Skybridge.app 或任何旧 helper。

## 验证边界

自动化覆盖 rc.3 和 rc.5 公共 CUA 对象的窗口目标与 snapshot 绑定、一次点击/填入与读取、本地条件等待、仅最终截图、错误后不重放、停止取消、输入释放、会话隔离、远程 UI 身份及打包资源，并调用 DSH 的真实兼容检查函数验证最低版本与后续预发布版本。原生通道是模拟 dispatcher，不代表实际桌面已验证。

还需在 Next 中完成真实任务验收：窗口边框/指针、原生预览、应用首次授权、停止在途操作和恢复。没有宣称任务成功率或耗时提升数值。
