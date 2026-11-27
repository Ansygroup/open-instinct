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

## Delivery Summary Across Rounds 1–4b

| Round | Branch | Status | Delivered Packages & Capabilities |
| :--- | :--- | :--- | :--- |
| **Round 1** | `super/round-1` | **Done** | Initial 6-track roadmap + `@open-instinct/memory-evolve` (`add`, `query`, `correct`, `decay`, `merge`, confidence scoring, atomic JSON persistence, 28 tests). |
| **Round 2** | `super/round-2` | **Done** | `@open-instinct/arabic-ux` (82 tests), owner-only `memory_query`/`memory_correct` + opt-in `learnMemoryAfterTurn` in `@open-instinct/core`, and `explain(factId)` why-trace + high-impact `needsReverify` scheduling in `@open-instinct/memory-evolve` (41 tests). |
| **Round 3** | `super/round-3` | **Done** | Global English-first pivot: `@open-instinct/language-ux` (7 locale packs, 174 tests) + `@open-instinct/arabic-ux` thin re-export; strict multilingual `ApprovalStore.matchReply` wiring in `core`; `@open-instinct/agent-orchestra` + ADR 0001 (32 tests); `@open-instinct/tool-runtime` skeleton & mock adapters (21 tests); `tools/check-architecture.mjs` + `ARCHITECTURE-RULES.md` + ADR 0002 (6 tests). |
| **Round 4a** | `super/round-4a` | **Done** | Speed & parallelism (`@open-instinct/perf` + `bench/budgets.json` + `tools/check-bench.mjs`, 11 + 1 tests; 22x/80x hot-path speedup in `language-ux`); `@open-instinct/eval-harness` (replay, content-hash artifact store, significance-free A/B delta JSON/Markdown reports, 4 tests); `@open-instinct/voice-telephony` (strict-gated STT/TTS/VAD/telephony ports, `CallSession`, token-bound owner approval, caller ID, per-locale recording consent OFF by default, DNC, callee quiet hours, emergency & voice-payment blocks, redacted audit log, kill switch, fake-clock turn-taking & barge-in latency tests, 8 tests); `FakeDecisionModel` `TaskRouter` fallback & token-bound `PermissionBroker` in `@open-instinct/agent-orchestra` (36 tests total). |
| **Round 4b** | `super/round-4b` | **Local implementation; fixtures only** | Autonomous-default owner policy, outcome ledger and verifier, trust and message controls, replay veto prediction and skill A/B, loopback catalog, and web-console skeleton. |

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

## Round 4a Status Report (Completed on `super/round-4a`)

1. **`@open-instinct/perf` (`packages/perf`, 11/11 tests passing) + `bench/budgets.json` + `tools/check-bench.mjs` (1/1 test passing):**
   - **Parallel Execution & Partial Fan-Out (`src/parallel.ts`):** `ConcurrencyLimiter`, `runParallelTools` (concurrency cap, per-tool timeouts via `PerfClock`, parent `AbortSignal` propagation), and `fanOutPartial` (returns ordered partial successes alongside isolated branch failures/timeouts without losing completed work).
   - **Backpressure Streaming, TTL Cache & Speculative Prefetch (`src/stream-and-cache.ts`):** `BackpressureStream<T>` (bounded high-water mark pausing fast token/event producers until slow consumers drain), `TtlCache<K,V>` (TTL expiry + tag/key/predicate invalidation + LRU eviction for tool results, memory queries, and language detection), and `SpeculativePrefetcher<K,V>` (in-flight deduplication + abortable speculative warmups).
   - **Zero-Dependency Benchmark Runner & Gate (`src/bench.ts`, `bench/budgets.json`, `tools/check-bench.mjs`):** `BenchSuite` + `FakePerfClock` + `checkBenchBudgets` exiting non-zero whenever `mean` or `p95` exceeds `budget * (1 + tolerance)`.
   - **Measured Speedup Caught & Verified by `check-bench.mjs`:** Precomputing normalized cue patterns and locale approval lookup tables at module load in `packages/language-ux/src/engine.ts` cut `detectLanguage` mean latency from **`1.0856ms` -> `0.0488ms` (~22x faster)** and `parseApprovalVerdict` mean latency from **`0.8238ms` -> `0.0103ms` (~80x faster)** while keeping all 174 `language-ux` tests green.
   - **Measured Round 4a Benchmark Numbers (`node tools/check-bench.mjs` on Node `v20.20.2`):**

     | Metric | Measured Mean | Measured p50 | Measured p95 | Measured p99 | Throughput | Budget (`maxMeanMs` / `maxP95Ms`) |
     | :--- | ---: | ---: | ---: | ---: | ---: | ---: |
     | `perf.ttlCache.hit` | `0.0016ms` | `0.0011ms` | `0.0019ms` | `0.0061ms` | `611,355 ops/s` | `0.05ms` / `0.10ms` |
     | `perf.parallelTools.8x_concurrency4_overhead` | `0.3681ms` | `0.3401ms` | `0.4527ms` | `0.8172ms` | `2,717 ops/s` | `2.50ms` / `6.00ms` |
     | `perf.backpressureStream.256_tokens` | `0.2074ms` | `0.0527ms` | `0.2609ms` | `4.4325ms` | `4,822 ops/s` | `3.00ms` / `6.00ms` |
     | `languageUx.detectLanguage` | `0.0488ms` | `0.0446ms` | `0.0692ms` | `0.2051ms` | `20,510 ops/s` | `0.30ms` / `1.00ms` |
     | `languageUx.parseApprovalVerdict` | `0.0103ms` | `0.0076ms` | `0.0162ms` | `0.1106ms` | `97,541 ops/s` | `0.15ms` / `0.50ms` |
     | `orchestra.replayEventLog.200_events` | `0.1106ms` | `0.1016ms` | `0.1412ms` | `0.3201ms` | `9,038 ops/s` | `1.50ms` / `4.00ms` |

