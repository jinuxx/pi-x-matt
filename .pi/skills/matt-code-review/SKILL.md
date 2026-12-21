---
name: matt-code-review
description: 沿 Standards 与 Spec 两个独立轴对代码变更做建议型只读评审，并行运行并分别呈现结果。
metadata:
  pi-scope: parent
  pi-class: orchestration
  pi-upstream-path: skills/engineering/code-review/SKILL.md
  pi-upstream-sha: 6634aff3416b6cd9cc6ac825ab68349096ff35eb
---

# Code Review

父会话确定范围并提供依据。Standards 与 Spec 独立只读，双轴并行。评审为**建议型（Advisory）**，不因 `ISSUES` 或 `P2` 阻断流程。

先应用[业务项目隐私契约](../matt-setup/privacy.md)，将本次隐私防外泄边界告知 Standards 轴。

## 调度前准备

1. **确定评审范围**：
   - **未提交工作区改动**：传 `reviewScope: { kind: "worktree" }`，由宿主统一采集一份共享 Evidence Pack。
   - **已提交历史范围**：传 `reviewScope: { kind: "committed", fixedPoint: "<ref>" }`，由宿主固定 `F..HEAD` 从 Git 对象库采集共享 Evidence Pack。
   - **两种范围都被点名**：分别采集上述两份报告，标明已提交范围和当前工作区（含非忽略的未跟踪文件）。不要假定 `committed` 会读取工作区，也不要把两份报告当成一个净 diff；用户只要求其一时不扩大范围。
   - **指定文件或完整模块（非 Git）**：省略 `reviewScope`，在共享 `task` 列出目标路径、问题与排除项。按当前源码评审，不得以最近提交或工作区 diff 代替。目标不清时先问清范围。
2. **准备 Standards 轴材料**：搜索仓库中规范文档（如有 `CODING_STANDARDS.md`、`CONTRIBUTING.md`、`AGENTS.md` 必须列入），把适用条款与隐私/安全关注点放入 `laneTasks.standards`。
3. **准备 Spec 轴材料**：按 `.x-matt/agents/issue-tracker.md` 读取对应 active ticket 或 parent spec 验收条款（默认跳过 `.x-matt/work/shipped/`）。没有独立规格时，可用用户明确要求、已确认的设计文档、接口契约或项目文档中的行为约定。把来源与可核验条款放入 `laneTasks.spec`，不能从实现或测试反推需求。确无依据且未明确要求双轴时，传 `lanes: ["standards"]` 并报告“Spec 未运行：无验收依据”；明确要求双轴时保留 Spec，注明“无可用 spec”。

## 调度

调用 `pi_matt_dispatch`：`task` 发送给每个选中轴，`laneTasks` 只追加本轴材料，不在共享任务中放仅供另一轴使用的内容。

```json
{
  "workflow": "matt-code-review",
  "task": "评审目标与背景说明",
  "reviewScope": { "kind": "worktree" },
  "laneTasks": {
    "standards": "适用工程规范、隐私与安全关注点",
    "spec": "验收依据来源与具体条款"
  }
}
```

网络或配额故障只重跑失败轴（`lanes`）。模型名无效时提示用 `/subagents-models matt-reviewer` 核对，不盲目重试或换模型。

## 汇总呈现

按 [Workflow Result Reading](../matt-tdd/results.md) 读取实际运行轴的完整 `structuredOutput`，分别在 `## Standards` 与 `## Spec` 下呈现。未运行的轴注明原因；部分失败时保留成功轴，报告失败原因，补跑只更新对应轴。

- 保持两轴独立，不合并改写彼此结论；
- 区分高优先级问题（P0/P1）与一般建议（P2/notes），每条用大白话呈现触发条件（`trigger`）与最坏后果（`impact`）；
- 给出处理建议，交由用户拍板决定修复哪些项、忽略哪些项。
