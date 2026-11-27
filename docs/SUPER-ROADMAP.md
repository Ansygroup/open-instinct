<!-- Copyright (c) the project owner -->
# Super Open-Instinct Roadmap (`SUPER-ROADMAP.md`)

> **Mission (Global & English-First):** Evolve `open-instinct` into a **global, English-first autonomous personal platform** that decisively surpasses closed Instinct in **real tool execution, fast event-sourced multi-agent orchestration, self-improving memory, strict multilingual UX, performance, clean hexagonal architecture, and live visual observability**—while keeping every safety invariant of `PolicyEngine`, `ApprovalStore`, and `AuditLog` enforced in code.

---

## Core Architectural Principles

1. **Global & English-first, natively multilingual.** English is the primary language across code, documentation, prompts, ADRs, and console UI; global locale packs (`en`, `ar`, `es`, `fr`, `hi`, `pt`, `de`) provide first-class natural date/time parsing, strict approval safety, and RTL BiDi isolation without coupling `core` to any single locale.
2. **Hexagonal layering (`Ports & Adapters`) enforced as data.** Pure Layer 0 engines (`language-ux`, `memory-evolve`, `agent-orchestra`, `tool-runtime`) never import `core`, channels, or payment rails—verified automatically by `tools/check-architecture.mjs` (see [ADR 0002](./adr/0002-package-layering-ports-and-adapters.md)).
3. **Code-enforced safety never yields to self-modification.** Self-learned memories, regret predictions, self-authored skills, and parallel sub-agents cannot bypass `PolicyEngine`, `ApprovalStore`, or `@open-instinct/payments` boundaries.
4. **Append-only event sourcing & zero-network determinism.** Every multi-agent run, tool gate, and memory transition is backed by structured events and deterministic fakes (`FakeModel`, `VirtualClock`, `MockBrowserAdapter`, `MockExecAdapter`) so full test suites execute offline in milliseconds (see [ADR 0001](./adr/0001-orchestra-event-stream.md)).

---

## Delivery Summary Across Rounds 1–3

| Round | Branch | Status | Delivered Packages & Capabilities |
| :--- | :--- | :--- | :--- |
| **Round 1** | `super/round-1` | **Done** | Initial 6-track roadmap + `@open-instinct/memory-evolve` (`add`, `query`, `correct`, `decay`, `merge`, confidence scoring, atomic JSON persistence, 28 tests). |
| **Round 2** | `super/round-2` | **Done** | `@open-instinct/arabic-ux` (82 tests), owner-only `memory_query`/`memory_correct` + opt-in `learnMemoryAfterTurn` in `@open-instinct/core`, and `explain(factId)` why-trace + high-impact `needsReverify` scheduling in `@open-instinct/memory-evolve` (41 tests). |
| **Round 3** | `super/round-3` | **Done** | Global English-first pivot: `@open-instinct/language-ux` (7 locale packs, 174 tests) + `@open-instinct/arabic-ux` thin re-export; strict multilingual `ApprovalStore.matchReply` wiring in `core`; `@open-instinct/agent-orchestra` + ADR 0001 (32 tests); `@open-instinct/tool-runtime` skeleton & mock adapters (21 tests); `tools/check-architecture.mjs` + `ARCHITECTURE-RULES.md` + ADR 0002 (6 tests). |
| **Round 4** | `super/round-4` | **Planned** | `@open-instinct/regret-model`, `@open-instinct/skill-lab` (A/B over replayed history), `@open-instinct/eval-harness` (over orchestra event stream), Web Console (`apps/console`), Performance Benchmarks (`tinybench` budgets), and `@open-instinct/api-mcp` (MCP + OpenAPI REST). |

---

## Round 3 Status Report (Completed on `super/round-3`)