2. **`@open-instinct/eval-harness` (`packages/eval-harness`, 4/4 tests passing):**
   - **Content-Addressable Artifact Store (`ContentHashArtifactStore`, `externalizeEventArtifacts`, `hydrateEventArtifacts`):** Solves event-log bloat by moving oversized HTML/tool/output payloads (`> maxInlineBytes`) out of `OrchestraEvent` entries into deduplicated `sha256:...` blobs with compact previews.
   - **Replay Scoring & Significance-Free A/B Comparison (`evaluateEpisode`, `evaluateSuite`, `compareRunsAB`):** Replays `OrchestraEventLog` runs via `replayEventLog`, evaluates composable deterministic `Checkers` (`completedStatus`, `outputIncludes`, `requiredToolsCalled`, `forbiddenToolNeverCalled`, `maxWallTimeMs`, `maxCostUsd`, `scratchpadEquals`), and emits JSON & Markdown suite and A/B delta reports (`promote_candidate`, `reject_safety_regression`, `keep_baseline`).

3. **`@open-instinct/voice-telephony` (`packages/voice-telephony`, 8/8 tests passing, all fakes only):**
   - **Hexagonal Ports & Deterministic Fakes:** `SttPort`, `TtsPort`, `VadPort`, `TelephonyPort`, `VoiceClock`, and in-memory `FakeSttAdapter`, `FakeTtsAdapter`, `FakeVadAdapter`, `FakeTelephonyAdapter`, and `FakeVoiceClock`.
   - **Non-Bypassable Policy Gate & `CallSession` State Machine:** Token-bound owner approval via `@open-instinct/language-ux` `parseApprovalVerdict(..., { involvesCall: true })` (casual acknowledgments never approve; single-use replay-protected tokens), caller ID announcement at call start across all 7 locales, recording **OFF by default** with per-locale disclosure and explicit callee consent required when requested, DNC list, callee-timezone quiet hours (`21:00`–`08:00` local), emergency short-code blocking (`911`, `112`, `999`, `122`, `123`, `180`, `190`, etc.), zero voice payments (`checkNoVoicePayment`), per-call USD & duration caps, PII-redacted `RedactedVoiceAuditLog`, and instant global `VoiceKillSwitch`.
   - **Measured Fake-Clock Voice Latency Budgets:** Simulated speech-end-to-first-audio turn-taking latency measured at **`185ms`** (`<= 350ms` budget) and VAD barge-in playback stop measured at **`2ms`** (`<= 50ms` budget, cancelling remaining TTS chunks after chunk 1).

