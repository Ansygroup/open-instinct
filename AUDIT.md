# Open Instinct Super: Round 9 baseline audit (Round 10 updates)

**Baseline:** accepted Round 8, `e4d9bf3`. File lines refer to that revision, even after a fix moves them. Scope is the Super layer and its boundaries with the upstream workspace, not an exhaustive review of every upstream integration. Severity reflects reachable impact and prerequisites, not a count of hypothetical exploits. No critical remotely reachable defect was established in the fixture configuration. Effort is approximate engineering time, including regression tests.

## Architecture

| ID | Severity | Evidence at baseline | Impact | Proposed fix | Effort |
| --- | --- | --- | --- | --- | --- |
| A01 | High | `packages/agent-orchestra/src/event-stream.ts:47–61` stores an event, hands the same object to listeners and returns the backing array. | An observer or caller can rewrite recorded evidence or ordering; TypeScript readonly does not protect the running object. | Copy at input/listener/return/snapshot boundaries, isolate observer exceptions, and deep-copy projected span attributes. **Fixed R9: `bd7373d`.** Regression `pnpm --reporter=silent --filter @open-instinct/agent-orchestra test event-integrity.test.ts`: baseline 2 failures (observer exception and `__proto__` data loss); fixed 2 passed. | 0.5 day |
| A09 | Medium | `packages/super-cli/src/index.ts` previously held a launcher lock alongside the journal lock, replayed writable state twice, and cloned/scanned the full audit history on repeated console polls. | Confusing recovery ownership; poll and startup work grow with history, despite unchanged-response ETags. | **Fixed R10: `83e0a20`.** Server and writable one-shot commands hold the existing `.journal-writer` lease; state opening shares one replay with ledger/policy restoration; decision projections are cached until the O(1) audit count changes. New state-load regression tests: 3/3; `@open-instinct/super-cli`: 6/6, build/typecheck pass. Stable 1,000-row startup benchmark mean/p95 improved from 6.7890/8.4370 ms to 3.5194/4.4238 ms (n=12 each; −48.2%/−47.6%). | 2–3 days |

## Code quality

| ID | Severity | Evidence at baseline | Impact | Proposed fix | Effort |
| --- | --- | --- | --- | --- | --- |
| A04 | High | `packages/perf/src/parallel.ts` originally signaled timeouts but could accept late results or wait indefinitely for noncooperative callbacks. | Late results can be consumed as valid. A wedged in-process callback can still stall the batch. | **Late-result/cancellation fix R9: `9f63294`; hard worker termination R10: `3b305ec`.** Module-backed tasks now execute in a disposable worker thread, which is terminated on timeout or parent abort; fake echo and hung-worker tests verify result delivery and `Worker.terminate()`. `@open-instinct/perf`: 16/16 tests, build/typecheck pass; isolated-worker echo benchmark mean/p95 28.2604/30.3149 ms. Residual: callback-form tasks remain cooperative and may retain a slot if they never settle; worker threads are not an OS, filesystem, or network sandbox. | 0.5 day now; 2–4 days for integration/isolation |
| A11 | Low | `git grep -nE '\b(TODO\|FIXME\|HACK\|XXX)\b' -- '*.ts' '*.mjs'` returned no matches; Round 8 already ran unused-symbol checks for Super packages. `packages/http-adapters/src/index.ts:111–134` has loose JSON casts and inconsistent null handling. | No marker count can establish code quality; malformed replies can produce generic TypeErrors instead of field errors. | Parse unknown replies with explicit object/field checks; keep reusable validation near boundaries. | 1 day |

## Security

