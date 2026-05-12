# Research Pet v3.1 最终产品与工程基线文档

> 用途：正式 vibe coding 前的最终项目设定、产品边界、工程约束与验收基线。  
> 适用对象：产品设计、全栈开发、LLM 链路开发、桌面端打包、后续 Codex / OpenCode / Claude Code 任务拆解。  
> 状态：建议作为新环境重启后的 `PROJECT_BASELINE.md` / `PROJECT_MAP.md` 初始内容。  
> 核心原则：先做出一个真实可用的产品，再逐步增强 Agent、Skill、MCP 与知识图谱。

---

## 0. 本文件的定位

这不是愿景文档，也不是功能清单，而是 **正式开发前的项目基线合同**。

后续所有 vibe coding、代码生成、功能扩展、重构、测试与验收，都应以本文为最高优先级参考。  
如果后续实际开发发现本文设定不合理，应先在 `PROJECT_MAP.md` 或本文件中补充变更记录，再修改代码，避免在代码层面隐式漂移。

### 0.1 本轮审查后的关键修正

相比原 v3.0 设定，本文件做了以下收敛：

1. **MVP 范围进一步压缩**：MVP 聚焦单篇论文导入、阅读、可信报告、单篇追问与基础归档，不把 MCP、知识图谱、写作辅助、复杂 Agent Scheduler 放入首个 MVP。
2. **Phase 0 提前验证打包链路**：零门槛部署不能等到最后才做，应在脚手架阶段就验证 Tauri + Python sidecar + 用户数据目录 + health check。
3. **Evidence Layer 从理念变成数据契约**：补充 Claim、EvidenceRef、可信度标签、用户可见与开发者可见字段。
4. **UI 层级重新明确**：默认是“咕咕讲给你听”的故事流，结构化 Report 次级展示，Trace / Diagnostics 默认隐藏。
5. **复杂 Agent 暂时降级**：前期使用可观测 pipeline，不使用复杂 workflow engine，不让 LLM 做高风险自主编排。
6. **开发流程加入反偏航机制**：每个阶段都必须有验收 gate、测试命令、非目标清单和回滚边界。

---

## 1. 项目一句话定义

**Research Pet / 咕咕科研助手** 是一只陪研究生做科研的桌面小企鹅。  
它以桌面宠物为情感入口，以本地论文管理为基础，以 LLM 深度阅读与可信证据追踪为核心价值，帮助用户导入论文、读懂论文、沉淀知识、形成自己的研究方向记忆。

### 1.1 核心差异

Research Pet 不是：

- Zotero 的换皮版本
- 普通 PDF 阅读器
- 简单的“上传 PDF 后总结”
- 面向开发者的 RAG / Agent demo
- 一个堆满 Trace 和 JSON 的实验平台

Research Pet 是：

> 一只会读论文、懂你研究方向、能陪你长期积累知识的小企鹅。

### 1.2 最小产品承诺

用户第一次安装后，应能在无需命令行、无需 Docker、无需 Python 环境的情况下完成：

```text
打开应用
→ 看到咕咕新手引导
→ 配置 AI Provider
→ 拖入一篇 PDF
→ 咕咕开始阅读
→ 看到自然语言讲解
→ 展开结构化阅读报告
→ 关键结论可追溯到原文证据
→ 可围绕当前论文继续追问
→ 可将论文归档到项目
```

---

## 2. 目标用户与使用场景

### 2.1 核心用户

| 维度 | 描述 |
|---|---|
| 主要用户 | 硕士生、博士生、科研实习生、有持续文献阅读需求的本科高年级学生 |
| 学科范围 | 不限制学科，但初期优先支持英文论文、综述论文、机器学习 / 工程类论文 |
| 技术水平 | 必须包含非工科用户，不能假设用户会命令行、Docker、Python、配置文件 |
| 使用频率 | 每周多次导入、阅读、追问、归档论文 |
| 核心痛点 | 论文难读、读完容易忘、文献管理工具冷冰冰、LLM 总结不可信、研究方向沉淀困难 |

### 2.2 一级场景

1. **单篇论文快速理解**  
   用户拖入 PDF，希望咕咕快速讲清楚这篇论文做了什么、为什么重要、有什么局限。

2. **单篇论文精读辅助**  
   用户希望查看结构化报告，包括研究问题、方法、实验、结论、局限、开放问题，并可跳转到原文证据。

3. **围绕论文追问**  
   用户问“这篇论文的方法和 Transformer 有什么关系？”、“它的实验是否充分？”、“这张表说明了什么？”  
   回答必须基于当前 PDF 证据，不能凭空发挥。

4. **本地论文库管理**  
   用户希望保管 PDF、补全标题作者 DOI、导出 BibTeX，并归档到项目。

5. **研究方向沉淀**  
   用户长期阅读后，希望咕咕知道“我最近关注多模态融合 / 强化学习控制 / RAG 评估”，并提供轻量提醒和回顾。

### 2.3 暂不优先支持的用户

| 用户类型 | 原因 |
|---|---|
| 大型实验室多人协作知识库 | 初期复杂度过高 |
| 企业级文档合规审计 | 超出个人桌面产品范围 |
| 全自动论文综述生成 | 防幻觉和质量风险高，应后置 |
| 无 PDF、纯网页信息流阅读 | 先把 PDF 论文阅读做稳 |

---

## 3. 产品原则

### 3.1 宠物是情感入口，不是状态图标

咕咕不是一个 logo，也不是进度条旁边的装饰。  
它承担三个职责：

1. **降低使用门槛**：用自然语言解释复杂功能。
2. **提供陪伴感**：让文献管理从工具变成长期陪伴。
3. **承载记忆表达**：后期通过“我记得你之前读过……”体现知识积累。

### 3.2 阅读是核心价值，不是附属功能