4. **Routing & Approvals Enhancements in `@open-instinct/agent-orchestra` (`packages/agent-orchestra`, 36/36 tests passing):**
   - **`TaskRouter.decideWithModel` + `FakeDecisionModel`:** Fast lightweight routing with configurable timeout, confidence floor, and known-agent validation, falling back deterministically to `leadAgentId` on `model_timeout`, `model_error`, `low_confidence`, or `invalid_agent`.
   - **`PermissionBroker`:** Turns risky actions into SHA-256 payload-bound, single-use token allow/deny request objects (`PermissionRequestRecord`) verified via `language-ux` `parseApprovalVerdict`, denying casual replies, token replays, tampered execution payloads, and expired TTL timeouts.

---

## Round 4b Status (`super/round-4b`)

| Item | Delivered and verified locally | Commit |
| :--- | :--- | :--- |
| 0 | Typed owner policy wired into voice, tool runtime, and `PermissionBroker`; autonomous defaults in the new layer, with overrides, scoped expiry/revocation and an audit trail. Ledger and verification settings stay on. See [Owner policy](./OWNER-POLICY.md). Upstream core defaults and payment paths are unchanged. | `7c6e843` |
| 1 | In-memory task lifecycle with `done`/`blocked`/`failed`, owner/due/evidence records, polled wakes and overdue sweep, fast acknowledgment and single-report consumption. | `141bde9` |
| 2 | `owner-said` / `source-says` / `guess` claims, source links for current facts, evidence and deliverable checks on the verified close path, and weak-spot reports. | `f24bf0d` |
| 3 | Scoped standing grants, per-person assistant trust, dated and sourced corrections, one-question conflict handling and recommendation-driven escalation. | `2c2a411` |
| 4 | Ping admission, batching and timezone-aware quiet hours, held anticipatory work, retry budget with one safe fallback, and background-first cost admission. | `793af4e` |
| 5 | Explainable replay-trained veto score with owner-configurable hard floors off by default; paired skill replay with deltas and a recommendation that cannot promote on its own. | `651c1dc` |
| 6 | Read-only REST and MCP tool catalog adapter bound to `127.0.0.1` when explicitly started, exercised with a mock bearer and in-memory transport. Dependency-free console with chat, agent relationships, timeline, memory why-trace, inbox and locale switching over a fixture port. | `2068de3` |

**Package checks:** `owner-policy` 8, `outcome-ledger` 5, `agent-orchestra` 41, `voice-telephony` 9, `tool-runtime` 23, `regret-model` 2, `skill-lab` 3, `api-mcp` 3, `web-console` 5 (99 total, across sequential package runs). Round 4a accepted baselines not repeated here: `perf` 11, `language-ux` 174, `eval-harness` 4, benchmark and architecture unit tests 7. The architecture CLI checked 28 packages, 183 source files and 145 workspace edges against 8 rules with no violations.

**Benchmark snapshot:** `node tools/check-bench.mjs` on Node `20.20.2`; all 13 within budget. Values are local fixture timings, not external latency or throughput.

| Package / workload | Mean (ms) | p95 (ms) |
| :--- | ---: | ---: |
| `perf`: TTL cache hit | 0.0014 | 0.0022 |
| `perf`: 8 fake tasks at concurrency 4, scheduling overhead | 0.4733 | 0.9074 |
| `perf`: 256-token backpressure stream | 0.2385 | 0.3255 |
| `language-ux`: detect language | 0.0513 | 0.0699 |
| `language-ux`: parse approval verdict | 0.0118 | 0.0242 |
| `agent-orchestra`: event replay (~200 events) | 0.1174 | 0.1575 |
| `agent-orchestra`: message admission | 0.0011 | 0.0020 |
| `owner-policy`: evaluate 20 scoped rules | 0.0023 | 0.0029 |
| `outcome-ledger`: verify and close | 0.0198 | 0.0225 |
| `regret-model`: predict after 100 training rows | 0.0060 | 0.0072 |
| `skill-lab`: compare 10 paired replays | 0.1738 | 0.4420 |
| `api-mcp`: list 20 fixtures in memory | 0.0299 | 0.0465 |
| `web-console`: render HTML for 20 agents | 0.0221 | 0.0373 |

