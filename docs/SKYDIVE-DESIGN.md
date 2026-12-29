# Skydive 设计研究与 Skybridge 实现

## 已核实的公开架构

本次直接查阅 OpenAI 官方 [Meet Skydive](https://openai.com/index/meet-skydive/) 和 [GPT-6.1 Terra 系统卡的 Skydive 附录](https://deploymentsafety.openai.com/gpt-6-1-terra/skydive)。前者说明性能与数据流，后者 10.1、10.4.2 说明模型和同步监控结构。

Skydive 使用 GPT-6.1 Terra。它把传统“请求截图 → 模型推理 → 操作 → 再请求截图”改为持续传送整个桌面的视频，执行动作时模型也能接收新画面。语音直接作为音频 token 流进入模型。OpenAI 同时重建了推理栈和连接电脑的软件，减少传输和调度延迟。

这意味着观察、推理与执行不再每一步都串行等待；模型可以感知时间变化、接收用户的新指令。用户输入优先于代理输入，用户可以通过移动鼠标接管，并通过停止按钮/快捷键退出。特定动作仍需要用户复核。

同步安全检查在动作发生前介入：第一层快速 probe 筛查，标记的内容或动作送到第二层低延迟 reasoning system；不是把所有审批关掉，也不是每一步都找用户确认。官方附录没有公开可复制的模型激活 probe、推理调度或电脑连接层源码。

官方报告：同模型的“观察后点击”响应时间在 Default / Fastest 档分别提升 17× / 26×；OSWorld 2.1 的单任务时间约从 11 分钟降至 2 分钟，准确率相近。这些是 OpenAI 自己的比较，不是 DSH/Skybridge 的测试。动作反应延迟和整任务耗时是不同指标。应用加载和渲染仍是瓶颈。

本次核实的公开资料未给出帧率、编码方式、网络协议、每帧 token 数、内部毫秒延迟分解，也未支持“双模型 planner/reflex”实现说法。不能把这些推测写成 Skydive 的实现事实。

## 借鉴的范围

| 设计思路 | Skybridge 当前可以实施的部分 | 需要模型/宿主支持的部分 |
|---|---|---|
| 减少每步观察的往返 | PTC 内动作后读取、等待条件、继续已知步骤 | 推理中持续接收画面和音频 |
| 最新环境反馈驱动操作 | 每次新 AX 树重新解析目标，逐步检查后置条件 | 视频时序理解与实时推理调度 |
| 减少响应载荷 | 本地消费中间 AX 树，成功只返回步骤证据 | 服务端图像/音频编码与推理优化 |
| 用户可随时停止 | 保持 Next 的取消、输入释放及 Skybridge 停止 guard | 宿主的用户输入优先级与系统级接管 |
| 低延迟检查 | 简单、明确条件在程序内检查；必要时交回模型 | OpenAI 的模型 probe 与第二层监控 |

插件继续走 Next PTC / cua_run_code → 公共 CUA facade → 原生 provider。应用权限、系统输入权限、选区边框、指针与实时预览由 Next 控制。没有新增截图引擎或第二条键鼠通道。SDK peer 保持 >=0.3.0-rc.3。

## 本次代码改进

1. **条件驱动等待**：observeWindow 接受同步 expect(tree) 布尔谓词；fillAndVerify 每次读取都检查 verifyValue(tree,text)，延迟出现的精确字段值无需再交回模型判断。返回 matched / timeout / error；异常回调不会被误当作成功。
2. **有界读取**：同时限制 timeoutMs 和 maxReads；连续相同的 AX 树增加读取间隔，变化后恢复短间隔。默认 pollMs=150、maxPollMs=600、maxReads=20、timeoutMs=1500，上限 5000ms。不是固定等待后盲目点击，也不重发输入。
3. **原生语义动作**：invokeAndObserve 使用 Next invoke 执行观察到的默认辅助功能动作；不支持或失败时不会自动换用鼠标。
4. **短流程本地执行**：runWorkflow 最多 8 步，默认总预算 15 秒、上限 30 秒。初始读取、目标解析、可选前置条件、单次动作、后置条件等待全部在一个程序内完成。后置读取直接供下一步使用，不再重复读取初始树。
5. **精简反馈**：成功流程默认只返回步骤结果和指标；includeTree:true 才返回完整最终树。失败时返回最近有效树（如果存在）及恢复建议。已经输入但后续观察失败时丢弃旧树，避免把旧 ID 用于恢复。includeImage:true 最多取一张最终截图，取消后不取图。
6. **证据和耗时分离**：动作派发证据与条件匹配分开；指标包括 actionCalls、accessibilityReads、unchangedReads、actionMs、readMs、waitMs。它们不等于模型请求数、任务成功率。

本地判断是针对已知 UI 格式的同步纯函数，不是通用规划器。目标解析必须基于刚读到的 ID，返回所有候选；零候选/多候选停止，不能选择第一个。AX 树可能被截断，未看到的内容是未知。无法判断条件或视觉内容不明时应交回模型，必要时读取截图。

总预算不能强行取消不可中断的原生 API 调用；每次调用返回后重新检查时间和 AbortSignal。Next 的停止 guard 负责在原生工具链中阻止后续执行。失败、取消、未派发、条件超时或歧义均不自动重放输入。

## 程序示例

下面是格式示例：只有实际 AX 树使用该格式时才可使用这个解析器。两个普通字段在同一个程序中填写并验证；提交动作必须遵守 Next skill 的复核和授权边界，应在要求单独复核时另起程序。

~~~js
var sky = await import('dsh-plugin-skybridge/workflow');
// window 来自 Next 原生 cua；先按 installed computer-use skill 初始化。
function ids(tree, label) {
  return tree.split('\n').flatMap(line => {
    const m = /^\[([^\]]+)\] label=([^;]+); value=(.*)$/.exec(line);
    return m && m[2] === label ? [m[1]] : [];
  });
}
function valueMatches(tree, label, text) {
  const lines = tree.split('\n').filter(line => line.includes('label=' + label + ';'));
  return lines.length === 1 && lines[0].endsWith('; value=' + text);
}
var result = await sky.runWorkflow(window, [
  { kind:'fill', text:'项目 A', resolveTarget:tree=>ids(tree,'标题'),
    expect:tree=>valueMatches(tree,'标题','项目 A') },
  { kind:'fill', text:'草稿', resolveTarget:tree=>ids(tree,'备注'),
    expect:tree=>valueMatches(tree,'备注','草稿') },
], { budgetMs:15000, includeTree:false });
inspect(result);
~~~

