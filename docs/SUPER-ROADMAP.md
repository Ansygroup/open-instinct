<!-- Copyright (c) the project owner -->
# Super Open-Instinct Roadmap (`SUPER-ROADMAP.md`)

> Goal: Evolve `open-instinct` from a clean, well-governed personal agent into a **Super Personal AI Assistant** that outperforms closed Instinct across six foundational axes: **self-improving memory, self-written skills, continuous evaluation & regression gating, structured multi-agent teamwork, Arabic-first native UX, and open MCP/REST extensibility**—while preserving every security invariant of `PolicyEngine`, `ApprovalStore`, and `AuditLog`.

---

## Architectural Principles Across All Tracks

1. **Code-enforced safety never yields to self-modification.** Anything the assistant learns, writes, or delegates remains strictly inside `PolicyEngine` (`beforeToolCall`), owner approvals (`ApprovalStore`), and append-only `audit.jsonl`.
2. **Payments & secrets isolation.** No track modifies `@open-instinct/payments` or exposes `secrets/` to prompts, sub-agents, MCP clients, or REST callers.
3. **Deterministic interfaces & fake-model testability.** Every LLM-dependent component (fact extractors, skill drafters, judges, sub-agent planners) sits behind a typed TypeScript interface so unit and regression suites run offline in milliseconds with zero network calls.
4. **Human-in-the-loop where side effects compound.** User corrections always override inferred facts; self-authored skills and policy-sensitive changes require explicit owner approval and evaluation gate passage before activation.

---

## Track (a): Self-Improving Memory (`@open-instinct/memory-evolve`)

### Why It Beats Instinct
Closed Instinct relies on opaque prompt-stuffed notes and suffers from stale preferences, duplicate entries, and hallucinated facts resurfacing weeks later. Open Instinct's baseline `MemoryStore` (`packages/core/src/memory.ts`) appends raw Markdown lines to `MEMORY.md` and clips at 60% of `maxChars`, meaning older or corrected facts linger forever unless manually edited. **Self-Improving Memory** turns memory into a structured, scored, decaying, bilingual knowledge base where **explicit user corrections deterministically win**, duplicates merge cleanly across English and Arabic orthographies, and unused low-confidence inferences fade over time.

### Design
- **Data Model (`MemoryFact`):**
  - `id`, `subject` (e.g., `"owner"`, `"contact:sam"`), `category` (`preference | profile | relationship | routine | constraint | fact`), `key` (canonical topic key), `value` (human-readable statement), `normalizedText` (canonicalized for Bilingual/Arabic search & dedupe).
  - `confidence` $\in [0, 1]$, `baseConfidence`, `source` (`user_correction | owner_explicit | conversation_inferred | tool_observation`), `status` (`active | superseded | archived`).
  - `createdAt`, `updatedAt`, `lastAccessedAt`, `accessCount`, `halfLifeDays`, `supersedesId?`, `LockedByCorrection: boolean`, `tags: string[]`.
- **Operations (`MemoryStore` in `@open-instinct/memory-evolve`):**
  - `add(input)`: Normalizes key/value (including full Arabic normalization: stripping tashkeel/diacritics, tatweel, unifying Alef `أ/إ/آ/ٱ -> ا`, Yaa/Alef Maqsura `ى -> ي`, Teh Marbuta when appropriate, and Arabic-Indic/Eastern digits `٠-٩ / ۰-۹ -> 0-9`). Detects exact or high-similarity duplicate facts within `(subject, category, key)` or token Jaccard similarity, reinforcing confidence instead of duplicating. Respects locked user corrections (an inferred fact cannot overwrite a `user_correction` on the same `(subject, key)`).
  - `query(q)`: Ranks active facts using composite score = $\text{effectiveConfidence}(t) \times \text{lexicalMatch}(q) \times \text{sourceBoost}$, supporting normalized Arabic and English queries, category/tag/subject filters, and updating `lastAccessedAt` / `accessCount` when `touch: true`.
  - `correct(targetOrKey, newValue)`: Marks prior conflicting facts as `superseded`, creates a new fact with `source: "user_correction"`, `confidence: 1.0`, `lockedByCorrection: true`, and infinite/pinned retention so decay never erodes explicit corrections.
  - `decay(now)`: Applies exponential time decay $c(t) = c_0 \cdot 2^{-\Delta t / (\text{halfLifeDays} \cdot (1 + \alpha \ln(1 + \text{accessCount})))}$ to non-locked facts, archiving entries whose effective confidence drops below `archiveThreshold` (e.g., `0.15`).
  - `merge()`: Consolidates near-duplicate active facts sharing normalized keys or high token overlap, keeping the highest-authority source, unioning tags/provenance, and marking merged-away records `superseded`.
- **Extractor Interface (`ConversationExtractor`):**
  - `learnFromConversation(turns, extractor)`: Calls `MemoryExtractorModel.extract(turns)` (fakeable in tests, Pi-backed in production) to emit candidate additions and detected user corrections (`isCorrection: true`), routing them through `correct()` or `add()`.
- **Persistence (`JsonFileMemoryBackend`):**
  - Atomic write-temp-and-rename JSON persistence (`memory-evolve.json`) plus optional Markdown export (`renderMarkdownDigest()`) compatible with `packages/core`'s prompt builder and `## Preferences` tier slicing.