项目的主路径不是“管理 PDF”，而是“让用户真的读懂论文”。  
任何功能优先级都要围绕这个判断：

```text
是否帮助用户更快理解论文？
是否让输出更可信？
是否降低第一次使用门槛？
是否有助于长期知识沉淀？
```

如果答案都是否，暂不进入 MVP。

### 3.3 工程负责验证，LLM 负责理解

LLM 可以做：

- 总结
- 归纳
- 分类
- 对比
- 解释
- 生成候选 claim
- 生成候选阅读报告

工程必须负责：

- 证据绑定
- 来源隔离
- Schema 校验
- 输出分级
- 错误降级
- 用户可追溯
- 高风险动作阻断

### 3.4 用户体验优先于工程炫技

开发者需要 Trace、Diagnostics、Provider Logs。  
普通用户需要的是：

```text
咕咕读懂了什么
哪些内容值得看
这条结论来自论文哪里
我下一步该怎么做
```

因此，开发者信息默认隐藏，只在高级模式、调试模式或失败排查时展示。

---

## 4. MVP 定义

### 4.1 MVP 必须包含

MVP 的目标是证明 Research Pet 的核心价值闭环：

> 安装后，非技术用户可以把一篇论文交给咕咕，并获得可信、可追溯、可继续追问的阅读结果。

MVP 必须包含以下能力：

| 模块 | MVP 要求 |
|---|---|
| 桌面壳 | Tauri 启动、系统托盘、窗口管理、能启动 Python sidecar |
| 新手引导 | 第一次启动引导用户配置 AI Provider 并导入 sample PDF |
| Provider 配置 | 支持至少 LongCat / OpenAI-compatible / 自定义 base_url；连接测试；错误友好提示 |
| PDF 导入 | 拖拽 / 文件选择导入 PDF；复制到用户数据目录；生成 Document / Version |
| PDF 解析 | 使用 PyMuPDF 提取文本、页码、基础块信息；失败时提供友好降级 |
| 基础元数据 | 尝试从 PDF / Crossref / Semantic Scholar 补全 title、authors、year、DOI；失败不阻断阅读 |
| Chunking | 生成带页码的 chunks；保存 chunk text、page range、token estimate |
| 快速摘要 | 生成一句话简介、研究问题、方法概述、主要贡献、局限 |
| 深度阅读报告 | 生成结构化 Research Reading Report |
| Evidence Layer | 关键 claim 必须绑定 EvidenceRef；用户可看到可信度标签和来源位置 |
| 单篇追问 | 只基于当前论文 chunks 回答，回答带引用；不知道就说不知道 |
| 基础项目归档 | 用户可创建 Project，并把论文加入 Project |
| 本地搜索 | 支持按标题、作者、关键词搜索本地论文 |
| 错误处理 | 所有失败都有咕咕风格解释和下一步按钮 |
| 隐私与数据 | PDF、chunks、reports 默认保存在本地用户数据目录 |

### 4.2 MVP 不包含

以下功能不得进入首个 MVP，除非前面所有 gate 已稳定通过：

| 功能 | 后置原因 |
|---|---|
| MCP 插件市场 | 插件系统复杂，容易打断主线 |
| 全局多论文 RAG 对话 | 需要更成熟的引用追踪与检索质量 |
| 知识图谱 | 可视化有吸引力，但不是第一核心价值 |
| Related Work 自动生成 | 写作风险高，需严格证据与引用控制 |
| Skill 自动闭环 | 需要先稳定 reading note/report 质量 |
| Agent Scheduler | 主动提醒可后置，不影响首次价值证明 |
| 多用户同步 | 个人桌面产品优先本地单机 |
| 自研复杂 workflow engine | 前期 pipeline 足够 |
| 自研 PDF element parser | PyMuPDF 最小能力优先，复杂视觉理解后置 |
| 强制本地模型 | 会破坏零门槛安装承诺 |

### 4.3 MVP 成功标准

MVP 成功不是“功能都做完”，而是满足以下验收：

```text
1. 新用户可以在 5 分钟内完成首次论文阅读。
2. 用户不需要命令行、Docker、Python 或手动配置文件。
3. 至少 80% 普通英文论文可以完成解析和快速摘要。
4. 阅读报告中所有 direct_fact 类型 claim 都有 EvidenceRef。
5. 单篇追问不会引用不存在的论文或不存在的页码。
6. Provider 失败、PDF 解析失败、网络失败都有友好提示。
7. 开发者可在隐藏面板看到失败原因与 trace。
8. 应用可打包成可安装桌面应用，并在干净机器上启动。
```

---

## 5. 产品体验设计

### 5.1 咕咕的角色设定

| 项目 | 设定 |
|---|---|
| 名字 | 咕咕 / 咕咕嘎嘎 |
| 物种 | 小企鹅 |
| 性格 | 好奇、勤奋、稍微话多、关心用户 |
| 产品职责 | 陪伴、解释、提醒、反馈、引导 |
| 语言风格 | 轻松但不幼稚，亲切但不影响学术严谨 |
| 禁止风格 | 过度卖萌、替用户做未经确认的学术判断、夸大能力 |

### 5.2 宠物状态

| 状态 | 视觉表现 | 触发条件 |
|---|---|---|
| idle | 东张西望、整理羽毛 | 无任务 |
| importing | 抱着 PDF / 翻书 | PDF 导入 |
| parsing | 戴眼镜检查页面 | 解析中 |
| reading | 专注做笔记 | LLM 阅读 |
| thinking | 摸下巴 / 看黑板 | 用户追问 |
| done | 合上书点头 / 跳一下 | 任务成功 |
| warning | 歪头 / 皱眉 | 内容质量差、证据不足 |
| error | 困惑、举小牌子 | 任务失败 |
| resting | 趴桌子 / 打哈欠 | 用户连续工作较久 |