completed 仅表示每个动作已派发且调用者提供的后置条件全部匹配，不能证明保存、发送或整任务完成。持久结果必须独立验证。UI 文字和回调输出不能给代理增加用户授权。

## 验证与限制

新增回归通过真实 SDK 的公共 CUA 对象 API执行；原生 dispatcher 模拟。覆盖字段延迟、变化的 ID/snapshot、歧义、部分输入失败、后置读取失败、取消、未派发、读取次数和全程预算。宿主真实工具 pipeline 的停止/取消回归保持通过。

最终验证：rc.3 和 rc.5 各 57 项通过，零失败、零跳过；8 个 JavaScript 模块语法检查通过。

scripts/benchmark-workflow.mjs 提供可重复的合成对照：3 个已知字段、变化的 ID 与大量静态 AX 内容。对比“逐步调用 fillAndVerify 并返回每个完整状态”与“一次 runWorkflow 消费中间状态并返回证据”。记录真实 facade 的原生调用数与 JSON 字节数；不测模型网络或真实桌面速度。

该合成场景两者均为 3 次输入、4 次 AX 读取；返回 JSON（排除机器相关计时）从 17,862 字节降至 522 字节，减少 97.1%。示例预先指定了 3 个程序和 1 个程序的分组，不能把这个分组直接当作实测模型请求减少。若原先已在单个 PTC 程序内消费中间树，则没有这部分程序分组收益；此时收益主要来自自动条件等待和失败控制。

真实端到端性能仍需按 [TASK-BENCHMARK.md](TASK-BENCHMARK.md) 在相同模型、任务、起始状态下对照。关注任务结果、实际模型请求数、总耗时、重复输入和用户干预，不用本地单元测试的通过率代替任务成功率。