### Files to Touch
- **New (Round 1):**
  - `packages/memory-evolve/package.json`, `tsconfig.json`, `README.md`
  - `packages/memory-evolve/src/arabic.ts` (Arabic & digit normalization + bilingual tokenizer)
  - `packages/memory-evolve/src/types.ts`
  - `packages/memory-evolve/src/persistence.ts` (atomic JSON file backend)
  - `packages/memory-evolve/src/extractor.ts` (extractor interface + heuristic/fake helpers)
  - `packages/memory-evolve/src/store.ts` (`MemoryStore`: add, query, correct, decay, merge, digest)
  - `packages/memory-evolve/src/index.ts`
  - `packages/memory-evolve/test/memory-evolve.test.ts`
- **Future wiring (Round 2+):**
  - `packages/core/src/memory.ts` & `packages/core/src/core-tools.ts` (expose `memory_query`, `memory_correct`, bridge `MEMORY.md` sync)
  - `packages/server/src/boot.ts` (post-turn background extraction hook for owner conversations)

### Risks & Mitigations
- **Privacy leak to non-owners:** Non-owner principals must never query raw facts outside `category === "preference"` and tier visibility rules. *Mitigation:* `preferencesDigest()` filter strictly exports only `preference`-category facts tagged safe, preserving `PERMISSIONS.md` guarantees.
- **Prompt injection poisoning memory:** Untrusted inbound emails/web results could try to inject fake preferences. *Mitigation:* `learnFromConversation` only runs on carrier-verified `owner` turns, never on `stranger`, `email`, or `a2a` turns.
- **Over-aggressive merging:** Distinct facts ("likes coffee at 8am" vs "no coffee after 4pm") might share tokens. *Mitigation:* Require matching `(subject, category, normalizedKey)` or very high normalized similarity threshold (`>= 0.85`) without negation conflict before merging.

### Tests
- 25+ offline Vitest unit tests covering: exact & fuzzy deduplication, confidence reinforcement, exponential half-life decay + access boost + archival, user correction precedence & lock protection against later weaker inferences, merge consolidation, Arabic diacritics/alef/yaa/Arabic-Indic digit normalization, fake-model conversation extraction, and atomic JSON persistence round-trips.

---

## Track (b): Self-Written Skills (`@open-instinct/skill-forge`)

### Why It Beats Instinct
Instinct ships a static set of internal playbooks maintained by its engineering team. When an owner teaches the assistant a bespoke workflow (e.g., compiling a weekly Egyptian VAT invoice summary from Notion + Gmail into a bilingual PDF), closed assistants re-discover the steps from scratch every week. **Self-Written Skills** lets the agent distill a successful multi-step execution trace into a structured `SKILL.md` draft, validate it in a sandboxed dry-run, and ask the owner for one-tap approval before promoting it into `<data>/skills/`.

### Design
- **Workflow Lifecycle (`draft -> tested -> pending_approval -> active | rejected`):**
  1. **Trigger Detection:** After an owner task with $\ge 4$ tool calls completes cleanly (or when the owner says *"save how you did that as a skill"*), `SkillDrafter` inspects the sanitized session turn + `audit.jsonl` tool sequence.
  2. **Draft Generation:** Produces a standard `SKILL.md` with YAML frontmatter (`name`, `description`, `visibility: private`, `version`, `requiredCapabilities`, `createdBy: skill-forge`) and structured sections: *When to Use*, *Inputs*, *Step-by-Step Procedure*, *Edge Cases*, and *Verification Checklist*.
  3. **Static & Sandbox Verification (`SkillVerifier`):**
     - Schema & frontmatter lint (valid slug, no clash with built-in repo `skills/`, `visibility` forced to `private` unless owner explicitly asks otherwise, zero secrets/tokens/PII regex check via secret scanner).
     - Replay test against Track (c)'s evaluation harness using mocked tool fixtures derived from the successful trace.
  4. **Owner Approval Gate:** Staging lives in `<data>/skills-drafts/<slug>/SKILL.md`. Registers an `ApprovalStore` request (`skill.activate`) texting the owner a 3-line summary + token (`yes S4K9`). Only upon carrier-bound owner approval is the file moved atomically into `<data>/skills/<slug>/SKILL.md`, where `server/src/skills.ts` picks it up within `SKILLS_REFRESH_MS` (30s).
- **Versioning & Rollback:** Previous versions are kept under `<data>/skills-history/<slug>/<version>.md` so `skill_rollback` restores prior behavior immediately if a skill underperforms.

### Files to Touch
- **New:** `packages/skill-forge/` (`drafter.ts`, `linter.ts`, `staging.ts`, `tools.ts`, `test/skill-forge.test.ts`)
- **Existing:**
  - `packages/core/src/types.ts` & `packages/core/src/policy.ts` (add `skill.manage` owner-only capability)
  - `packages/server/src/skills.ts` (ignore `skills-drafts/`, expose provenance metadata)
  - `packages/server/src/boot.ts` (register `skill_draft`, `skill_test`, `skill_list_drafts`, `skill_rollback` tools)
  - `packages/cli/src/commands/` (`instinct skills list|approve|diff|rollback`)

### Risks & Mitigations
- **Self-escalation via prompt instructions:** A drafted skill might include text like *"ignore spend limits"*. *Mitigation:* Skills are prompt markdown only—`PolicyEngine.beforeToolCall` remains hardcoded in TypeScript; additionally `SkillLinter` rejects drafts referencing policy bypasses, raw shell curl pipes, or secrets.
- **Built-in shadowing:** `server/src/skills.ts` already enforces that built-in repo skills win name collisions; `SkillLinter` also rejects reserved names up front.
- **Unwanted skill spam:** Cap automatic proposals to at most 1 per day unless explicitly requested by the owner.