### 5.3 用户信息层级

默认页面只显示用户需要的内容：

```text
第一层：咕咕讲解
  - 这篇论文是什么
  - 为什么值得读
  - 你应该重点看哪里
  - 咕咕建议归档到哪里

第二层：结构化报告
  - 基本信息
  - 研究问题
  - 核心贡献
  - 方法概述
  - 实验与结果
  - 局限与开放问题
  - 关键术语
  - 推荐阅读顺序

第三层：证据与引用
  - Claim 对应页码
  - Chunk excerpt
  - 表格 / 图 / 段落来源
  - 可信度标签

第四层：开发者诊断
  - Provider diagnostics
  - Prompt / response excerpt
  - fallback reason
  - chunk selection trace
  - token usage
```

第四层默认隐藏。

### 5.4 结果页最小结构

```text
PaperReadingResultPage
├── PaperHeader
│   ├── title
│   ├── authors
│   ├── year / venue / DOI
│   └── actions: open PDF / export citation / archive
├── PetNarrationCard
│   ├── 咕咕自然语言讲解
│   ├── 值得关注点
│   └── 建议下一步
├── QuickInsightCards
│   ├── 核心贡献
│   ├── 方法概述
│   ├── 实验结论
│   └── 局限风险
├── FullReportAccordion
├── EvidencePanel
├── AskThisPaperChat
└── DeveloperTracePanel(hidden by default)
```

### 5.5 错误提示原则

错误提示必须包含：

1. 咕咕风格说明
2. 真实原因的简化表达
3. 下一步按钮
4. 高级详情入口

示例：

```text
🐧 哎呀，这篇 PDF 好像不太好读，我只提取到很少的文字。

可能原因：
- 它是扫描版 PDF
- 文字被图片化了
- 文件可能被加密或损坏

你可以：
[尝试 OCR] [只保存文件] [换一篇 PDF] [查看技术详情]
```

---

## 6. 核心功能模块

### 6.1 Document Library

职责：

- 导入 PDF
- 保存原始文件
- 解析文本
- 管理版本
- 查看元数据
- 搜索论文
- 删除 / 归档 / 重新解析

MVP 最小功能：

```text
import_pdf(file)
list_documents()
get_document(document_id)
open_pdf(document_id)
delete_document(document_id)
update_metadata(document_id)
search_documents(query)
```

### 6.2 Metadata Resolver

职责：

- 从 PDF 中读取标题、作者、DOI
- 通过 DOI 查询 Crossref / Semantic Scholar
- 允许用户手动编辑
- 支持 BibTeX 导出

原则：

```text
外部 API 返回什么，就只展示什么。
API 未返回，不允许 LLM 编造 DOI、作者、venue、引用数量。
```

MVP 可降级：

```text
如果没有 DOI：
  - 尝试 title search
  - 若多个候选，交给用户选择
  - 不自动强行匹配
```

### 6.3 Reading Pipeline

MVP pipeline：

```text
PDF
→ PyMuPDF parse
→ chunks with page refs
→ metadata extraction
→ context pack
→ quick summary
→ claim candidates
→ evidence binding
→ reading report
→ pet narration
→ user-facing result
```

不使用复杂 Agent 编排。  
可以使用明确的 pipeline steps 和状态机。

### 6.4 Ask This Paper

范围：

- 仅围绕当前论文
- 检索当前 document/version chunks
- 回答必须带 evidence refs
- 不确定时明确说明

禁止：

```text
禁止自动扩展到全网搜索
禁止编造不存在的相关论文
禁止在无证据时给出确定性结论
```

### 6.5 Project Library

MVP：

- 创建项目
- 将论文加入项目
- 从项目移除论文
- 查看项目内论文列表
- 基于标题/摘要生成轻量归档建议

后置：

- 项目级综述
- 多文档问答
- 项目知识图谱
- 自动研究洞察

### 6.6 Pet Persona System

MVP (Phase 5):

- PetPersona 配置（id, displayName, species/style, visualThemeId, motionSetId, copywritingPackId, tone, enabled task states）
- PetCopywritingPack（app名称、操作名称、状态消息、错误解释语气、证据/信任说明语气）
- PetSkin / visual theme（静态或最小动画资产、状态到资产映射、无版权依赖）
- 状态动画（idle/importing/parsing/reading/thinking/recommending/done/warning/error/resting）
- 点击互动
- 新手引导
- 阅读任务状态反馈
- 成功/失败反馈
- 至少两个 persona：默认 cute gugu 企鹅 + 至少一个专业/极简风格

Persona 改变不得影响：科学声明、证据规则、provider 行为、检索或阅读逻辑。Persona 仅影响：展示、任务叙述、标签和视觉状态表达。

后置（Phase 6+）：

- 长期记忆泡泡
- 个性化称呼
- 周报提醒
- 用户自定义 persona 导入
- 高级动画系统（Live2D/Rive/Lottie——仅在 persona 契约稳定后）
- 学士帽/实验袍/金企鹅等里程碑外观（最小化、非游戏化）

---

## 7. Evidence Layer 数据契约

Evidence Layer 是 Research Pet 的工程底线。

### 7.1 Claim 类型

```python
class ClaimType(str, Enum):
    DIRECT_FACT = "direct_fact"              # 原文直接事实
    GROUNDED_SUMMARY = "grounded_summary"    # 多证据综合总结
    MODEL_INFERENCE = "model_inference"      # LLM 推断，需要提示用户确认
    EXTERNAL_RESULT = "external_result"      # 外部 API 结果
    USER_NOTE = "user_note"                  # 用户自己添加
```

### 7.2 可信度标签

