# Workflow Result Reading

所有通过 `pi_matt_dispatch` 调度的执行型 workflow 共用本读取规则。派发后等待原生异步完成通知，不轮询。

## 等待最终完成通知（勿在增量通知时提前介入）

- 只以 workflow 最终完成、失败或停止通知作为结算起点。`Emitted` 中的 `receipt` 仅用于速览，不是提交许可。
- 若中途收到 `Workflow child failed: ...` 或 `Workflow child completed: ...` 且包含 `Status: workflow still running`（例如 `implement` 超时后工作流正在自动运行 `implement-settlement` 或 `verify`），**即使通知末尾附带 `Parent action`，也只回复一句简短提示（如“等待工作流收尾”）并立即结束本回合**，不调用工具、不读文件、不新建超时待办、不下结论；等最终 `Background task completed: **workflow**` 通知到达后再读取结果。

## 读取完整结果

- **禁止把 `*_output.md`（普通原始输出文本）当作已校验的 `structuredOutput`**（它不经过 schema 校验，也不包含 `hostVerification`）。
- **禁止整文件 `read` `status.json`**（大项目下常超过 10k tokens 被截断，容易误判“缺少结构化报告”）。
- 使用派发返回的 `Result reader` 绝对路径（插件根目录的 `scripts/read-result.mjs`）和最终通知中同一运行目录的 `status.json`。读取器只读 `workflow.value`，失败时取最后一条 `pi-x-matt.stage-results`：

```bash
node "<Result reader>" "<status.json路径>"
node "<Result reader>" "<status.json路径>" standards
node "<Result reader>" "<status.json路径>" standards 2
node "<Result reader>" "<status.json路径>" standards all 2
```

默认一次返回完整结构化结果；`summaryOnly: true` 表示仅为索引，按 lane（如 `implement`、`standards`、`spec`）展开。可追加从 1 开始的问题序号。遇 `JSON fragment i/n` 时，按 `lane all 页码` 或 `lane 问题序号 页码` 读完剩余页并按顺序拼接正文，不以截断片段下结论。

1. `state === "complete"`：消费各 lane 的 `structuredOutput`（以及 `matt-tdd` 可选的 `hostVerification`）。
2. `state === "failed"`（例如执行异常、超时或某轴遇到 429/网络失败）：消费上述 `lanes` 摘要，保留已成功 lane 的结果并定位失败原因。

## 结果语义

- **`matt-tdd`**：`COMPLETE` 或 `BLOCKED` 是实现状态。宿主验证单列 `PASSED`、`FAILED`、`ERROR`（执行器异常）、`NOT_CONFIGURED`、`NOT_RUN`（实现未完成）、`MISSING`（结果缺失）。核对真实 `git diff`；声明了 `verifyCommands` 就必须核对 `hostVerification`，失败、缺失或未执行均不能当作通过。先区分命令环境与代码问题，再决定重验、`resumeRunId` 续跑或在父会话修复。
- **`matt-code-review`**：两轴均为**建议型（Advisory）**，`PASS`、`ISSUES`、`NO_EVIDENCE` 均正常返回结果而不抛错阻断。若某轴因网络/配额失败，可直接传 `lanes: ["standards"]`（或 `["spec"]`）单独重跑该轴。
- 若遇到异常卡住的运行记录，用户可运行 `/matt-reset` 立即清理活跃状态。