| ID | Severity | Evidence at baseline | Impact | Proposed fix | Effort |
| --- | --- | --- | --- | --- | --- |
| A02 | High | `packages/outcome-ledger/src/idempotent-receiver.ts:63–78` checks loopback, Host, Origin, method and key, but not caller identity; accepted requests write through to the ledger at lines 40–47. | Another local process can record fixture effects or claim receipt keys. The reference receiver must not teach that loopback equals authentication. | Require an explicit 16–512 printable-ASCII bearer at server and client, compare before reading the body, and fail closed without a default token. **Fixed R9: `ddb5fee`.** `pnpm --reporter=silent --filter @open-instinct/outcome-ledger test idempotency.test.ts`: baseline 1 failure (unauthenticated POST returned 201, expected 401); fixed 3 passed. | 0.5 day |
| A03 | High | `packages/eval-harness/src/live-eval-safety.ts:65–79,101–108` includes reservations in admission but not in periodic budget checks. | An owner can lower the ceiling while work is in flight and get no cancellation, even after `tick()`. Nothing currently calls a live provider. | Use the reserved-plus-spent invariant on admission and tick and abort active work when the lowered ceiling is exceeded. **Fixed R9: `d924cd5`.** `pnpm --reporter=silent --filter @open-instinct/eval-harness test live-eval-safety.test.ts`: baseline 1 failure (no `budget` stop reason); fixed 6 passed. | 0.5 day |
| A05 | High | R9 exact-origin approval prevented accidental endpoint drift, but a hostname could still resolve to private space or change between validation and connection. | A compromised/misconfigured public destination or OS-level route can still exfiltrate request bodies and bearer tokens. | **Origin approval R9: `e26258e`; egress allowlist and DNS pinning R10: `e7fbf7c`.** Remote HTTPS requires both exact per-adapter `_APPROVED_ORIGIN` and `OI_EGRESS_ALLOWLIST`; all DNS answers are checked against the public-address policy and the selected address is pinned into the TLS lookup while hostname/SNI validation remains intact. Explicit HTTP loopback is retained for fixtures. `@open-instinct/http-adapters`: 7/7 tests, build/typecheck pass; the new DNS and transport tests use fakes, and no external request was made. Residual: owner-approved malicious public origins and OS/network-layer routing are outside this adapter guard. | 0.5 day now; 2–3 days for deployment egress controls |
| A12 | Medium | `packages/plugin-skills/src/index.ts:67–75,91–97` uses fixed filenames and `O_NOFOLLOW` for final path components. `packages/outcome-ledger/src/journal.ts:46–73,143–149` validates generated names and hashes but reads from a locally trusted state directory. | No request-controlled path traversal found in this scope. An untrusted local directory or parent can still affect file resolution and availability; hashes are not permissions or authentication. | Check owner directory permissions and filesystem assumptions; add symlink and interrupted-write cases to recovery validation. | 1–2 days |
| A13 | Medium | `packages/web-console/src/index.ts:16–41` escapes rendered text and attributes; launcher CSP at `packages/super-cli/src/index.ts:20–23`. `packages/web-console/src/api-port.ts:6–15,85–91` validates row counts after unbounded `response.json()` and spreads unknown fields. | No HTML injection found in reviewed output. A malformed or very large local response can still consume memory or produce misleading UI. | Bound bytes before parsing, project known fields only, validate action kinds, and retain the escaping regression. | 1 day |

## Performance

| ID | Severity | Evidence at baseline | Impact | Proposed fix | Effort |
| --- | --- | --- | --- | --- | --- |
| A08 | Medium | The accepted baseline retained all event history, with unbounded pending producer/consumer and limiter waiters. | Long runs and bursts could retain unbounded memory despite item-buffer limits. | **Fixed R10: `e4c6e73`.** Event logs retain a bounded recent window while preserving sequence numbers and a truncation indicator; stream consumers/producers and limiter waiters have explicit caps. Bounded-memory and waiter regressions pass. `@open-instinct/agent-orchestra`: 47/47 tests; current `@open-instinct/perf`: 16/16. Latest benchmark mean/p95: bounded event append 3.8860/4.3376 ms; stream waiter cap 0.8727/0.9219 ms; limiter waiter cap 0.5928/0.5959 ms. | 2–3 days |

The baseline benchmark passed all 30 rules on Node 20.20.2, with full journal replay mean/p95 0.4398/0.5083 ms and unchanged console refresh 0.0432/0.0921 ms. These are fixture timings, not service SLOs, browser latency, RSS peaks, or cold-disk guarantees.

## Testing realism