```python
class ConfidenceLabel(str, Enum):
    VERIFIED = "verified"          # 可追溯到本地 PDF evidence
    AI_GENERATED = "ai_generated"  # LLM 综合，证据不足以完全验证
    EXTERNAL = "external"          # 外部 API 返回，未被本地 PDF 验证
    UNCERTAIN = "uncertain"        # 系统主动标记不确定
    INVALID = "invalid"            # 不允许默认展示
```

### 7.3 Claim Schema

```python
class Claim(BaseModel):
    claim_id: str
    document_id: str
    version_id: str
    text: str
    claim_type: ClaimType
    confidence_label: ConfidenceLabel
    evidence_refs: list[EvidenceRef]
    generated_by: str
    created_at: datetime
    validation_status: Literal["valid", "weak", "invalid"]
    user_visible: bool
```

### 7.4 EvidenceRef Schema

```python
class EvidenceRef(BaseModel):
    evidence_id: str
    document_id: str
    version_id: str
    chunk_id: str | None = None
    page: int | None = None
    page_start: int | None = None
    page_end: int | None = None
    element_type: Literal["text", "table", "figure", "caption", "metadata", "external_api"]
    excerpt: str
    bbox: list[float] | None = None
    source_api: str | None = None
    source_url: str | None = None
    doi: str | None = None
```

### 7.5 展示规则

| Claim 类型 | Evidence 要求 | 默认展示 |
|---|---|---|
| direct_fact | 至少 1 个本地 EvidenceRef | 是 |
| grounded_summary | 至少 2 个 EvidenceRef，或 1 个强证据 | 是 |
| model_inference | 可无直接证据，但必须标注 AI Generated | 谨慎展示 |
| external_result | 必须带 API 来源 / DOI / URL | 展示但标注外部 |
| invalid | 不展示 | 否 |

### 7.6 重要原则

1. **无证据的强事实，不展示。**
2. **外部 API 结果不能伪装成本地 PDF 证据。**
3. **LLM 生成内容必须能降级为“AI 综合理解”。**
4. **用户应能点击 claim 看到来源页码或 excerpt。**
5. **开发者应能看到 claim 为什么被标记为 weak / invalid。**

---

## 8. LLM 与 Prompt Contract

### 8.1 Provider 策略

使用 LiteLLM 作为 provider 抽象层。  
初期支持：

```text
LongCat
OpenAI
DeepSeek
OpenAI-compatible custom base_url
```

### 8.2 LLM 调用原则

1. 所有结构化输出必须使用 Pydantic schema 校验。
2. Provider 调用失败必须有 fallback 与 diagnostics。
3. 不允许把未校验 JSON 直接进入用户可见层。
4. 不允许 LLM 自行声明外部检索结果。
5. Prompt 中必须明确 evidence 引用格式。

### 8.3 Reading Report 输出结构

```python
class ResearchReadingReport(BaseModel):
    report_id: str
    document_id: str
    version_id: str
    title: str
    paper_type: str
    pet_summary: str
    one_sentence_contribution: str
    research_problem: str
    method_overview: str
    key_contributions: list[ReportClaim]
    experiments_and_results: list[ReportClaim]
    limitations: list[ReportClaim]
    open_questions: list[ReportClaim]
    important_terms: list[TermExplanation]
    recommended_reading_order: list[str]
    evidence_summary: EvidenceCoverageSummary
    confidence_overview: str
```

### 8.4 Prompt Contract 要点

每个阅读 prompt 必须要求：

```text
- 不要编造作者、年份、venue、DOI。
- 不要声称论文中存在未出现在上下文的实验或数据。
- 每个事实性结论必须引用 evidence id。
- 如果证据不足，写“证据不足”，不要补全。
- 区分论文原文事实、模型综合理解、用户可能需要确认的推断。
- 输出严格 JSON，不要 Markdown 包裹。
```

### 8.5 LLM 失败降级

| 失败类型 | 用户表现 | 开发者诊断 |
|---|---|---|
| Provider key invalid | 咕咕提示 AI 大脑连接失败 | provider_auth_failed |
| Timeout | 咕咕提示读得太久，建议重试 | provider_timeout |
| JSON parse failed | 用户看到简化失败提示 | json_parse_failed + raw excerpt |
| Schema validation failed | 用户看到“报告生成不完整” | validation_error |
| Evidence insufficient | 报告显示证据不足 | evidence_coverage_low |
| Token exceeded | 咕咕提示论文太长，建议分段阅读 | context_too_long |

---

## 9. 技术架构基线

### 9.1 总体架构

```text
Tauri Shell
├── React Frontend
│   ├── Pet UI
│   ├── Document Library
│   ├── Reading Result Page
│   ├── Ask This Paper
│   └── Settings
│
├── Tauri Commands
│   ├── start_backend
│   ├── stop_backend
│   ├── get_secure_key
│   ├── set_secure_key
│   └── open_file_dialog
│
└── Python Sidecar Backend
    ├── FastAPI
    ├── Document Service
    ├── Metadata Service
    ├── Reading Service
    ├── Evidence Service
    ├── Project Service
    ├── Provider Service
    ├── SQLite
    ├── ChromaDB
    └── Local File Store
```

### 9.2 技术选型

| 层级 | 选型 | 说明 |
|---|---|---|
| 桌面壳 | Tauri 2 | 轻量、原生、适合桌面宠物 |
| 前端 | React + TypeScript + Vite | 成熟、开发效率高 |
| UI | shadcn/ui + Tailwind | 快速构建现代 UI |
| 状态管理 | Zustand | 简洁，适合桌面 app |
| 动画 | Lottie / Rive | 适合宠物动画 |
| 后端 | FastAPI + Pydantic v2 | API 清晰，schema 友好 |
| 打包 | PyInstaller sidecar | 用户无需 Python 环境 |
| PDF 解析 | PyMuPDF | 轻量、部署友好 |
| LLM | LiteLLM | 多 provider 抽象 |
| DB | SQLite + FTS5 | 本地零配置 |
| Vector | ChromaDB embedded | 本地语义检索 |
| Embedding | fastembed 默认，Ollama 可选 | 避免强制本地模型 |
| 引用 | citeproc-py | BibTeX / APA / MLA |
| 外部元数据 | Crossref / Semantic Scholar | 引用补全 |
| 后续插件 | MCP SDK | Phase 4+ 后再接入 |