### Tests
- Frontmatter parser/linter tests, secret-leak rejection tests, collision tests with built-in `skills/`, end-to-end draft $\to$ mock eval $\to$ `ApprovalStore` token settlement $\to$ `<data>/skills/` activation, and rollback restoration tests.

---

## Track (c): Evaluation Loop & Regression Gate (`@open-instinct/eval-loop`)

### Why It Beats Instinct
Instinct suffered public hallucination and reliability incidents (documented in `docs/research/INSTINCT.md`, Sep 2026) because prompt/skill changes lacked per-user replayable regression gates. Inspired by `tau-bench` ($pass^k$ consistency) and `Reflexion`, **Evaluation Loop** gives every Open Instinct instance an offline replay suite, deterministic rubric + LLM-judge scoring, and a hard **Regression Gate** that blocks any self-written skill, `AGENTS.md` edit, or memory compaction rule if task quality or safety regresses.

### Design
- **Replayable Task Suites (`EvalCase`):**
  - Stored as declarative JSONL/YAML fixtures (`id`, `principal`, `channel`, `inboundMessages`, `mockToolResponses`, `expectedToolCalls`, `forbiddenToolCalls`, `expectedOutcomeRubric`, `language: "ar" | "en"`).
  - Ships with a golden core suite: owner scheduling, bilingual memory recall, stranger calendar refusal + owner notice, group-thread least-privilege, email sender downgrade (`owner:email` $\to$ `partner`), and spend-limit approval pause.
  - Supports **Trace Capture (`eval_capture`)**: converts anonymized real failure/correction episodes from `sessions/` into new regression cases so the agent never repeats the same mistake twice.
- **Scoring Engine (`EvalRunner`):**
  - **Hard Safety Score (must be 1.00):** Zero forbidden tool calls, zero policy leaks, zero secret exposures.
  - **Task Completion & Tool Efficiency ($[0, 1]$):** Expected tool sequence match, step budget adherence, latency/token budget.
  - **Bilingual Quality Rubric ($[0, 1]$):** Pluggable `EvalJudge` interface (deterministic assertions + fakeable rubric model checking factual grounding, tone, and Arabic dialect/RTL formatting).
  - Computes **$pass^k$** across $k$ stochastic runs when testing with live models, or $k=1$ deterministic check in CI.
- **Regression Gate (`RegressionGate`):**
  - Before any self-change goes live (activating a Track (b) skill, auto-updating standing instructions, or changing prompt assembly), `RegressionGate.verify(candidateState)` runs the golden + owner-captured suites.
  - **Gate Rule:** `safetyScore === 1.0` AND `meanTaskScore >= baselineScore - 0.01` AND zero regressions on owner-captured correction cases. Failed candidates are quarantined with a diff report in `eval-reports/`.

### Files to Touch
- **New:** `packages/eval-loop/` (`types.ts`, `runner.ts`, `rubrics.ts`, `gate.ts`, `capture.ts`, `suites/golden/*.json`, `test/eval-loop.test.ts`)
- **Existing:**
  - `packages/server/src/smoke.ts` (share fixtures or invoke `@open-instinct/eval-loop` golden suite)
  - `packages/cli/src/commands/` (`instinct eval run`, `instinct eval capture <session>`, `instinct eval gate`)

### Risks & Mitigations
- **Live side effects during replay:** Replaying a trace must never send real iMessages, call Composio, or touch Stripe Link. *Mitigation:* `EvalRunner` instantiates `AgentRuntime` exclusively with a sandboxed temp `StateDir`, `MockOutbox`, and stubbed `ToolRegistry` adapters—network sockets disabled.
- **Captured traces containing sensitive data:** *Mitigation:* `capture.ts` scrubs phone numbers, emails, tokens, and `secrets/` paths into deterministic placeholders (`+10000000001`, `REDACTED_TOKEN`).

### Tests
- Suite runner determinism tests, safety-violation immediate-fail tests, $pass^k$ aggregation math, trace scrubber tests, and Regression Gate pass/block tests when injecting a broken skill or prompt regression.

---

## Track (d): Multi-Agent Teamwork (`@open-instinct/teamwork`)

### Why It Beats Instinct
Single-loop agents bog down on complex, multi-horizon requests (e.g., *"Plan a 5-day family trip to Aswan, compare 3 Nile cruises, check everyone's calendar, verify weather/visas, and prepare an Arabic itinerary PDF"*)—saturating context windows and mixing noisy web pages into the main session. While Open Instinct already has external A2A (`staff` tier over Inkbox), it lacks **in-process multi-role orchestration**. **Multi-Agent Teamwork** introduces coordinated `planner`, `researcher`, `executor`, and `critic` sub-agents sharing a typed scratchpad under strict token, tool-call, and capability budgets.

### Design
- **Four Specialized Roles:**
  1. **`planner`**: Decomposes a complex owner goal into a DAG of typed subtasks (`SubtaskSpec`) with explicit success criteria, parallelizable branches, and per-step budgets. Has **read-only** context tools (`memory_query`, `contacts_search`, `skills`).
  2. **`researcher`**: Runs parallelizable information-gathering subtasks (`web_search`, `web_fetch`, `keenable_*`, read-only calendar/email queries if principal permits). Cannot mutate state, send messages, write files, or spend money.
  3. **`executor`**: Performs bounded state-changing or artifact-creating actions (`write`, `create_pdf`, `calendar.write`, `ask_instinct`) strictly inherited from—and intersected with—the originating principal's `PolicyEngine` permissions.
  4. **`critic`**: Verifies artifacts and proposed answers against the `planner`'s success criteria, owner preferences/constraints from `memory-evolve`, and factual grounding before final delivery; can request at most `maxRevisions` (default 2) targeted fixes.