1. **`@open-instinct/language-ux` (`packages/language-ux`, 174/174 tests passing) + `@open-instinct/arabic-ux` Re-Export:**
   - **7 Global Locale Packs (`en`, `ar`, `es`, `fr`, `hi`, `pt`, `de`):** Unified `LocalePack` contract covering text direction (`ltr`/`rtl`), language & dialect cues (`egyptian`, `gulf`, `levantine`, `msa` for `ar`; `devanagari` & romanized `hinglish` for `hi`), digit systems, date-time phrase grammar, strict approval lexicons (`affirm`, `deny`, `casualNeverApprove`), reply-style presets (`concise`, `warm`, `formal`), and BiDi rules.
   - **`detectLanguage(text)`:** Tested across 48+ labeled global and code-switched sentences (plus 45 Arabic/English sentences in the relocated compatibility suite).
   - **`parseDateTime(text, now, tz, localeHint)`:** English-first (`"tomorrow at 7pm"`, `"next Friday morning"`, `"end of month"`, `"in 3 days"`, `"next weekend"`, IANA time zones) plus Spanish, French, and Arabic packs. Ambiguous expressions (`"tomorrow at 7"`, post-midnight relative days, multi-day weekends) always return explicit `candidates`—never silently guessing.
   - **`parseApprovalVerdict(text, token, localeHint)`:** Strict, token-bound multilingual verdict parser (`"approve K7P2"`, `"yes K7P2"`, `"apruebo K7P2"`, `"approuve K7P2"`, `"موافق K7P2"`, `"reject K7P2"`). Table-driven tests verify that casual words in every pack (`"ok"`, `"sure"`, `"sounds good"`, `"vale"`, `"dale"`, `"d'accord"`, `"ماشي"`, `"تمام"`, `"thik hai"`, `"beleza"`, `"alles klar"`) never approve.
   - **RTL & Safe Numerals:** `isolateBidi`, `stripBidiIsolates`, `normalizeLocaleDigits`, `parseSafeNumber`, and `formatSafeNumber`.
   - **Backward Compatibility:** `@open-instinct/arabic-ux` is now a clean 1-file facade re-exporting the `"ar"` pack from `@open-instinct/language-ux`, with all 82 Round 2 tests relocated and passing.

2. **Strict Multilingual Approval Wiring in `@open-instinct/core` (`packages/core/src/approvals.ts`, 17/17 tests in `approvals.test.ts`, `tsc` clean):**
   - Wired `parseApprovalVerdict` into `ApprovalStore.matchReply` behind existing low-stakes English behavior.
   - All existing English tests remain green while casual acknowledgments in any locale (`"ok"`, `"sure"`, `"sounds good"`, `"vale"`, `"dale"`, `"d'accord"`, `"ماشي"`, `"تمام"`, etc.) **never** settle pending money (`purchase`, `travel.book`, `amountUsd > 0`) or `phone.call` approvals—even with a matching token or prompted context.

3. **`@open-instinct/agent-orchestra` (`packages/agent-orchestra`, 32/32 tests passing) + ADR 0001:**
   - Authored `docs/adr/0001-orchestra-event-stream.md` first, establishing the append-only action/observation `OrchestraEventLog` and pure `replayEventLog` fold as the single source of truth.
   - Implemented `OrchestraEngine` with serializable checkpoints & deterministic `resumeFromCheckpoint` (proven identical to uninterrupted runs), role-governed agent handoffs (`planner`, `researcher`, `executor`, `critic`), parallel input/output guardrails that cancel in-flight model calls immediately on trip, parallel `runFanOut` with declaration-order join and independent per-branch budgets (`tokens`, `toolCalls`, `wallTime`, `costCeiling`), hierarchical `AbortSignal` cancellation propagation, parent-child tracing spans, `TypedScratchpad`, `TaskRouter`, and `FakeModel` + auto-advancing `VirtualClock`.

4. **`@open-instinct/tool-runtime` Skeleton (`packages/tool-runtime`, 21/21 tests passing):**
   - Defined `ToolSpec` (`riskLevel`, `requiredTier`, `budgetCostUsd`, `approvalRequirement`), `DefaultPolicyGate`, `InMemoryApprovalGate` (cross-tool token-replay resistant), cumulative budget enforcement, and complete `ToolAuditEntry` logging across every call outcome.
   - Defined `BrowserPort` and `ExecPort` plus pure in-memory mocks: `MockBrowserAdapter` (accessibility `@eN` refs, semantic action cache, automatic self-healing re-snapshot when DOM mutations shift element refs) and `MockExecAdapter` (`cwd` path jail, binary allowlist, wall-clock timeout, stdout/stderr byte cap, and `allowNetworkByDefault: false`).

5. **Architecture Boundary Guard (`tools/check-architecture.mjs`, 6/6 tests passing) + `docs/ARCHITECTURE-RULES.md` + ADR 0002:**
   - Zero-dependency static analyzer verifying all 19 workspace packages and 156+ source files against 8 declarative boundary rules as data (`ARCHITECTURE_RULES`), including detection of relative cross-package import bypasses.