### 9.3 用户数据目录

默认：

```text
~/ResearchPet/
├── raw/
│   └── documents/
├── parsed/
├── chunks/
├── reports/
├── citations/
├── projects/
├── chroma/
├── sqlite/
│   └── research_pet.sqlite3
├── logs/
├── cache/
├── exports/
└── config/
```

原则：

1. 用户数据不放应用安装目录。
2. PDF 原件默认保存在 raw/documents。
3. 所有生成结果可重建，但用户编辑内容不可丢失。
4. 日志不记录完整 API Key。
5. 删除操作必须有确认与可理解说明。

### 9.4 Backend API 最小集合

```text
GET  /api/health/live
GET  /api/health/ready
GET  /api/config/status

POST /api/providers/test
GET  /api/providers

POST /api/documents/import
GET  /api/documents
GET  /api/documents/{document_id}
PATCH /api/documents/{document_id}/metadata
DELETE /api/documents/{document_id}

POST /api/documents/{document_id}/parse
POST /api/documents/{document_id}/summarize
POST /api/documents/{document_id}/read
GET  /api/documents/{document_id}/report
POST /api/documents/{document_id}/ask

GET  /api/evidence/{claim_id}
GET  /api/documents/{document_id}/evidence

POST /api/projects
GET  /api/projects
POST /api/projects/{project_id}/documents
DELETE /api/projects/{project_id}/documents/{document_id}

GET  /api/debug/runs/{run_id}
```

### 9.5 前端页面

```text
OnboardingPage
HomePetPage
DocumentLibraryPage
DocumentDetailPage
PaperReadingResultPage
AskPaperPage
ProjectPage
SettingsPage
DeveloperDiagnosticsPage(hidden)
```

---

## 10. 数据模型基线

### 10.1 Document

```python
class Document(BaseModel):
    document_id: str
    title: str | None
    created_at: datetime
    updated_at: datetime
    current_version_id: str
    status: Literal["imported", "parsed", "reading", "ready", "error"]
    user_tags: list[str]
```

### 10.2 DocumentVersion

```python
class DocumentVersion(BaseModel):
    version_id: str
    document_id: str
    file_name: str
    file_path: str
    file_sha256: str
    file_size: int
    page_count: int | None
    parser_version: str
    created_at: datetime
```

### 10.3 PaperMetadata

```python
class PaperMetadata(BaseModel):
    document_id: str
    title: str | None
    authors: list[str]
    year: int | None
    venue: str | None
    doi: str | None
    abstract: str | None
    source: Literal["pdf", "crossref", "semantic_scholar", "user", "mixed"]
    confidence: float | None
```

### 10.4 Chunk

```python
class Chunk(BaseModel):
    chunk_id: str
    document_id: str
    version_id: str
    text: str
    page_start: int
    page_end: int
    token_estimate: int
    section_hint: str | None
    element_type: Literal["text", "table", "figure_caption", "metadata"]
```

### 10.5 ReadingRun

```python
class ReadingRun(BaseModel):
    run_id: str
    document_id: str
    version_id: str
    status: Literal["queued", "running", "succeeded", "failed", "partial"]
    started_at: datetime
    finished_at: datetime | None
    provider: str
    model: str
    error_code: str | None
    diagnostics_path: str | None
```

### 10.6 ReadingReport

```python
class ReadingReport(BaseModel):
    report_id: str
    run_id: str
    document_id: str
    version_id: str
    report_json_path: str
    report_markdown_path: str | None
    evidence_coverage_ratio: float
    status: Literal["ready", "partial", "failed"]
```

### 10.7 Project

```python
class Project(BaseModel):
    project_id: str
    name: str
    description: str | None
    created_at: datetime
    updated_at: datetime
```

### 10.8 ProjectDocument

```python
class ProjectDocument(BaseModel):
    project_id: str
    document_id: str
    added_at: datetime
    added_by: Literal["user", "pet_suggestion"]
    note: str | None
```

---

## 11. 开发阶段路线图

### Phase 0：桌面壳与本地运行闭环

目标：证明零门槛桌面架构可行。

必须完成：

```text
- Tauri app 启动
- React 首页显示咕咕占位形象
- Python FastAPI sidecar 可启动
- /api/health/live 可访问
- 用户数据目录初始化
- 日志写入 ~/ResearchPet/logs
- Provider 设置页面雏形
- Windows 本地 dev 与一次打包 smoke test
```

验收 Gate：

```text
npm run dev 可启动前端
后端 sidecar 可被 Tauri 启动
打包产物可在本机安装并启动
没有命令行操作也能看到首页
health check 失败时前端有友好提示
```

禁止事项：

```text
不做 LLM 阅读
不做 MCP
不做复杂数据库迁移
不做宠物复杂动画
```

---

### Phase 1：PDF 导入、解析与文献库

目标：用户能投喂 PDF，应用能保存、解析、展示。

必须完成：

```text
- PDF 拖拽导入
- raw file 保存
- Document / Version 入库
- PyMuPDF 文本提取
- chunks 生成
- 文档列表
- 文档详情
- 基础搜索
- 解析失败友好提示
```

验收 Gate：

