# Research Pet / 咕咕科研助手

> A desktop research reading companion. Import PDFs, read papers with evidence-grounded AI reports, and ask questions with cited answers — all running locally with your own LLM provider.

## 下载安装

当前版本主要面向 **Windows 用户**。

👉 **[下载最新版 Research Pet](https://github.com/myc0913/research-pet/releases/latest)**

进入下载页面后，请在 **Assets** 区域下载 Windows 安装包或便携版程序。

推荐下载：

- `Research Pet Setup.exe`：推荐给普通用户，双击后按提示安装

如果你只是想使用 Research Pet：

- 不需要点击绿色的 **Code** 按钮
- 不需要下载源码压缩包
- 不需要安装 Python
- 不需要安装 Node.js
- 不需要使用命令行

下载后双击运行即可。首次启动后，请在应用内配置你的 LLM Provider API Key（推荐使用快速配置选项的longcat，免费额度多），然后导入 PDF 开始使用。

> 如果你看到的是源码文件列表，而不是安装包下载页面，请点击仓库右侧或页面中的 **Releases**，进入最新版本后在 **Assets** 区域下载安装包。


## 项目缘起

Research Pet 是一个个人项目，也是一场突发 idea 的实践。

这个项目最初来自一个很朴素的想法：科研阅读并不总是高光时刻。更多时候，它是反复打开 PDF、整理笔记、切换工具、读到走神，然后第二天又忘记昨天到底读了什么。

在日常学习和科研过程中，我也逐渐发现一个现实问题：虽然现在已经有很多高级自动化工具、AI coding agent、LLM 工作流和科研辅助方法，但真正会主动学习、配置、组合并长期使用这些工具的人，其实仍然是少数。很多同学并不是不需要 AI 辅助，而是缺少一个足够直接、足够好用、足够低门槛的入口。

换句话说，科研 AI 工具的突破口不一定是一开始就做成复杂的 Agent 平台，也不一定要求用户理解 RAG、Prompt Engineering、MCP、自动化脚本或本地模型部署。对于大多数用户来说，一个能安装、能打开、能导入论文、能生成可信阅读结果、能继续追问的桌面工具，可能才是更现实的第一步。

于是就有了 Research Pet：你把论文“投喂”给一只桌面小企鹅，它帮你解析、阅读、总结、追问和归档；你仍然负责判断、理解和研究决策，但不再需要一个人面对一堆冷冰冰的 PDF，也不需要先学会一整套复杂的 AI 工具链。

Research Pet 不是普通 PDF 阅读器，也不是简单的“上传论文然后总结”的 AI Demo。它更像是一个本地优先的科研桌面伙伴：既有轻量的桌面宠物形态，也有完整的论文阅读工作台；既强调使用体验，也强调证据追踪、可验证输出和长期知识沉淀。

当前阶段的目标很克制：先把“导入一篇论文 → 生成可信阅读结果 → 基于证据追问 → 归档到项目”这条主线做稳。复杂 Agent、跨论文知识库、写作辅助、插件化能力和更完整的自动化工作流，都会在基础阅读体验可靠之后再逐步推进。

## 关于这个项目的开发方式

Research Pet 目前不是成熟商业产品，也不是团队工程，而是一个个人开源实验。

这个项目几乎全程采用 agentic coding 的方式推进：从桌面端脚手架、后端 API、PDF 导入、LLM 输出修复、桌面宠物窗口、打包问题，到文档治理和开源发布准备，大部分实现都由 AI coding agent 辅助完成。

截至当前阶段，约 90% 的代码实现与文档修补由claude code调用DeepSeek api参与完成，由codex进行系统性困难问题的修复。人工主要负责：

- 产品方向判断
- 功能边界收敛
- 任务拆解与 prompt 约束
- 阶段验收与人工测试
- 代码审查与风险判断
- 文档治理与开源发布把关

因此，Research Pet 同时也是一次对 agentic coding 工作流的实践：它试图验证，一个个人开发者能否通过高约束 prompt、阶段化任务、测试 gate、人工验收和持续文档治理，把一个突发想法逐步推进成可以运行、可以安装、可以开源的桌面应用。

这个 README 中描述的功能以当前仓库实现和发布版本为准。后续构想部分代表开发方向，不代表当前版本已经全部完成。

## 后续开发构想

Research Pet 后续会围绕以下方向继续演进：

- **更稳定的论文阅读体验**：改进 PDF 解析、表格/图片理解、OCR fallback、长文献分段阅读和证据覆盖率。
- **更可信的回答与报告**：继续强化 Evidence Layer，让关键结论能追溯到原文页码、段落、表格或图注，减少无依据的模型发挥。
- **项目级知识沉淀**：从单篇论文阅读扩展到项目级文献库，支持跨论文检索、项目回顾、研究方向整理和轻量 synthesis。
- **可复用的阅读 Skill**：让系统逐步沉淀“如何读某类论文”的阅读策略，而不是只保存单篇总结。
- **更完整的桌面宠物体验**：完善悬浮宠物、任务状态反馈、新手引导、错误提示和 persona / skin 扩展，让它真正成为日常科研入口。
- **更开放的科研工作流**：在核心阅读链路稳定后，再探索 MCP、外部检索、引用管理、写作辅助和社区扩展能力。
- **更系统的 agentic coding 实践记录**：继续保留阶段计划、测试结果、人工验收和失败修复记录，让这个项目本身也成为一个 AI 辅助软件开发的可复盘样本。

一句话来说，Research Pet 想做的不是“替你完成科研”，而是先成为一只真的能陪你读论文、帮你留下证据、慢慢积累知识的小企鹅。

## Star History

如果你对这个项目感兴趣，欢迎点一个 Star。有更好的建议可以直接联系rex_yc@qq.com。

<a href="https://www.star-history.com/?type=date&repos=myc0913%2Fresearch-pet">
 <picture>
   <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/chart?repos=myc0913/research-pet&type=date&theme=dark&legend=top-left" />
   <source media="(prefers-color-scheme: light)" srcset="https://api.star-history.com/chart?repos=myc0913/research-pet&type=date&legend=top-left" />
   <img alt="Star History Chart" src="https://api.star-history.com/chart?repos=myc0913/research-pet&type=date&legend=top-left" />
 </picture>
</a>

## For Users

### Installation

Download the latest Windows portable package or installer from the release page. Run `Research Pet.exe` to start.

The app opens two windows:

- **Main research workspace** (1024x720) — document library, reading, Q&A, settings
- **Mini floating pet** (desktop companion) — mascot only; double-click to open main, right-click tray to show/hide/exit

No separate backend command or Python installation is required. The sidecar starts automatically.

### Provider Configuration

Research Pet needs an LLM provider to generate summaries, reports, and answers. Your API key stays on your machine.

1. Open **Settings** from the sidebar.
2. Select a provider preset (LongCat, DeepSeek, OpenAI) or Custom.
3. Fill in your API key and save. The key is stored in your OS credential manager, never in plaintext config.
4. Click **Test Connection** to verify.
5. Return to Documents to start reading.

Supported providers: any OpenAI-compatible API, including OpenAI, DeepSeek, LongCat, and custom endpoints.

### Basic Workflow

A typical reading workflow looks like this:

1. Open Research Pet.
2. Configure an LLM provider.
3. Import or drag in a PDF.
4. Let Research Pet parse the document.
5. Generate a quick summary or deep reading report.
6. Ask questions about the current paper.
7. Archive the paper into a project when needed.

The current release focuses on single-paper reading. Cross-paper synthesis, global library RAG, and writing assistance are planned as future work.

### Data Storage

All user data lives under your OS user data directory, **not** inside the app install folder:

| Platform | Location |
|---|---|
| Windows | `%APPDATA%\com.researchpet.app` |
| macOS | `~/Library/Application Support/com.researchpet.app` |
| Linux | `~/.local/share/com.researchpet.app` |

This includes imported PDFs, parsed text, summaries, reports, projects, provider profiles, and logs.

### Privacy Notes

Research Pet is local-first by design.

- Imported PDFs are stored locally.
- Parsed text, summaries, reports, projects, and logs are stored locally.
- API keys are stored through the OS credential manager where supported.
- The app only sends document content to the LLM provider you configure when you explicitly run reading, summary, or Q&A features.
- Research Pet does not provide a hosted backend service in the current release.

Please review your selected LLM provider's own privacy and data retention policy before sending sensitive documents.

### Uninstall Behavior

**Default uninstall preserves all user data.** Reinstalling after a normal uninstall restores your provider profiles, documents, reports, and projects.

**"Delete app data" uninstall** (NSIS installer checkbox) removes the user data directory listed above. Next install starts fresh.

**API keys in OS credential manager survive both uninstall paths.** This is an OS-level limitation — the installer cannot delete Windows Credential Manager entries. To fully remove keys:

1. Open **Credential Manager** → **Windows Credentials**
2. Find entries for `research-pet-provider-api-key`
3. Remove them manually

## For Developers

### Quick Start (Windows PowerShell)

Python 3.11+ and Node.js 18+ required.

```powershell
# Backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt -r requirements-dev.txt
cd apps\backend
..\..\.venv\Scripts\python.exe -m uvicorn research_pet.main:app --host 127.0.0.1 --port 18080
```

```powershell
# Frontend (separate terminal)
cd apps\desktop
npm install
npm run dev
```

The Vite dev server runs on `http://localhost:1420` and proxies `/api` to `http://127.0.0.1:18080`.

### Quick Start (Unix Shells)

```bash
python -m venv .venv
./.venv/bin/python -m pip install -r requirements.txt -r requirements-dev.txt
cd apps/backend
../../.venv/bin/python -m uvicorn research_pet.main:app --host 127.0.0.1 --port 18080
```

```bash
# Frontend (separate terminal)
cd apps/desktop
npm install
npm run dev
```

### Running Tests

```powershell
# Backend
cd apps\backend
..\..\.venv\Scripts\python.exe -m pytest tests -q

# Frontend
cd apps\desktop
npm run test -- --run
```

### Building a Release Package

```powershell
py -3.11 -m pip install -r requirements-dev.txt
cd apps\desktop
npm run build:backend
npm run tauri build
```

Before sharing a release, run the safety preflight:

```powershell
py -3.11 scripts\release_preflight.py
```

### Development Principles

Research Pet is intentionally built around a small, testable desktop MVP. Please keep contributions aligned with the current product boundary.

Prefer:

- local-first behavior
- evidence-grounded reading outputs
- explicit schema validation
- friendly user-facing errors
- small, reviewable changes
- tests and smoke checks for user-visible behavior
- documentation updates when behavior changes

Avoid:

- introducing large frameworks for small features
- exposing provider diagnostics directly in the main user flow
- adding cloud services without clear opt-in
- claiming that unsupported future features already work
- copying or closely imitating existing IP mascots or visual assets

## Documentation

| File | Purpose |
|---|---|
| [ROADMAP.md](ROADMAP.md) | Current phase, task queue, exit gates |
| [ARCHITECTURE.md](ARCHITECTURE.md) | Module boundaries, dependency direction, file-size rules |
| [CONFIG_REGISTRY.md](CONFIG_REGISTRY.md) | Configuration keys, sources, secrets |
| [PROJECT_MAP.md](PROJECT_MAP.md) | Current code structure and known limitations |
| [QUALITY_GATES.md](QUALITY_GATES.md) | Test gates and acceptance criteria |
| [docs/RELEASE_POLICY.md](docs/RELEASE_POLICY.md) | Release artifact policy, data directory, uninstall behavior |
| [docs/PRIVACY.md](docs/PRIVACY.md) | Privacy policy and data handling |
| [docs/PACKAGED_SMOKE_CHECKLIST.md](docs/PACKAGED_SMOKE_CHECKLIST.md) | Packaged app validation checklist |
| [docs/TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md) | Common issues and solutions |
| [LICENSE](LICENSE) | Apache 2.0 |
| [SECURITY.md](SECURITY.md) | Security policy and vulnerability reporting |

## Known Limitations

- **Personal experimental project.** Research Pet is still an early-stage personal open-source project, not a polished commercial product.
- **Single-paper reading only.** No cross-paper synthesis or global library RAG in this release.
- **Windows-first.** macOS and Linux packaging are not yet validated.
- **zh-CN output only.** English language selection is not yet exposed.
- **API keys survive delete-data uninstall** due to OS credential store isolation. Manual cleanup is documented above.
- **Keyring requires Tauri runtime.** In browser dev mode, API keys use transient in-memory fallback.
- **Parser handles text-based PDFs.** Scanned/image PDFs without OCR text layer will produce empty or minimal extraction.
- **No custom data-directory migration** is implemented. The data directory is fixed to the OS default.
- **Table/figure/layout-aware extraction** is not yet fully implemented. Chunking is primarily page-aware in the current release.
- **LLM output quality depends on the configured provider.** Some providers may return unstable structured output, incomplete JSON, or weaker evidence-grounded answers.
- **Future roadmap is not a current feature guarantee.** Project-level synthesis, Skill, MCP, writing assistance, and richer pet interactions are planned directions, not all available in the current release.

## License

Research Pet is open source under the [Apache 2.0 License](LICENSE).

Built-in pet visual assets under `apps/desktop/src/assets/pet/` are original or placeholder works distributed under the same license unless otherwise stated. Do not copy or closely imitate existing IP mascots when contributing assets.