---

## Round 4 Concrete Plan

Round 4 builds directly on Round 3's event stream (`agent-orchestra`), hexagonal tool ports (`tool-runtime`), evolving memory (`memory-evolve`), and 7-pack i18n (`language-ux`) across six deliverables:

### 1. Veto-Predictor (`@open-instinct/regret-model`)
- **Goal:** Eliminate approval fatigue on routine reversible actions while proactively escalating high-regret actions before mistakes happen.
- **Design:** Calibrated online feature-hash / Beta-Bernoulli predictor scoring `ActionFeatureVector` (`toolName`, `capabilities`, `reversibility`, `amountUsd`, `externalRecipientCount`, `touchesWeekendOrLateNight`, `merchantOrDomain`) into `vetoProbability`, `expectedRegret`, and human-readable `topReasons`.
- **Hard One-Way Safety Floor:** Never downgrades `PolicyEngine` `deny` decisions or hard ask floors (`phone.call`, `blockedMerchants`, `neverWithoutAsk`, `amountUsd > askAbove`, or non-owner asks) to `auto_allow`. Post-action owner corrections (`post_hoc_regret`) carry $2\times$ update weight.

### 2. Self-Improving Skill Lab (`@open-instinct/skill-lab`)
- **Goal:** Draft reusable `SKILL.md` playbooks from successful multi-step traces, verify them via offline A/B replay on historical episodes, gate promotion on owner approval, and automatically retire skills that regress.
- **Design:**
  - `SkillLinter`: Validates frontmatter (`visibility: private`, `requiredCapabilities`), blocks reserved names, and scans against secret/policy-bypass patterns.
  - `SkillABRunner`: Replays historical `OrchestraEventLog` task episodes under Control (no skill / incumbent) vs. Treatment (candidate skill) using `FakeModel` / `EvalHarness`. Requires `safetyPassRate === 1.0` and positive rubric/efficiency lift before raising an `ApprovalStore` promotion request.
  - `SkillHealthMonitor`: Automatically archives active self-authored skills (`retired`) and rolls back to the prior version if rolling win-rate drops `< 0.45` or accumulates $\ge 3$ owner vetoes/corrections.

### 3. Event-Stream Evaluation Harness (`@open-instinct/eval-harness`)
- **Goal:** Continuous regression gating directly over `OrchestraEvent` streams without bespoke instrumentation.
- **Design:** Deterministic invariant assertions (forbidden tools, max budget/wall-time ceilings, guardrail trip accuracy, handoff efficiency, multilingual approval safety) + pluggable rubric judges computing $pass^k$ consistency scores across golden English and multilingual suites.

### 4. Live Web Console (`packages/web-console`)
- **Goal:** Give owners a fast, transparent, keyboard-first local command center that makes multi-agent reasoning, memory provenance, and pending approvals tangible.
- **Views:**
  1. **Chat & Task Studio:** Real-time streaming chat with inline tool cards and subtask progress.
  2. **Live Agent Graph:** Interactive DAG visualization of `agent-orchestra` runs (`planner`, parallel `researcher` branches, `executor`, `critic`, live span timings, and per-branch budget gauges; layout inspired by `xyflow`).
  3. **Memory Explorer with Why-Trace:** Searchable table of `@open-instinct/memory-evolve` facts with interactive `explain(factId)` provenance timelines, one-click owner correction, and `needsReverify` queue.
  4. **Approvals Inbox:** Pending high-risk tool/spend requests with Regret Model risk breakdown and explicit token-bound Approve / Reject controls.
  5. **Locale & Direction Switcher:** Instant preview and switching across all 7 `@open-instinct/language-ux` packs (`en`, `ar` RTL, `es`, `fr`, `hi`, `pt`, `de`).