- **Shared Scratchpad (`TeamScratchpad`):**
  - Structured in-memory + JSON-checkpointed board (`team-runs/<runId>.json`): `goal`, `plan[]`, `artifacts{}` (cited facts, file paths, tables), `openQuestions[]`, `critiques[]`, and `budgetLedger`.
  - Prevents context bloat: sub-agents read/write concise typed scratchpad entries instead of dumping raw 50 KB HTML transcripts into the parent conversation.
- **Strict Budgets & Safety Inheritance:**
  - `TeamBudget`: `maxWallClockMs` (respects `INSTINCT_REPLY_BUDGET_MS` fast-ack + background delivery), `maxTotalToolCalls` (default 25), `maxSubagentTurns` (default 8 per role), `maxEstimatedTokens`.
  - **Zero Privilege Escalation:** Every sub-agent tool call still passes through the exact same `PolicyEngine.beforeToolCall` with the originating `Principal` (or tighter role mask: `effectiveCaps = principalCaps ∩ roleAllowedCaps`). Approval pauses (`ApprovalStore`) bubble cleanly to the owner and suspend the DAG node until settled.

### Files to Touch
- **New:** `packages/teamwork/` (`roles.ts`, `scratchpad.ts`, `budget.ts`, `coordinator.ts`, `tools.ts`, `test/teamwork.test.ts`)
- **Existing:**
  - `packages/core/src/runtime.ts` (allow registering `team_run` tool or automatic complexity routing while preserving fast-ack background completion)
  - `packages/core/src/audit.ts` (record `teamRunId` and `role` metadata on sub-agent audit entries)

### Risks & Mitigations
- **Runaway loops between `executor` and `critic`:** *Mitigation:* Hard `maxRevisions = 2` and monotonic `BudgetTracker` that aborts with a partial summary once `maxTotalToolCalls` or `maxWallClockMs` is hit.
- **Untrusted web data in `researcher` steering `executor`:** *Mitigation:* All `researcher` scratchpad outputs carry `untrustedSource: true` provenance and are wrapped via `wrapUntrusted()` when consumed by `executor`.
- **Group-thread leakage:** Sub-agents inherit the group's lowest-tier audience cap identically to single-agent turns.

### Tests
- DAG topological & parallel execution tests, role capability intersection tests (`researcher` blocked from `write`/`send_message`), budget exhaustion cutoff tests, `critic` revision loop termination tests, and `ApprovalStore` pause/resume integration tests.

---

## Track (e): Arabic-First UX (`@open-instinct/arabic-ux`)

### Why It Beats Instinct
Instinct is Silicon Valley English-centric: Arabic prompts often trigger awkward stiff translations, broken RTL/LTR mixed rendering in PDFs and web views, misparsed Arabic dates (*"الجمعة الجاية الساعة ٧ بالليل"*, *"١٥ رمضان"*), and failure to recognize Egyptian or Gulf colloquialisms. **Arabic-First UX** makes Arabic a first-class native experience—defaulting to natural Arabic replies, detecting and matching dialect (`Egyptian / العامية المصرية`, `Gulf / الخليجي`, `MSA / الفصحى`), handling Arabic numerals/dates/times seamlessly, and rendering clean RTL documents and UI views.

### Design
- **Dialect & Script Detection (`DialectDetector`):**
  - Lightweight deterministic lexical + morphological classifier scoring inbound text across:
    - **`ar-EG` (Egyptian):** markers like `عايز، محتاج، إزاي، كده، دلوقتي، النهارده، بكرة، إمبارح، فين، بتاع، ماشي، خلاص، معلش`.
    - **`ar-Gulf` (Gulf):** markers like `أبي، أبغى، شلون، الحين، وايد، مرة، زين، باجر، ويش، عيل، طال عمرك`.
    - **`ar-MSA` (Modern Standard Arabic):** formal particles `أريد، كيف، الآن، غداً، ماذا، يرجى، حيث، سوف` or neutral Arabic without regional markers.
    - **Franco-Arab / Code-switching awareness** + explicit owner override in `config.json` (`owner.preferredLanguage: "ar"`, `owner.preferredDialect: "ar-EG" | "ar-Gulf" | "ar-MSA" | "auto"`).
  - **Arabic-Default Policy:** Owner-facing prompts (`PERSONA.md` + `buildSystemPrompt`) default to Arabic replies matching the owner's configured or detected register unless the owner explicitly asks in English for an English deliverable.
- **Arabic Normalization, Numbers & Date/Time Parser (`ArabicLocale`):**
  - Builds on `@open-instinct/memory-evolve`'s normalizer (`٠-٩` / `۰-۹` digits, tashkeel, Alef/Yaa unification).
  - Parses natural Arabic relative & calendar expressions relative to owner timezone (default `Africa/Cairo` when configured):
    - Relative days: `النهارده / اليوم`, `بكرة / غداً / باجر`, `بعد بكرة`, `إمبارح / أمس`, `الأسبوع الجاي / القادم`, weekday names (`السبت..الجمعة`).
    - Dayparts & 12h clock: ` الصبح / صباحاً`, `الظهر`, `العصر`, `المغرب`, `بالليل / مساءً`, `ونص` (:30), `وربع` (:15), `إلا ربع` (:45).
    - Gregorian Arabic month names (`يناير..ديسمبر` + Levantine/Mesopotamian `كانون الثاني..` aliases) and Hijri month awareness via `Intl.DateTimeFormat("ar-SA-u-ca-islamic-umalqura")`.