| ID | Severity | Evidence | Impact | Proposed fix | Effort |
| --- | --- | --- | --- | --- | --- |
| A07 | High | `node tools/check-node.mjs --strict` exits 1 on Node 20.20.2 (required Node >=22.19.0); `tools/check-round-6.mjs` stops there. Browser search returned no executable. `packages/web-console/test/dom.test.ts` is a shim. `packages/http-adapters/test/adapters.test.ts` uses a wall-clock stalled-body test. | No supported-runtime/browser evidence; a shim cannot prove keyboard, focus tree, visual layout, RTL or screen-reader behavior. A wall-clock timeout can be flaky under load even when its assertion is valid. | Run owner gate on supported Node and a real browser; separate controlled deadline tests from a small real loopback smoke. | 1–2 days |
| A16 | Medium | Root test previously depended on already-present workspace `dist` outputs and suppressed child failure detail. | Clean workspaces could fail collection; package and aggregate test counts were unclear. | **Fixed R10: `1b3f6fd`.** Root `test` first runs `tools/ensure-workspace-build.mjs`, then the JSON-reporting aggregate runner prints per-package and total test/suite counts. Regression `root-test-script.test.ts`: 1/1. The single full run during A16 validation on unsupported Node 20.20.2 reported **1,569/1,571 passed, 1 failed, 1 pending; 439/448 suites passed; 2/31 package commands failed**. Failures include Node-version-sensitive `globSync` collection and a separate CLI skill assertion; the full suite remains non-green and was not rerun. | 0.5–1 day |

Reviewed representative tests for actual assertions: console fixture tests check action payloads/escaping; HTTP tests check results, call counts and cancellation; journal tests check replay/corruption behavior. This is not a proof all tests assert meaningful behavior. Fakes and loopback can prove local contracts; they do not prove provider billing, real messages or calls, TLS/DNS routing in production, durable external idempotency, host power-loss behavior, real model quality or real browser usability.

**Round 9 test counts:** the seven changed packages passed 116/116 tests across 23 files (46 agent-orchestra, 24 outcome-ledger, 12 eval-harness, 13 perf, 6 http-adapters, 13 web-console, 2 super-cli). The separate Ample diagnostic after building core passed 25/25 across 2 files. These historical results are on unsupported Node 20.20.2.

**Round 10 focused validation:** `@open-instinct/agent-orchestra` 47/47; `@open-instinct/perf` 16/16; `@open-instinct/outcome-ledger` 25/25; `@open-instinct/super-cli` 6/6; `@open-instinct/http-adapters` 7/7; `@open-instinct/web-console` 15/15. Total: **116/116 across the six touched packages**; package builds/typechecks passed for the modified TypeScript packages. The A16 root-script regression passed 1/1, and `tools/ensure-workspace-build.mjs` reported current outputs. The one full-suite run during A16 validation reported **1,569/1,571 tests passed, 1 failed, 1 pending; 439/448 suites passed; 2/31 package commands failed** on unsupported Node 20.20.2. The full suite is not green and was not rerun. Latest `node tools/check-bench.mjs` passed all 35 metrics. These fixture results do not meet the strict supported-Node/browser acceptance gate.

## UX and console design

| ID | Severity | Evidence at baseline | Impact | Proposed fix | Effort |
| --- | --- | --- | --- | --- | --- |
| A06 | Medium | `packages/web-console/src/index.ts` replaces focused DOM on polls; a focused chat Send control was not among the restored controls. | Keyboard users could lose their place; a blank view could mean loading, empty or disconnected. | Inbox-first hierarchy, explicit polling states, target-specific names and action-status feedback were addressed in **R9: `0b4c62f`**. **R10 console review: `c2f0756`** now restores focus to Send as well as inputs, locale and decisions, and bidi-isolates dynamic user content in chat, graph, timeline, memory and inbox. Polling state and inbox-first ordering were rechecked. `@open-instinct/web-console`: 15/15 tests, build/typecheck pass. No real browser was available; layout, screen-reader behavior and visual RTL remain unverified. | 1–2 days |
| A14 | Medium | The console shell still exposes English/Spanish only; no Arabic shell, full ledger explorer or verified responsive browser layout. | Arabic user content could visually reorder adjacent Latin/number text. | **R9 partial: `0b4c62f`; R10 content isolation: `c2f0756`.** Dynamic user text is now bidi-isolated across the owner-visible panels and target buttons use automatic direction. The UI itself remains English/Spanish; validate RTL/responsiveness in a real browser and design an owner-led evidence view in a later round. | 2–4 days |

## Docs