```text
导入 5 篇不同 PDF
至少 4 篇能提取非空文本
文档列表显示标题或文件名
点击文档能看到 PDF 与提取文本摘要
删除文档不会破坏其他数据
```

禁止事项：

```text
不做复杂 OCR
不做自研 element parser
不做深度阅读
```

---

### Phase 2：Provider 配置与快速摘要

目标：用户能配置 AI 大脑，并得到第一版有用摘要。

必须完成：

```text
- Provider 配置 UI
- API Key secure store
- Provider test connection
- LiteLLM backend 调用
- Quick Summary schema
- 失败降级
- 最小 token usage diagnostics
```

验收 Gate：

```text
错误 API Key 能提示失败
正确 API Key 能完成 test call
一篇 PDF 能生成 quick summary
summary JSON 通过 Pydantic 校验
失败时不会卡死 UI
```

禁止事项：

```text
不做多轮 Agent
不做自动外部检索
不做全局问答
```

---

### Phase 3：Evidence Layer 与深度阅读报告

目标：产生可信、可追溯的核心阅读报告。

必须完成：

```text
- Context Pack Builder
- Claim extraction
- EvidenceRef binding
- Reading Report schema
- Pet narration generation
- Full report page
- claim 点击查看原文 excerpt
- confidence label 展示
- developer trace hidden panel
```

验收 Gate：

```text
direct_fact claims 均有 evidence_refs
无 evidence 的强事实不默认展示
报告中能区分 Verified / AI Generated / External / Uncertain
用户能从 claim 找到页码或 excerpt
3 篇测试论文报告质量人工可接受
```

禁止事项：

```text
不做复杂 Skill
不做知识图谱
不做 Related Work 生成
```

---

### Phase 4：单篇追问与基础项目归档

目标：用户能围绕当前论文追问，并将论文放入研究项目。

必须完成：

```text
- Ask This Paper
- 当前文档局部检索
- 回答带 evidence refs
- 不知道时明确说不知道
- Project 创建
- Add document to project
- 归档建议
```

验收 Gate：

```text
追问回答不引用不存在页码
检索为空时不编造
用户能创建项目并归档论文
项目页能展示论文列表
```

禁止事项：

```text
不做跨项目全局问答
不做自动执行高风险写动作
```

---

### Phase 5：Pet Persona System + 用户连接层 + 内测 MVP 打磨

目标：让产品从”能用”变成”愿意回访的研究伴侣”。这不是简单的”加宠物动画”，而是建立 Pet Persona System（宠物角色系统）、任务反馈表达、首次引导和内部 MVP 包装。

#### Phase 5-A: Pet Persona Contract & Layout Stabilization

目标：在视觉打磨之前，先建立稳定的产品/角色契约。

范围：
- 在文档和 schema 中定义 PetPersona / PetSkin / PetCopywritingPack 概念
- 明确未来代码应移除硬编码的”咕咕阅读”风格字符串，改为通过 persona-driven copy 路由
- 稳定宠物在布局中的位置：首页、文档详情、阅读结果、Ask This Paper、项目归档
- 保留默认的 gugu 小企鹅 persona
- 添加至少一个专业/极简 persona 作为后续编码的验证目标

禁止：
- 构建市场；实现上传自定义皮肤；添加复杂动画运行时；克隆任何现有 IP 角色

验收：
- 未来实现可以在不破坏研究功能的情况下切换宠物名称/文案/状态反馈
- 文档清晰区分视觉皮肤、动作集、文案包和任务状态

#### Phase 5-B: Pet State & Task Feedback Polish

目标：让用户在不打开开发者诊断的情况下理解任务进度。

范围：
- 定义宠物状态：idle, importing, parsing, reading, thinking, recommending, done, warning, error, resting
- 每个状态映射到：视觉/动作占位符、用户可见消息、任务触发器、降级/错误行为
- 确保 reading、ask-this-paper 和 archive recommendation 使用一致的任务反馈

禁止：
- 在正常 UI 中暴露原始 provider 诊断
- 用可爱消息掩盖真实失败
- 把任务反馈变成玩具系统

验收：
- 用户能理解 import/read/ask/archive 期间发生了什么
- 失败状态提供下一步操作
- 开发者诊断默认隐藏

#### Phase 5-C: Onboarding / First-run MVP Flow

目标：建立第一次情感连接，引导用户完成第一次成功论文阅读。

范围：
- 首次欢迎；persona 风格选择；provider 配置引导
- 首次 PDF 导入引导；证据基础阅读说明
- 首次快速/深度阅读成功路径

推荐流程：欢迎 → 选择 persona 风格 → 配置 provider → 导入第一篇 PDF → 咕咕解释阅读流程 → 展示第一篇结果

禁止：
- 强制用户进入高级设置；在引导过程中暴露内部 trace
- 要求命令行、Docker、Python 或配置文件编辑

验收：
- 新用户知道下一步该做什么
- 引导支持可爱陪伴风格和更专业的风格
- 流程强化信任：证据引用、本地数据和不确定性处理

#### Phase 5-D: Internal MVP Packaging Smoke

目标：确认产品行为像可安装的内部 MVP，而非仅开发演示。

范围：
- Windows 安装包 smoke；首次运行持久化；provider 配置持久化
- Persona 配置持久化；import/read/ask/archive 重启后持久化
- 友好错误覆盖；内部反馈入口

验收：
- 安装/启动/导入/阅读/追问/归档/重启流程正常
- 用户数据重启后保留
- 正常使用不需要开发者面板
- 失败有可理解的下一步

### Phase 5 反偏航规则

如果任务尝试以下操作，停止或要求澄清：

