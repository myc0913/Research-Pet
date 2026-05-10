# Research Pet Claude Code 自主开发文档包

本目录是一套面向 Claude Code / Codex / OpenCode 的工程控制文档。目标不是让 Agent “知道更多愿景”，而是让它在长时间 vibe coding 时：

- 先读项目地图，再规划，再编码；
- 明确当前 Phase 和退出条件；
- 遵守前后端、服务层、配置层边界；
- 每轮完成后更新代码地图和开发日志；
- 每个阶段结束后进行代码审视和架构审视；
- 避免把大量逻辑堆进单个文件；
- 避免配置散落、硬编码、隐式依赖和无证据 LLM 输出。

## 推荐放置位置

将本目录内容复制到仓库根目录：

```text
<repo-root>/
├── CLAUDE.md
├── PROJECT_BASELINE.md
├── PROJECT_MAP.md
├── ROADMAP.md
├── ARCHITECTURE.md
├── CONFIG_REGISTRY.md
├── QUALITY_GATES.md
├── CHANGELOG_AGENT.md
├── docs/
└── .claude/
```

其中 `PROJECT_BASELINE.md` 来自当前产品与工程基线；其余文件用于约束 Claude Code 的实际工程行为。

## 文档职责

| 文件 | 职责 | 更新频率 |
|---|---|---|
| `PROJECT_BASELINE.md` | 产品经理视角：产品定义、MVP、用户体验、后置功能 | 低频，仅产品方向变更时更新 |
| `CLAUDE.md` | Claude Code 入口规则：必须读什么、不能做什么、完成格式 | 中频，规则变化时更新 |
| `PROJECT_MAP.md` | 当前真实代码地图：模块职责、API、数据流、测试命令 | 高频，每轮开发后更新 |
| `ROADMAP.md` | 当前 Phase、任务队列、进入/退出 Gate | 每个阶段和任务推进时更新 |
| `ARCHITECTURE.md` | 架构边界、文件大小阈值、依赖方向、反大文件规则 | 中频，架构调整时更新 |
| `CONFIG_REGISTRY.md` | 统一配置合同：env、yaml、secure key、路径、端口、feature flags | 高频，任何配置新增/修改前更新 |
| `QUALITY_GATES.md` | 测试、验收、失败处理和阶段完成标准 | 中频，测试策略变化时更新 |
| `CHANGELOG_AGENT.md` | Agent 开发历史压缩：做了什么、未做什么、风险 | 高频，每轮开发后更新 |

## 使用建议

1. 第一次启动 Claude Code 前，先让它只阅读文档，不写代码。
2. 每个 Phase 开始时使用 `docs/prompts/AUTONOMOUS_LONG_RUN_PROMPT.md`。
3. 每个小任务完成后要求它更新 `PROJECT_MAP.md` 和 `CHANGELOG_AGENT.md`。
4. 每个 Phase 结束后使用 `docs/prompts/REVIEWER_PROMPT.md` 开一个新 Claude Code 会话做审查。
5. 不建议无人值守地允许删除文件、重写大范围代码、修改安全配置或提交代码。

## 最小工作流

```text
Plan only
→ Implement task 1
→ Run targeted tests
→ Update PROJECT_MAP.md and CHANGELOG_AGENT.md
→ Implement task 2
→ Run targeted tests
→ Phase review
→ Only then enter next phase
```