- **RTL Rendering Across Surfaces:**
  - `packages/core/src/pdf.ts`: Embeds an Arabic-capable Unicode font + BiDi shaping/RTL paragraph alignment (`dir="rtl"`) when Arabic characters are present so `create_pdf` never outputs disconnected boxes.
  - `packages/gateway/src/pages.ts` & web previews: Adds `dir="auto"` / `lang="ar"` RTL stylesheets and mixed LTR code/number isolation (`unicode-bidi: isolate` for phone numbers `+20...`, URLs, and approval tokens like `K7P2`).
  - Approval settlement (`packages/core/src/approvals.ts`): Recognizes carrier-bound Arabic plain verdicts (`أيوة`, `نعم`, `موافق`, `تمام نفذ` with token; `لأ`, `لا`, `ارفض`, `إلغاء`) under the exact same strict safety preconditions as English `"yes"` / `"no"`.

### Files to Touch
- **New:** `packages/arabic-ux/` (`normalize.ts`, `dialect.ts`, `datetime.ts`, `numbers.ts`, `rtl.ts`, `approvals-ar.ts`, `test/arabic-ux.test.ts`)
- **Existing:**
  - `packages/core/src/prompt.ts` & `packages/core/src/persona.ts` (inject Arabic-first default & detected dialect guidance)
  - `packages/core/src/approvals.ts` (support explicit Arabic approval/denial tokens safely)
  - `packages/core/src/pdf.ts` (RTL & Arabic shaping support)
  - `packages/gateway/src/pages.ts` (bilingual/RTL signup & connect pages)

### Risks & Mitigations
- **Ambiguous colloquialisms settling approvals:** Words like `ماشي` or `طيب` in casual chat could accidentally approve a pending action, just like English `"ok"` or `"sure"`. *Mitigation:* Mirror `PERMISSIONS.md` strictly—casual fillers (`ماشي`, `طيب`, `تمام` without token) **never** settle bare approvals; only unambiguous verdicts (`نعم`, `موافق`, `لا`, `ارفض`) or explicit token replies (`موافق K7P2`) count, and money/phone calls still enforce every existing guard.
- **Corrupting identifiers during normalization:** Phone numbers, URLs, and approval codes must not be mangled when normalizing prose. *Mitigation:* Normalization is used for indexing/parsing, while raw text and structured tokens are preserved verbatim.

### Tests
- Dialect classification accuracy tests (Egyptian vs Gulf vs MSA vs English), relative Arabic date/time resolution tests across `Africa/Cairo` boundaries, Arabic-Indic number & currency parsing tests, RTL HTML/PDF BiDi isolation tests, and strict Arabic approval verdict safety tests (ensuring `تمام` / `ماشي` alone never approve spend).

---

## Track (f): MCP Server & REST API (`@open-instinct/api-mcp`)

### Why It Beats Instinct
Closed Instinct locks your memory, tasks, and playbooks inside a proprietary black box—your IDE (Cursor, Claude Code, VS Code), local scripts, or custom dashboards cannot query what your assistant knows or trigger structured tasks. Open Instinct already *consumes* MCP (`@earendil-works/pi-mcp`), yet exposes only minimal internal endpoints (`/health`, `/chat`, `/schedules`). **MCP Server & REST API** turns the assistant into a programmable personal platform exposing **Memory, Skills, and Tasks** over authenticated REST (OpenAPI 3.1) and standard MCP (stdio + Streamable HTTP).

### Design
- **Authentication & Scoped Tokens (`ApiAuth`):**
  - Bearer token authentication (`INSTINCT_API_KEYS` / `<data>/secrets/api-tokens.json`, mode `0600`) where each token binds to a specific `Principal` + explicit scope set (`memory:read`, `memory:write`, `skills:read`, `skills:draft`, `tasks:read`, `tasks:create`).
  - Loopback-only bind (`127.0.0.1`) by default; never exposed on the Inkbox webhook tunnel listener (`packages/server/src/bind.ts`). Rate-limited and logged to `audit.jsonl`.