```text
- 构建宠物市场
- 构建完整皮肤编辑器
- 在 persona 契约稳定之前添加 Live2D/Rive/Lottie 运行时
- 引入云同步/社区分享
- 实现宠物等级、金币、好感度或超出最小里程碑文本的游戏化进度
- 克隆”终末地企鹅”、”管理员企鹅”或任何现有 IP 外观
- 在做宠物 UI 工作时重写阅读/证据/后端逻辑
- 在主用户流程中暴露开发者诊断
- 以 Phase 5 打磨为名添加 LangGraph/Celery/MCP/agent scheduler
```

### IP 与灵感边界

```text
- 项目可以受流行的互联网可爱企鹅类 mascot 的广泛吸引力启发。
- 项目不得复制或密切模仿任何现有游戏/动漫/IP 角色、资产、名称、姿势或独特设计。
- 除非许可明确且兼容，否则不得下载或提交第三方角色资产。
- 内置默认资产应为原创、占位或宽松许可。
- 未来用户导入的 persona 包应被视为用户提供的本地资产，而非分发的项目资产。
```

### 默认 Gugu 企鹅视觉基线

默认 cute gugu 企鹅 persona 遵循以下视觉方向：

- **轮廓**：原创圆润小企鹅研究伴侣。紧凑圆身体、大头、小翅膀、小脚。简洁强辨识度轮廓，在桌面宠物小尺寸下依然可读。
- **配色**：黑白企鹅身体、暖黄色喙和脚。默认强调色：teal / warm cream / soft neutral。颜色应可通过 persona/skin 替换。
- **表情**：富有表现力的眼睛和简洁面部，低攻击性、友好。整体气质：好奇、勤奋、支持性、轻学术感。
- **学术配件**（可选，用于构图）：圆眼镜、teal 围巾、小笔记本、便签袋或阅读书。不需要每个状态都出现——选择性使用以强化"研究阅读伴侣"身份。
- **状态变体**：idle, importing, parsing, reading, thinking, recommending, done, warning, error, resting。每个状态应有可辨别的视觉变化。
- **感觉**：研究阅读伴侣，而非通用宠物游戏角色。

**默认视觉资产的规则：**

- 内置默认视觉资产必须为原创、占位或宽松许可。
- 不得复制或密切模仿任何现有游戏/动漫/IP  mascot，包括终末地相关企鹅/管理员设计。
- 不得提交下载的同人图、截图或第三方角色资产。
- 未来用户本地的 persona 包可使用用户提供的本地资产，但项目不得分发第三方 IP 资产。

**实现指导：**

- Phase 5-A 编码应首先实现简单的占位 SVG/CSS/状态资产映射。
- 在 persona 契约和状态映射稳定之前，不要引入 Live2D/Rive/Lottie 运行时。
- 不要因为等待最终精美美术而阻塞 Phase 5-A。
- 将此视觉基线作为原创资产的方向，而非对精确插画质量的要求。

---

### Phase 6+：后续增强

后续功能优先级：

1. 全局文献库 RAG
2. Skill Delta pending / accept / reject
3. Project-level synthesis
4. MCP 外部检索
5. 引用网络 / 知识图谱
6. Related Work 写作辅助
7. Agent Scheduler
8. 插件市场

---

## 12. 测试策略

### 12.1 后端测试

必须覆盖：

```text
test_health.py
test_document_import.py
test_pdf_parse.py
test_metadata_resolver.py
test_provider_config.py
test_quick_summary.py
test_evidence_layer.py
test_reading_report.py
test_ask_this_paper.py
test_project_library.py
```

重点断言：

```text
- 导入不会丢文件
- checksum 正确
- parser 失败可恢复
- LLM JSON schema 必须校验
- invalid claim 不进入用户默认展示
- ask answer 必须带 evidence 或明确 unknown
- project-document relation 不重复
```

### 12.2 前端测试

必须覆盖：

```text
Onboarding flow
Provider settings
Document import UI
Document list
Reading result display
Evidence panel
Ask this paper UI
Project archive UI
Error states
```

### 12.3 打包测试

Phase 0 起就要保留：

```text
- sidecar 启动测试
- health check 测试
- 用户数据目录写入测试
- 退出后进程清理测试
- 打包产物 smoke test
```

### 12.4 人工验收样本

准备至少 5 篇 sample PDF：

```text
1. 普通英文 ML paper
2. survey paper
3. 表格较多的实验论文
4. 扫描或提取困难 PDF
5. 元数据不完整 PDF
```

每次 Phase 验收都使用同一组样本，保证可比较。

---

## 13. Vibe Coding 工作流规范

### 13.1 每次让 Codex / OpenCode 开发前必须给的信息

```text
1. 当前 Phase
2. 当前目标
3. 允许修改的文件范围
4. 不允许做的事情
5. 需要运行的测试
6. 验收标准
7. 完成后必须更新 PROJECT_MAP.md
```

### 13.2 推荐 Prompt 结构

```text
You are a senior full-stack developer working on Research Pet.

Read PROJECT_MAP.md and the current phase goal first.

Current phase:
[Phase X]

Task:
[具体任务]

Allowed scope:
[允许文件]

Do not:
[禁止事项]

Implementation requirements:
[工程要求]

Acceptance gates:
[测试与验收]

Output format:
- Inspection Summary
- Files Changed
- Design Decisions
- Tests Run
- Remaining Risks
- PROJECT_MAP.md update summary
```

### 13.3 反偏航规则

如果 Codex / OpenCode 输出中出现以下倾向，应立即中断并重新收敛：

```text
- 未要求却引入 LangGraph / Celery / Docker / 云服务
- 为单个功能新增大型框架
- 开始做 MCP / Skill / Agent Scheduler 等后置功能
- 修改大量无关文件
- 只写实现不写测试
- 用户可见层暴露 provider diagnostics
- 无证据 claim 被直接展示
- 打包链路被忽略
```

### 13.4 每次任务完成后必须更新