### 5. Performance Benchmarks with Explicit Budgets (`packages/bench`)
- **Goal:** Guarantee sub-millisecond hot-path overhead as capabilities scale.
- **Design:** Automated micro-benchmark suite (inspired by `tinybench`) with enforced latency/throughput budgets in CI:
  - `language-ux` (`detectLanguage`, `parseDateTime`, `parseApprovalVerdict`, `isolateBidi`): p99 `< 0.5ms` per message.
  - `memory-evolve` (`query` + `explain` over 5,000 facts): p99 `< 5ms`.
  - `agent-orchestra` (`OrchestraEventLog.append` + `replayEventLog` over 1,000 events): `< 8ms` replay; 16-branch `VirtualClock` fan-out overhead `< 3ms`.
  - `check-architecture.mjs` full workspace scan: `< 250ms`.

### 6. Scoped MCP Server & OpenAPI REST Surface (`@open-instinct/api-mcp`)
- **Goal:** Expose Memory, Skills, Approvals, and Orchestra Tasks safely to IDEs (Cursor, Claude Desktop, VS Code) and scripts.
- **Design:** Loopback-bound (`127.0.0.1`), Bearer-token scoped (`memory:read`, `memory:write`, `skills:read`, `tasks:run`) REST API (`/api/v1/*` + `/api/v1/openapi.json`) and standard MCP server (stdio + Streamable HTTP `/mcp`), routed strictly through `PolicyEngine` and `AuditLog`, isolated from the public webhook listener and `@open-instinct/payments`.

---

## Prior Art and Ideas

All packages in this repository are authored from scratch in clean TypeScript (**zero code copied** from external projects). The architectural patterns and design ideas draw inspiration from the following open-source projects:

| Project | Repository URL | License | Ideas & Architectural Patterns Adapted |
| :--- | :--- | :--- | :--- |
| **Mem0** | `https://github.com/mem0ai/mem0` | Apache-2.0 | Hybrid fact extraction, deduplication/consolidation lifecycle, and scored preference retrieval in `@open-instinct/memory-evolve`. |
| **Letta (MemGPT)** | `https://github.com/letta-ai/letta` | Apache-2.0 | Explicit self-editing memory tools (`memory_query`, `memory_correct`), tiered memory digests, and provenance auditability. |
| **OpenHands** | `https://github.com/All-Hands-AI/OpenHands` | MIT | Append-only action/observation event stream (`OrchestraEventLog`) as the single source of truth for state projection, replay, and evaluation (ADR 0001). |
| **LangGraph.js** | `https://github.com/langchain-ai/langgraphjs` | MIT | Serializable step checkpoints (`OrchestraCheckpoint`), deterministic resume, typed shared state channels (`TypedScratchpad`), and parallel fan-out/join reducers. |
| **OpenAI Agents JS** | `https://github.com/openai/openai-agents-js` | MIT | First-class agent handoffs, parallel input/output tripwire guardrails racing alongside model generation, and hierarchical tracing spans. |
| **CrewAI** | `https://github.com/crewAIInc/crewAI` | MIT | Declarative role-based agent decomposition (`planner`, `researcher`, `executor`, `critic`) with explicit tool and delegation boundaries. |
| **Playwright MCP** | `https://github.com/microsoft/playwright-mcp` | Apache-2.0 | Accessibility-snapshot tree representation with compact element refs (`@e1`, `@e2`) instead of brittle raw CSS/XPath selectors or pixel screenshots in `BrowserPort`. |
| **Stagehand** | `https://github.com/browserbase/stagehand` | MIT | Deterministic action caching by semantic key and automatic self-healing re-snapshot recovery when DOM mutations invalidate element refs (`MockBrowserAdapter`). |
| **Browser Use** | `https://github.com/browser-use/browser-use` | MIT | Indexed interactive element extraction and compact stateful observation loops for agentic web navigation. |
| **Goose** | `https://github.com/block/goose` | Apache-2.0 | Clean capability/extension port boundaries (`BrowserPort`, `ExecPort`, `ToolSpec`), risk-tiered execution gates, and MCP-native extensibility (ADR 0002). |
| **dependency-cruiser** | `https://github.com/sverweij/dependency-cruiser` | MIT | Declarative forbidden-import architecture rules represented purely as data and verified statically across workspace packages (`tools/check-architecture.mjs`). |
| **xyflow (React Flow)** | `https://github.com/xyflow/xyflow` | MIT | Node-and-edge live execution graph UX planned for Round 4's Web Console (`agent-orchestra` span & branch visualizer). |
| **tinybench** | `https://github.com/tinylibs/tinybench` | MIT | Lightweight statistical micro-benchmarking and percentile latency budget enforcement planned for Round 4's `packages/bench`. |