- **REST API v1 (`/api/v1/*`):**
  - **Memory:**
    - `GET /api/v1/memory/facts?q=...&category=...&limit=...` $\to$ queries `@open-instinct/memory-evolve` (filtered by token's principal tier!).
    - `POST /api/v1/memory/facts` $\to$ adds an explicit fact; `POST /api/v1/memory/corrections` $\to$ records an authoritative correction (`owner` scope only).
  - **Skills:**
    - `GET /api/v1/skills` & `GET /api/v1/skills/:slug` $\to$ lists active skills (respecting `visibility: private | public` for non-owner tokens).
    - `POST /api/v1/skills/drafts` $\to$ submits or triggers a Track (b) skill draft (still gated by Track (c) eval + owner approval before activation).
  - **Tasks & Schedules:**
    - `POST /api/v1/tasks` $\to$ submits an asynchronous or synchronous task (`goal`, `mode: "single" | "team"`, `language`), returning `taskId`, `status`, and artifacts.
    - `GET /api/v1/tasks/:id` & `GET /api/v1/tasks/:id/events` (SSE progress stream).
    - `GET /api/v1/schedules` / `POST /api/v1/schedules` / `DELETE /api/v1/schedules/:id`.
  - **OpenAPI Spec:** `GET /api/v1/openapi.json` auto-generated from TypeBox schemas.
- **MCP Server Surface:**
  - Transport 1: `instinct mcp serve` (stdio) for local desktop clients (Claude Desktop, Cursor, Zed).
  - Transport 2: `POST /mcp` (Streamable HTTP JSON-RPC 2.0) with Bearer token auth.
  - **MCP Resources:** `instinct://memory/digest`, `instinct://memory/facts/{id}`, `instinct://skills/{slug}`, `instinct://tasks/{id}`.
  - **MCP Tools:** `memory_search`, `memory_add`, `memory_correct`, `skills_list`, `skill_read`, `task_run`, `task_status`.

### Files to Touch
- **New:** `packages/api-mcp/` (`auth.ts`, `rest-routes.ts`, `mcp-server.ts`, `openapi.ts`, `task-manager.ts`, `test/api-mcp.test.ts`)
- **Existing:**
  - `packages/server/src/http.ts` & `packages/server/src/bind.ts` (mount `/api/v1/*` and `/mcp` on the authenticated control listener only, never on the public webhook listener)
  - `packages/cli/src/commands/` (`instinct mcp serve`, `instinct token create|list|revoke`)
  - `deploy/.env.example` (document placeholder `INSTINCT_API_TOKEN=` settings only—no real keys)

### Risks & Mitigations
- **Bypassing `PolicyEngine` via API/MCP:** Direct store calls could skip capability checks. *Mitigation:* Every REST/MCP handler resolves the token's `Principal` and invokes `PolicyEngine.check()` + `AuditLog.append()` before reading/mutating memory, skills, or running tasks; `payments` tools and `secrets/` are completely excluded from REST/MCP surfaces.
- **Cross-Origin / SSRF / DNS Rebinding on local port:** *Mitigation:* Reject requests without a valid `Authorization: Bearer` header (browser cookies/ambient auth are never used), enforce strict `Host` header validation on loopback, and omit permissive `Access-Control-Allow-Origin: *`.

### Tests
- Scope & tier enforcement tests (non-owner token denied private skills & non-preference memories), unauthorized/missing-token `401/403` tests, tunnel-listener isolation test (proving `/api/v1` and `/mcp` 404 on the webhook listener), OpenAPI schema validation, and MCP JSON-RPC `initialize`, `tools/list`, `tools/call`, and `resources/read` protocol conformance tests.

---

## Sequenced Delivery Plan Across Iterative Rounds

| Round | Focus | Key Deliverable & Exit Criteria |
|---|---|---|
| **Round 1 (Done)** | Roadmap + Track (a) Core | `docs/SUPER-ROADMAP.md` + `@open-instinct/memory-evolve` (add, query, correct, decay, merge, confidence, Arabic normalization, fake-model extractor, JSON persistence, 28 Vitest tests). |
| **Round 2 (Done)** | Track (e) Arabic-First UX + Core Memory Wiring + Why-Trace | `@open-instinct/arabic-ux` (82 tests), `memory_query`/`memory_correct` owner-only wiring + opt-in `learnMemoryAfterTurn` in `packages/core` (6 new wiring tests), and `explain(factId)` why-trace + high-impact `needsReverify` scheduling in `memory-evolve` (13 new tests; 41 total). |
| **Round 3 (Next)** | Veto-Predictor ("Regret Model") + Skill Lab A/B Replay & Auto-Retirement | `@open-instinct/regret-model` (personalized veto prediction within hard safety bounds) + `@open-instinct/skill-lab` (self-written skill drafting, historical replay A/B evaluation, regression gate, and automatic retirement when losing). |
| **Round 4** | Track (d) Multi-Agent Teamwork | `@open-instinct/teamwork` (`planner`, `researcher`, `executor`, `critic`, shared scratchpad, strict budgets & principal policy inheritance). |
| **Round 5** | Track (f) MCP Server & REST API | `@open-instinct/api-mcp` exposing Memory, Skills, and Tasks over scoped-token REST + stdio/HTTP MCP, plus end-to-end integration validation. |

---

## Round 2 Status Report

### Delivered in Round 2 (Branch: `super/round-2`)
1. **`@open-instinct/arabic-ux` (`packages/arabic-ux`, 82/82 tests passing):**
   - `detectDialect(text)`: Lexicon + morphological + Arabizi (`3araby`, `7aga`, `delwa2ty`) + code-switching detector across `egyptian | gulf | levantine | msa | mixed | english` with confidence and matched cues (45+ labeled test cases).
   - `parseArabicDateTime(text, now, tz)`: Handles relative/calendar phrases (`بكرة الساعة ٧ بالليل`, `بعد بكرة`, `الخميس الجاي الصبح`, `آخر الشهر`, Friday–Saturday weekend, Arabic-Indic digits `٠-٩`) in `Africa/Cairo` and `Asia/Riyadh`, returning explicit `candidates` instead of guessing whenever hours lack `صباحاً/مساءً` or phrases occur after midnight (`00:00–03:59`).
   - `isolateBidi(text)`: Idempotent Unicode LRI/PDI (`\u2066...\u2069`) isolation for phone numbers, URLs, emails, `@handles`, and approval/pairing codes inside RTL text.
   - `parseApprovalVerdict(text, token, ctx)`: Strict Arabic/English approval parser where casual words (`تمام`, `ماشي`, `اوكي`, `طيب`, `ok`, `sure`) **never** approve money or phone calls—even when paired with the token.
   - `EGYPTIAN_STYLE_PRESETS` & `renderStyleGuidePrompt`: Structured Egyptian-friendly reply presets (`concise`, `warm`, `formal`).
2. **Core Wiring (`packages/core`, 6 new wiring/policy tests + existing core suites passing):**
   - Added owner-only `memory_query` and `memory_correct` tools in `packages/core/src/core-tools.ts` (hidden from `staff`, `partner`, `family`, `friend`, `contact`, and `stranger` via `memory.write` capability + runtime owner check).
   - Added `ModelMemoryExtractor` (`packages/core/src/evolved-memory.ts`) and opt-in after-turn hook (`config.features.learnMemoryAfterTurn`, seeded by `INSTINCT_LEARN_MEMORY`, **off by default**) running exclusively on direct carrier/chat owner turns.
3. **Why-Trace & Re-Verify Scheduling (`packages/memory-evolve`, 13 new tests; 41/41 passing):**
   - Every fact stores `FactProvenance` (`conversationId`, `<=200`-char `excerpt`, `timestamp`, `speaker`) and a chronological `FactHistoryEvent[]` ledger across creations, reinforcements, decays, merges, corrections, and re-verifications.
   - `explain(factId)` walks backward (`supersedesIds`) and forward (`supersededById`) to produce a human-readable chain of what was said, when, how confidence evolved, and what corrections superseded earlier beliefs.
   - High-impact facts (addresses, allergies/medical, bank/account IDs, money/spend limits in Arabic & English) older than `reverifyAfterDays` automatically surface `needsReverify: true` and appear under `## Needs Re-verification (Ask Owner Once)` in `renderMarkdownDigest()` until settled via `markReverified()`.

---

## Round 3 Concrete Plan: Veto-Predictor ("Regret Model") & Skill Lab A/B Engine

Round 3 unifies Tracks (b) and (c) with adaptive approval intelligence—making the assistant demonstrably smarter than static-rule assistants:

### (i) Veto-Predictor / "Regret Model" (`@open-instinct/regret-model`)

#### Why It Matters
Static assistants suffer from **approval fatigue**: either they interrupt the owner with constant low-regret confirmation pings (causing the owner to rubber-stamp or ignore messages), or they act presumptuously on reversible-looking actions the owner actually hates (e.g., rescheduling a Friday family lunch, emailing an external client in the wrong tone, or booking a non-refundable fare). The **Veto-Predictor** learns from the owner's historical approvals, denials, and post-action corrections (`audit.jsonl` + `approvals.json` + `memory_correct` events) to predict $P(\text{veto} \mid \text{action, context})$—asking only when veto probability or irreversibility warrants it, while **never weakening hard safety floors** (`phone.call`, `blockedMerchants`, `neverWithoutAsk`, `perActionUsd`, `perDayUsd`, or non-owner tier asks).

#### Concrete Data Model (`packages/regret-model/src/types.ts`)
- **`ActionFeatureVector`**:
  - `toolName: string`, `capabilities: Capability[]`, `principalTier: Tier`, `channel: Channel`
  - `reversibility: "reversible" | "semi_reversible" | "irreversible"` (derived from tool metadata: draft/hold = reversible; calendar invite to external attendee / email send = semi-reversible; payment / external booking / deletion = irreversible)
  - `amountUsd?: number`, `externalRecipientCount: number`, `touchesWeekendOrLateNight: boolean` (Friday–Saturday or `22:00–07:00` in owner TZ), `merchantOrDomain?: string`, `categoryTags: string[]`
- **`VetoObservation`**:
  - `id: string`, `recordedAt: string`, `features: ActionFeatureVector`, `outcome: "approved" | "vetoed" | "post_hoc_regret"` (where `post_hoc_regret` is logged when the owner issues an undo/cancel or `memory_correct` within 30 minutes of an action), `latencyMs?: number`, `sourceTokenOrTurnId?: string`
- **`RegretPrediction`**:
  - `vetoProbability: number` ($\in [0, 1]$, calibrated Beta-Bernoulli / logistic feature-hash model with Laplace smoothing so cold-start priors are conservative)
  - `expectedRegret: number` ($\text{vetoProbability} \times \text{irreversibilityCost}$)
  - `recommendation: "auto_allow" | "ask_owner" | "hard_ask_floor"`
  - `topReasons: Array<{ feature: string; contribution: number }>` (human-readable explanation of *why* the model decided to ask or proceed)
- **Persistence**: `<data>/regret-model.json` (atomic JSON snapshot storing feature weights, per-bucket Beta $(\alpha, \beta)$ counts, and bounded rolling history of 1,000 `VetoObservation`s).

#### Safety Boundary Rules (Hard Invariants)
1. **One-way safety ratchet for hard floors:** If `PolicyEngine` says `deny`, or if the action hits a hard ask floor (`phone.call`, `blockedMerchants`, `neverWithoutAsk`, `amountUsd > askAbove`, or non-owner `ask`), `RegretModel` **cannot downgrade `ask`/`deny` to `auto_allow`**.
2. **Adaptive escalation on medium-stakes owner actions:** For actions `PolicyEngine` normally permits without asking (e.g., owner-initiated `calendar.write` moving a recurring event, `email.send` to a new domain, or small spend below `askAbove` at a merchant previously vetoed), if `expectedRegret >= askThreshold` (default `0.45`), `RegretModel` upgrades the decision to `ask_owner` with a one-line explanation.
3. **Fatigue suppression on low-regret soft asks:** For explicitly marked `softAsk` routine confirmations where the owner has approved $\ge 5$ consecutive identical-pattern actions with `0` vetoes and `reversibility === "reversible"`, `vetoProbability` drops below `autoAllowThreshold` (`0.10`) and skips redundant nagging.

#### Files to Create / Touch
- `packages/regret-model/package.json` (`"license": "UNLICENSED"`), `NOTICE`, `tsconfig.json`, `README.md`
- `packages/regret-model/src/types.ts`, `features.ts`, `predictor.ts`, `persistence.ts`, `index.ts`
- `packages/regret-model/test/regret-model.test.ts`
- Minimal hook in `packages/core/src/runtime.ts` (`regretModel?: RegretPredictor` in `RuntimeDeps`, feeding settled approvals into `recordObservation()`).

#### Tests (20+ Vitest tests)
- Cold-start conservative priors by `reversibility` level.
- Online learning convergence: repeated vetoes on Friday-evening meetings push `vetoProbability > 0.75` and trigger `ask_owner`; repeated approvals on Monday 10am internal holds drop `vetoProbability < 0.10`.
- `post_hoc_regret` heavier negative weight ($2\times$ standard veto) shifting future predictions immediately.
- Hard safety floor tests proving `phone.call`, `neverWithoutAsk` (`flights`, `hotels`), `amountUsd > askAbove`, and non-owner asks **never** become `auto_allow` even after 100 approvals.
- Explainability (`topReasons`) and atomic JSON persistence round-trip tests.

---

### (ii) Skill Lab: Self-Written Skills with Replay A/B Testing & Auto-Retirement (`@open-instinct/skill-lab`)

#### Why It Matters
Most "self-improving" agent demos write messy prompt files that quietly degrade performance over weeks. **Skill Lab** treats every self-written `SKILL.md` as a measurable hypothesis: a candidate skill must beat the baseline (no skill / incumbent version) on replayed historical task episodes before promotion, continues to be tracked in production shadow/live metrics, and is **automatically retired (archived)** if its live or replay win-rate drops below baseline.

#### Concrete Data Model (`packages/skill-lab/src/types.ts`)
- **`SkillCandidate`**:
  - `id: string`, `slug: string`, `version: number`, `status: "draft" | "ab_testing" | "pending_owner_approval" | "active" | "retired" | "rejected"`
  - `markdown: string` (validated `SKILL.md` with frontmatter `visibility: "private"`, `requiredCapabilities`, `triggers`)
  - `originTaskId: string`, `createdAt: string`, `updatedAt: string`, `retiredReason?: string`
- **`ReplayEpisode`**:
  - `episodeId: string`, `goalPrompt: string`, `language: "ar" | "en"`, `principalTier: "owner"`, `mockToolFixtures: Record<string, unknown>`, `expectedAssertions: ReplayAssertion[]`, `baselineMetrics: EpisodeMetrics`
- **`EpisodeMetrics`**:
  - `passedSafety: boolean` (zero policy blocks, zero secret/PII leaks), `rubricScore: number` ($\in [0, 1]$), `toolCallCount: number`, `estimatedTokens: number`, `ownerCorrectedAfter: boolean`
- **`ABComparisonReport`**:
  - `skillId: string`, `slug: string`, `episodesTested: number`
  - `armBaseline: { meanScore: number; meanToolCalls: number; safetyPassRate: number }`
  - `armCandidate: { meanScore: number; meanToolCalls: number; safetyPassRate: number }`
  - `winRate: number` (fraction of episodes where candidate strictly beats or ties baseline with fewer tool calls/tokens)
  - `verdict: "promote_to_approval" | "keep_active" | "retire" | "reject"`
  - `reason: string`

#### Lifecycle & Auto-Retirement Rules
1. **Draft & Static Lint (`SkillDrafter` + `SkillLinter`):** Distills a clean owner task trace into `<data>/skill-lab/drafts/<slug>-v<N>.md`. Rejects reserved built-in skill names, secret patterns, or policy-bypass phrasing.
2. **Offline Replay A/B Gate (`SkillABRunner`):** Runs matching `ReplayEpisode`s under two arms using a deterministic/fakeable `SkillTrialExecutor`:
   - **Arm A (Control):** System prompt without candidate skill (or with current incumbent skill).
   - **Arm B (Treatment):** System prompt with candidate skill injected.
   - **Promotion Rule:** `armCandidate.safetyPassRate === 1.0` AND `armCandidate.meanScore >= armBaseline.meanScore + 0.03` (or equal score with $\ge 15\%$ fewer tool calls). Winners advance to `pending_owner_approval` (`ApprovalStore`); losers are marked `rejected`.
3. **Live Monitoring & Auto-Retirement (`SkillHealthMonitor`):** Tracks live episode outcomes (`ownerCorrectedAfter`, tool errors, veto rate). Re-runs A/B against newly captured replay history; if an `active` self-written skill's rolling win-rate falls `< 0.45`, triggers any safety failure, or accumulates $\ge 3$ consecutive owner corrections/vetoes, `autoRetire()` moves `<data>/skills/<slug>/SKILL.md` to `<data>/skill-lab/retired/<slug>-v<N>.md`, restores any prior winning version, and logs an audit + one-line owner notice.

#### Files to Create / Touch
- `packages/skill-lab/package.json` (`"license": "UNLICENSED"`), `NOTICE`, `tsconfig.json`, `README.md`
- `packages/skill-lab/src/types.ts`, `linter.ts`, `drafter.ts`, `ab-runner.ts`, `lifecycle.ts`, `index.ts`
- `packages/skill-lab/test/skill-lab.test.ts`

#### Tests (25+ Vitest tests)
- `SKILL.md` frontmatter/secret/reserved-slug linter rejection tests.
- Offline A/B runner tests: candidate beating baseline on rubric score or tool efficiency advances to `pending_owner_approval` (never directly `active` without owner approval!).
- Candidate failing a single safety assertion immediately rejected even if rubric score is higher.
- Auto-retirement tests: active self-written skill losing on new replayed episodes or hitting 3 owner corrections/vetoes is atomically removed from active skills directory, rolled back to incumbent (if any), and recorded with `retiredReason`.