**Limits:** These are local building blocks, not evidence of end-to-end enforcement. The application must own wake polling, dispatch timing (including when to flush digests) and owner authentication. The verifier checks provided claims and evidence, not the truth or completeness of untagged prose; the low-level ledger close is still exposed. Registries, proposals and ledger are in memory. Skill replay scores supplied runs; the veto score is heuristic, not calibrated on real owners. The console is fixture-backed, with no live agent transport; the catalog is list-only with a placeholder token and was not socket-tested. The sandbox's Node 20 is below the upstream Node 22.19 minimum. No real calls, keys, tool actions, push, or deployment were involved.

## Round 5 Plan

1. **Integrate lifecycle and policy first.** Add durable policy/ledger/audit storage, restart-safe wake processing, single-completion delivery and a mandatory verified completion path in the application. Bind authenticated owner decisions to the exact permission or skill proposal and rerun on the supported Node runtime.
2. **Add real adapters behind the existing ports.** Start with isolated, read-only integrations and an observed console event feed. Contract-test timeouts, cancellation, redaction, idempotency and error handling before considering any write, command execution or telephony adapter. Verify MCP compatibility and production authentication separately from the placeholder fixture.
3. **Integrate a real model in shadow mode.** Exercise real outputs against fake actions first; compare routing, provenance and advisory veto scores with the deterministic baseline. Keep promotion an explicit owner action.
4. **Run a live eval on consented real tasks.** Begin with a small read-only cohort and matched baseline/candidate runs. Measure verified completion, false vetoes, incorrect provenance, p95 latency, cost, and follow-up delivery. Keep side-effecting adapters out of the cohort until the owner explicitly authorizes the next phase and the results support it.

---

## Prior Art and Ideas

All packages in this repository are authored from scratch in clean TypeScript (**zero code copied** from external projects). Strictly copyleft/GPL or unclear-license voice/SIP stacks (`OHF-Voice/piper1-gpl`, `pjsip/pjproject`, `asterisk/asterisk`, `signalwire/freeswitch`) are **explicitly excluded** and never depended upon or copied.