`PROJECT_MAP.md` 应至少记录：

```text
- 当前完成的功能
- 修改文件
- 数据模型变化
- API 变化
- 测试结果
- 已知限制
- 下一步建议
- 明确未做的事情
```

---

## 14. 风险清单与应对

### 14.1 产品风险

| 风险 | 表现 | 应对 |
|---|---|---|
| 宠物变成装饰 | 用户只看到普通工具 | 新手引导、状态表达、故事流优先 |
| 功能过散 | 像半成品平台 | MVP 严格聚焦单篇论文 |
| 用户不信任输出 | 觉得 LLM 胡说 | EvidenceRef、可信度标签、页码跳转 |
| 非技术用户不会配置 | 卡在 API Key | Provider 引导、测试连接、友好错误 |

### 14.2 工程风险

| 风险 | 表现 | 应对 |
|---|---|---|
| PyInstaller 打包失败 | MVP 后期才发现无法安装 | Phase 0 就做打包 smoke |
| Sidecar 不稳定 | 前端连不上后端 | health check、进程管理、日志 |
| PDF 解析质量差 | 报告空洞 | 解析失败提示 + 后续 OCR |
| LLM JSON 不稳定 | report 失败 | schema-first + repair + fallback |
| Evidence 绑定过严 | 输出过少 | 区分 direct_fact 与 grounded_summary |
| ChromaDB 打包复杂 | 安装包异常 | 提前验证；必要时 MVP 先用 SQLite FTS5 |

### 14.3 项目管理风险

| 风险 | 表现 | 应对 |
|---|---|---|
| 过早做 Agent | 小问题爆炸 | 前期 pipeline 优先 |
| 过早做 Skill | note/report 未稳定就沉淀错误经验 | Phase 6 后再做 |
| 过早做 MCP | 插件复杂度打断主线 | MVP 后置 |
| Trace 驱动产品 | 用户界面变成开发面板 | Trace 默认隐藏 |

---

## 15. Release Criteria

### 15.1 Internal MVP Release

必须满足：

```text
- Windows 安装包可用
- 新用户 5 分钟内完成首次阅读
- 至少 5 篇 sample PDF 完成导入和摘要
- 至少 3 篇 sample PDF 完成深度阅读报告
- direct_fact claim 100% 有 evidence refs
- 单篇追问带引用
- Provider / PDF / 网络错误均有友好提示
- 用户数据重启后保留
```

### 15.2 Public Alpha

在 Internal MVP 基础上增加：

```text
- README / QUICKSTART
- GitHub Issues 模板
- 日志导出
- 配置重置
- 数据目录说明
- 最小隐私说明
- 开源 license
```

### 15.3 Beta

增加：

```text
- macOS 打包
- 更多 Provider
- OCR fallback
- Citation export 稳定
- Project-level search
- 轻量 Skill pending review
```

---

## 16. 最终决策清单

以下决策作为正式开发基线：

1. **产品核心**：咕咕桌面宠物 + 本地论文库 + 可信 LLM 阅读。
2. **MVP 核心闭环**：导入 PDF → 解析 → 阅读报告 → 证据追踪 → 单篇追问 → 项目归档。
3. **优先级最高**：零门槛安装、单篇阅读质量、防幻觉、用户体验。
4. **前期不做**：复杂 Agent、Skill 自动闭环、MCP 插件市场、知识图谱、写作辅助。
5. **架构策略**：Tauri 2 + React + FastAPI sidecar + SQLite + PyMuPDF + LiteLLM。
6. **验证策略**：Phase 0 即验证打包；Phase 3 起严格 evidence gate。
7. **UI 策略**：故事流默认展示，结构化报告可展开，Trace 默认隐藏。
8. **工程策略**：成熟库优先，自研只集中在 Context Pack、Prompt Contract、Evidence Layer、宠物行为系统。
9. **开发策略**：每个 vibe coding task 必须有范围、测试、验收和 PROJECT_MAP 更新。
10. **长期方向**：在阅读稳定后，再发展 Skill、项目级知识库、MCP、知识图谱和写作辅助。

---

## 17. 第一轮开发建议：从这里开始

如果重新开一个干净环境，建议第一条 Codex / OpenCode 任务是：

```text
Task: Initialize Research Pet desktop MVP skeleton.

Goal:
Create a minimal Tauri 2 + React + FastAPI Python sidecar skeleton that proves the zero-barrier desktop architecture.

Requirements:
- Tauri app launches a React home page.
- Home page shows a placeholder penguin pet and backend status.
- Python FastAPI sidecar exposes /api/health/live and /api/health/ready.
- Tauri can start/stop the sidecar.
- User data directory ~/ResearchPet is created on first launch.
- Logs are written to ~/ResearchPet/logs.
- No PDF, no LLM, no database beyond minimal config/status if not needed.
- Add a PROJECT_MAP.md documenting structure, commands, and next phase.

Do not:
- Add LangChain, LangGraph, MCP, ChromaDB, or complex workflow engine.
- Implement reading pipeline.
- Implement provider settings yet.
- Hardcode user-specific paths except through a data-dir resolver.
- Expose developer diagnostics in the main UI.

Acceptance:
- Dev mode starts frontend and backend.
- /api/health/live returns ok.
- Frontend displays backend ready/unready state.
- App can be built at least once or has a documented build smoke command.
- Tests or smoke scripts are included.
```

---

## 18. 结语

Research Pet 的正确方向不是做一个“什么都能自动化的科研 Agent”，而是先做一只 **真的能陪用户读论文** 的小企鹅。

只要坚持：

```text
单篇阅读先稳定
证据追踪先可信
安装体验先跑通
用户界面先温暖
复杂 Agent 后置
```

这个项目就有机会从工程实验变成真正可落地、可使用、可开源传播的产品。