| ID | Severity | Evidence at baseline | Impact | Proposed fix | Effort |
| --- | --- | --- | --- | --- | --- |
| A15 | Low | `node tools/build-docs-site.mjs --check`: 17 pages, 110 links, broken-link fixture rejected. `docs/OWNER-RUN-GUIDE.md` points to the gate still named `check-round-6`. | Links passing does not prove that onboarding instructions match the exported environment. Historic gate name and multiple handoff docs confuse ownership. | Keep one owner entry point and clarify current readiness and historical gate labels. | 0.5 day |

## Release and ops

| ID | Severity | Evidence at baseline | Impact | Proposed fix | Effort |
| --- | --- | --- | --- | --- | --- |
| A10 | High | Fast snapshot replay skips historical payloads; a full replay previously checked segments but skipped stored snapshot checksums. Sync/hard-link behavior remains filesystem-specific; the local export still needs a clean-machine rehearsal. | A valid checkpoint is not evidence of intact older segments or snapshots; the local drill does not establish target-filesystem power-loss recovery or a reproducible dependency setup. | **Full snapshot checksum verification and temporary restore drill fixed R10: `9c1924d`.** `replay({ full: true })` now validates every stored snapshot and every committed segment. New regression failed before the fix by corrupting a non-latest checkpoint; after, `@open-instinct/outcome-ledger` passed 25/25, build/typecheck passed, and `node tools/recovery-drill.mjs` passed using temporary copies while leaving the source untouched. Residual: no target filesystem/power-loss rehearsal and no offline dependency-cache proof. | 2–3 days |

## TOP 10 FLAWS

*Risk order is the Round 8 baseline used to choose the Round 9 fixes; statuses below reflect Round 10. A16 was a newly observed test-execution blocker and was not part of that baseline ranking.*

| Rank | ID | Flaw | Plan |
| ---: | --- | --- | --- |
| 1 | A01 | Mutable append-only event evidence | Fixed R9 `bd7373d` |
| 2 | A02 | Loopback write receiver lacks authentication | Fixed R9 `ddb5fee` |
| 3 | A03 | Lowered evaluation budget ignores in-flight reservations | Fixed R9 `d924cd5` |
| 4 | A04 | Timed-out work can report success; hung work can hold its slot | R9 late-result fix `9f63294`; R10 worker termination `3b305ec` for module-backed tasks; inline callbacks remain cooperative |
| 5 | A05 | HTTP endpoint alone chooses where bearer and input go | R9 origin approval `e26258e`; R10 origin allowlist/DNS pinning `e7fbf7c`; OS egress remains deployment-owned |
| 6 | A07 | Unsupported runtime and no real browser evidence | Still open: supported Node >=22.19.0 and real-browser/AT verification |
| 7 | A10 | Backup, storage, and offline release evidence incomplete | Full checksums/temp restore fixed R10 `9c1924d`; Round 11 target-filesystem and offline release rehearsal |
| 8 | A06 | Polling removes focus and hides what the owner needs to decide | R9 `0b4c62f`; R10 focus/state/RTL review `c2f0756`; real-browser validation remains |
| 9 | A08 | Event and waiter retention lack production caps | Fixed R10 `e4c6e73` with bounded windows/queues and regression budgets |
| 10 | A09 | Two lock layers and repeated startup/poll scans | Fixed R10 `83e0a20`; mean/p95 state-load improvement measured on 1,000 audit rows |

**Fix plan and Round 10 commits:** R9 commits remain `bd7373d`, `ddb5fee`, `d924cd5`, `9f63294`, `e26258e`, and console `0b4c62f`. R10 Part A commits: A16 `1b3f6fd`; A08 `e4c6e73`; A09 `83e0a20`; A10 `9c1924d`; A04 `3b305ec`; A05 `e7fbf7c`; console review `c2f0756`. Part A is implemented with local fixtures and fake transports; the full suite/runtime/browser limitations and the scoped residual risks above remain. Round 10 Part B will add the requested catalog, runtime tools, skills, memory evolution, trace UI, fake voice turn-taking and research evidence. Next-round recommendation: validate on Node >=22.19.0 with a real browser, rehearse recovery on the intended filesystem and clean-machine export, and integrate production tool execution through isolated modules. No live provider was contacted; no credentials were added or defaults/gates changed.