| Project | Repository URL | License | Ideas & Architectural Patterns Adapted |
| :--- | :--- | :--- | :--- |
| **Mem0** | `https://github.com/mem0ai/mem0` | Apache-2.0 | Hybrid fact extraction, deduplication/consolidation lifecycle, and scored preference retrieval in `@open-instinct/memory-evolve`. |
| **Letta (MemGPT)** | `https://github.com/letta-ai/letta` | Apache-2.0 | Explicit self-editing memory tools (`memory_query`, `memory_correct`), tiered memory digests, and provenance auditability. |
| **OpenHands** | `https://github.com/All-Hands-AI/OpenHands` | MIT | Append-only action/observation event stream (`OrchestraEventLog`) as the single source of truth for state projection, replay, and evaluation (ADR 0001). |
| **LangGraph.js** | `https://github.com/langchain-ai/langgraphjs` | MIT | Serializable step checkpoints (`OrchestraCheckpoint`), deterministic resume, typed shared state channels (`TypedScratchpad`), and parallel fan-out/join reducers. |
| **OpenAI Agents JS** | `https://github.com/openai/openai-agents-js` | MIT | First-class agent handoffs, parallel input/output tripwire guardrails racing alongside model generation, and hierarchical tracing spans. |
| **CrewAI** | `https://github.com/crewAIInc/crewAI` | MIT | Declarative role-based agent decomposition (`planner`, `researcher`, `executor`, `critic`) with explicit tool and delegation boundaries. |
| **OpenMausBot** | `https://github.com/milind-soni/OpenMausBot` | Apache-2.0 | Fast lightweight decision-model task routing with deterministic lead-agent fallback (`TaskRouter.decideWithModel`) and structured token-bound allow/deny permission brokering (`PermissionBroker`). |
| **Playwright MCP** | `https://github.com/microsoft/playwright-mcp` | Apache-2.0 | Accessibility-snapshot tree representation with compact element refs (`@e1`, `@e2`) instead of brittle raw CSS/XPath selectors or pixel screenshots in `BrowserPort`. |
| **Stagehand** | `https://github.com/browserbase/stagehand` | MIT | Deterministic action caching by semantic key and automatic self-healing re-snapshot recovery when DOM mutations invalidate element refs (`MockBrowserAdapter`). |
| **Browser Use** | `https://github.com/browser-use/browser-use` | MIT | Indexed interactive element extraction and compact stateful observation loops for agentic web navigation. |
| **Goose** | `https://github.com/block/goose` | Apache-2.0 | Clean capability/extension port boundaries (`BrowserPort`, `ExecPort`, `ToolSpec`), risk-tiered execution gates, and MCP-native extensibility (ADR 0002). |
| **whisper.cpp** | `https://github.com/ggml-org/whisper.cpp` | MIT | Chunked utterance transcription boundary and latency accounting in `SttPort` (`@open-instinct/voice-telephony`). |
| **faster-whisper** | `https://github.com/SYSTRAN/faster-whisper` | MIT | Segment-level confidence and locale-hinted speech recognition interface design in `SttPort`. |
| **Vosk API** | `https://github.com/alphacep/vosk-api` | Apache-2.0 | Lightweight offline-capable streaming recognizer port semantics for `SttPort`. |
| **Silero VAD** | `https://github.com/snakers4/silero-vad` | MIT | Frame-level speech probability & `speech_started`/`speech_ended` edge transitions driving instant barge-in in `VadPort`. |
| **Kokoro TTS** | `https://github.com/hexgrad/kokoro` | Apache-2.0 | Low-latency chunked `AsyncIterable` speech synthesis stream cancellation on `AbortSignal` in `TtsPort`. |
| **Pipecat** | `https://github.com/pipecat-ai/pipecat` | BSD-2-Clause | Real-time voice turn-taking pipeline framing and immediate barge-in playback interruption in `CallSession`. |
| **LiveKit Agents & SIP** | `https://github.com/livekit/agents` & `https://github.com/livekit/sip` | Apache-2.0 | Clean separation between conversational `CallSession` state machines and underlying SIP/telephony call-leg adapters (`TelephonyPort`). |
| **drachtio-server** | `https://github.com/drachtio/drachtio-server` | MIT | Programmable SIP signaling control-plane separation informing `TelephonyPort`. |
| **jambonz** | `https://github.com/jambonz` | MIT | Voice verb / call-leg lifecycle decoupling (`dial`, `playAudioChunk`, `stopPlayback`, `setRecording`, `hangup`) in `TelephonyPort`. |
| **dependency-cruiser** | `https://github.com/sverweij/dependency-cruiser` | MIT | Declarative forbidden-import architecture rules represented purely as data and verified statically across workspace packages (`tools/check-architecture.mjs`). |
| **xyflow (React Flow)** | `https://github.com/xyflow/xyflow` | MIT | Graph visualization inspiration; the Round 4b console renders lightweight parent/child relationships without xyflow. |
| **tinybench** | `https://github.com/tinylibs/tinybench` | MIT | Statistical micro-benchmarking and percentile latency budget enforcement implemented in `@open-instinct/perf` and `tools/check-bench.mjs`. |
| **DSPy** | `https://github.com/stanfordnlp/dspy` | MIT | Evaluate program/skill variants and recommend improvements. |
| **Inspect AI** | `https://github.com/UKGovernmentBEIS/inspect_ai` | MIT | Explicit evaluation tasks and scorers over paired runs. |
| **Graphiti** | `https://github.com/getzep/graphiti` | Apache-2.0 | Temporal memory, changed preferences and source history. |
| **Temporal** | `https://github.com/temporalio/temporal` | MIT | Durable execution, wake/retry semantics and recovery design. |
| **Cline** | `https://github.com/cline/cline` | Apache-2.0 | Action-specific owner approvals and decision visibility. |
| **Continue** | `https://github.com/continuedev/continue` | Apache-2.0 | Approval UX and comparing workflow configurations. |
| **Open Interpreter** | `https://github.com/OpenInterpreter/open-interpreter` | Apache-2.0 (Round 4b reference) | Preview of proposed actions and explicit owner decisions. |
| **Langfuse** | `https://github.com/langfuse/langfuse` | NOASSERTION / not verified for reuse | **Ideas only:** traces and score views; no dependency or copied code. |
| **LiteLLM** | `https://github.com/BerriAI/litellm` | NOASSERTION / not verified for reuse | **Ideas only:** usage and cost accounting; no dependency or copied code. |
| **MCP servers** | `https://github.com/modelcontextprotocol/servers` | NOASSERTION / not verified for reuse | **Ideas only:** local tool metadata discovery; no dependency or copied code. |

License labels for the added references are Round 4b attribution notes, not clearance for reuse; recheck the license at an exact revision before adopting any code. No code was copied and none of these projects were added as dependencies.
