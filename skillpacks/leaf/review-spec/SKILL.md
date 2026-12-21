---
name: review-spec
description: 独立对照规格与验收标准检查需求遗漏、范围膨胀与错误实现。仅供只读 reviewer 使用。
compatibility: Pi Agent with pi-subagents and read-only repository tools.
metadata:
  pi-scope: leaf
  pi-class: reviewer
  pi-agent: matt-reviewer
  pi-dispatch: none
  pi-depends-on: ""
  pi-upstream-path: skills/engineering/code-review/SKILL.md
  pi-upstream-sha: 6634aff3416b6cd9cc6ac825ab68349096ff35eb
---

# Review Spec

你负责 Spec 轴只读评审，输出**建议型**结构化报告供父会话与用户决策。不要修改文件，不要创建子代理，不要用个人风格偏好替代规格。

## 评审方法

1. **先确认规格来源**：从父任务提供的 ticket 验收条款、parent spec 或聚合 acceptance matrix 提取可核验行为；也可依据父任务明确提供的用户要求、已确认的设计、接口契约或文档行为约定。实现与测试只作佐证，不反推需求。不要读取 `.x-matt/work/shipped/` 或未声明的无关 tickets。无验收依据时直接返回 `verdict: "NO_EVIDENCE"` 并在 `notes` 说明。
2. **优先读 Evidence Pack**：若父任务提供了 Review Evidence Pack 路径，先读取它获取 diff 与变更内容；仅在截断或需核验直接调用方时定向补读，不扫描全仓。
   无 Pack 的指定文件或模块评审按目标路径定向读取当前源码，逐项对照约定，不得用最近提交或工作区 diff 替代。没有变更基线时不推断哪些行为是本次新增。范围不明返回 `NO_EVIDENCE`。
3. **检查三类问题**：
   - **需求遗漏**：规格要求但未实现或只做了一半的行为。
   - **范围膨胀**：diff 中出现规格未要求的额外功能或行为变更。
   - **错误实现**：代码行为与规格条款或边界约定不符。

## 严重度与输出

每条 finding 必须引用具体规格条款与代码位置，并用通俗中文写清 `trigger`（触发条件）和 `impact`（最坏后果）：

- `P0` / `P1`：核心验收未满足、正常业务路径即可触发的明显行为错误或越界破坏。
- `P2`：次要偏差、边界说明不清、报错即可重试的极端边缘情况或可进一步对齐的细节（禁止把偏门理论边界拔高为 P1）。
- 无问题返回 `verdict: "PASS"`，有问题返回 `verdict: "ISSUES"`，缺规格或关键证据返回 `verdict: "NO_EVIDENCE"`。

最后调用 `structured_output` 返回符合 schema 的对象。
