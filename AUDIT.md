# Open Instinct Super: Round 9 critical audit

**Baseline:** accepted Round 8, `e4d9bf3`. File lines refer to that revision, even after a fix moves them. Scope is the Super layer and its boundaries with the upstream workspace, not an exhaustive review of every upstream integration. Severity reflects reachable impact and prerequisites, not a count of hypothetical exploits. No critical remotely reachable defect was established in the fixture configuration. Effort is approximate engineering time, including regression tests.

## Architecture

| ID | Severity | Evidence at baseline | Impact | Proposed fix | Effort |
| --- | --- | --- | --- | --- | --- |
| A01 | High | `packages/agent-orchestra/src/event-stream.ts:47–61` stores an event, hands the same object to listeners and returns the backing array. | An observer or caller can rewrite recorded evidence or ordering; TypeScript readonly does not protect the running object. | Copy at public boundaries; isolate failing observers from the append. | 0.5 day |
| A09 | Medium | `packages/super-cli/src/index.ts:43–56,85–95` takes its own launcher lock, then opens a journal with a separate writer lock; replays twice and copies/scans audit records multiple times per poll. | Confusing recovery ownership; poll and startup work grow with history, despite unchanged-response ETags. | Clarify lock ownership first, then share a verified startup read and add a bounded decision projection. | 2–3 days |

## Code quality

| ID | Severity | Evidence at baseline | Impact | Proposed fix | Effort |
| --- | --- | --- | --- | --- | --- |
| A04 | High | `packages/perf/src/parallel.ts:302–342` signals a timeout but returns `ok` if a noncooperative task resolves later; it also awaits that task indefinitely if it never settles. | Late results can be consumed as valid. A wedged adapter can still stall the batch. | Reject late success without releasing an occupied slot prematurely; separately isolate noncooperative execution in Round 10. | 0.5 day now; 2–4 days for isolation |
| A11 | Low | `git grep -nE '\b(TODO\|FIXME\|HACK\|XXX)\b' -- '*.ts' '*.mjs'` returned no matches; Round 8 already ran unused-symbol checks for Super packages. `packages/http-adapters/src/index.ts:111–134` has loose JSON casts and inconsistent null handling. | No marker count can establish code quality; malformed replies can produce generic TypeErrors instead of field errors. | Parse unknown replies with explicit object/field checks; keep reusable validation near boundaries. | 1 day |

## Security

| ID | Severity | Evidence at baseline | Impact | Proposed fix | Effort |
| --- | --- | --- | --- | --- | --- |
| A02 | High | `packages/outcome-ledger/src/idempotent-receiver.ts:63–78` checks loopback, Host, Origin, method and key, but not caller identity; accepted requests write through to the ledger at lines 40–47. | Another local process can record fixture effects or claim receipt keys. The reference receiver must not teach that loopback equals authentication. | Require an explicit bearer at server and client, check before reading the payload, and test rejection with no writes. | 0.5 day |
| A03 | High | `packages/eval-harness/src/live-eval-safety.ts:65–79,101–108` includes reservations in admission but not in periodic budget checks. | An owner can lower the ceiling while work is in flight and get no cancellation, even after `tick()`. Nothing currently calls a live provider. | Use the same reserved-plus-spent invariant on admission and tick; confirm active signals abort. | 0.5 day |
| A05 | High | `packages/http-adapters/src/index.ts:13–22,29–40` checks scheme and disables redirects, but sends bearer and body to any configured HTTPS origin. Endpoint is environment-supplied, not per task. | A mistaken or compromised endpoint setting can forward model or speech input and credentials to an unintended destination. No evidence of a task-controlled SSRF route; DNS/private routing is still a deployment boundary. | Require a separate exact approved HTTPS origin per adapter; preserve explicit IPv4 loopback fixtures. Keep real adapters off pending independent egress controls. | 0.5 day now; 2–3 days for egress controls |
| A12 | Medium | `packages/plugin-skills/src/index.ts:67–75,91–97` uses fixed filenames and `O_NOFOLLOW` for final path components. `packages/outcome-ledger/src/journal.ts:46–73,143–149` validates generated names and hashes but reads from a locally trusted state directory. | No request-controlled path traversal found in this scope. An untrusted local directory or parent can still affect file resolution and availability; hashes are not permissions or authentication. | Check owner directory permissions and filesystem assumptions; add symlink and interrupted-write cases to recovery validation. | 1–2 days |
| A13 | Medium | `packages/web-console/src/index.ts:16–41` escapes rendered text and attributes; launcher CSP at `packages/super-cli/src/index.ts:20–23`. `packages/web-console/src/api-port.ts:6–15,85–91` validates row counts after unbounded `response.json()` and spreads unknown fields. | No HTML injection found in reviewed output. A malformed or very large local response can still consume memory or produce misleading UI. | Bound bytes before parsing, project known fields only, validate action kinds, and retain the escaping regression. | 1 day |

## Performance

| ID | Severity | Evidence at baseline | Impact | Proposed fix | Effort |
| --- | --- | --- | --- | --- | --- |
| A08 | Medium | `node --expose-gc tools/check-event-memory.mjs`: 1,973,664 / 3,276,480 / 6,939,112 retained heap bytes at 10k/20k/40k events; approximately 0 above baseline after releasing the log. `packages/perf/src/stream-and-cache.ts:30–78` limits buffered items but tracks separate pending producer/consumer lists. | Expected growth is still unbounded over retention time; many concurrent blocked calls can retain more than the item buffer limit. | Define retention/rotation and admission caps; exercise bounded stress in addition to microbenchmarks. | 2–3 days |

The baseline benchmark passed all 30 rules on Node 20.20.2, with full journal replay mean/p95 0.4398/0.5083 ms and unchanged console refresh 0.0432/0.0921 ms. These are fixture timings, not service SLOs, browser latency, RSS peaks, or cold-disk guarantees.

## Testing realism

| ID | Severity | Evidence at baseline | Impact | Proposed fix | Effort |
| --- | --- | --- | --- | --- | --- |
| A07 | High | `node tools/check-node.mjs --strict` exits 1 on Node 20.20.2 (required Node >=22.19.0); `tools/check-round-6.mjs` stops there. Browser search returned no executable. `packages/web-console/test/dom.test.ts` is a shim. `packages/http-adapters/test/adapters.test.ts` uses a wall-clock stalled-body test. | No supported-runtime/browser evidence; a shim cannot prove keyboard, focus tree, visual layout, RTL or screen-reader behavior. A wall-clock timeout can be flaky under load even when its assertion is valid. | Run owner gate on supported Node and a real browser; separate controlled deadline tests from a small real loopback smoke. | 1–2 days |

Reviewed representative tests for actual assertions: console fixture tests check action payloads/escaping; HTTP tests check results, call counts and cancellation; journal tests check replay/corruption behavior. This is not a proof all tests assert meaningful behavior. Fakes and loopback can prove local contracts; they do not prove provider billing, real messages or calls, TLS/DNS routing in production, durable external idempotency, host power-loss behavior, real model quality or real browser usability.

## UX and console design

| ID | Severity | Evidence at baseline | Impact | Proposed fix | Effort |
| --- | --- | --- | --- | --- | --- |
| A06 | Medium | `packages/web-console/src/index.ts:17–18,35–62` renders equally weighted panels, empty lists, repeated action names and replaces focused DOM on a poll. Poll errors are painted by bootstrap (`packages/super-cli/src/index.ts:33–39`) and can remain stale. | Keyboard users can lose their place; a blank view can mean loading, empty or disconnected; owners cannot quickly find the decision for a specific row. | Put the inbox first, clarify state, keep or safely restore focus, and label actions with their target. See console design review. | 1–2 days |
| A14 | Medium | `packages/web-console/src/index.ts:2,43–46` supports English/Spanish only; launcher stylesheet at `packages/super-cli/src/index.ts:22` is primarily physical margins and a single-column stack; launcher timeline uses audit summaries by design. | Arabic user content can render in an inappropriate base direction; no Arabic shell, full ledger explorer, or verified responsive layout. | Provide bidi isolation and logical styles now where cheap; verify responsive RTL and design an owner-led evidence view later. Do not mislabel summaries as a full ledger. | 2–4 days |

## Docs

| ID | Severity | Evidence at baseline | Impact | Proposed fix | Effort |
| --- | --- | --- | --- | --- | --- |
| A15 | Low | `node tools/build-docs-site.mjs --check`: 17 pages, 110 links, broken-link fixture rejected. `docs/OWNER-RUN-GUIDE.md` points to the gate still named `check-round-6`. | Links passing does not prove that onboarding instructions match the exported environment. Historic gate name and multiple handoff docs confuse ownership. | Keep one owner entry point and clarify current readiness and historical gate labels. | 0.5 day |

## Release and ops

| ID | Severity | Evidence at baseline | Impact | Proposed fix | Effort |
| --- | --- | --- | --- | --- | --- |
| A10 | High | `packages/outcome-ledger/src/journal.ts:46–73,125–133` fast snapshot replay skips historical payloads; sync/hard-link semantics depend on filesystem. `tools/recovery-drill.mjs` uses temporary fixtures; `EXPORT-README.md` states bundle prerequisite and missing dependency cache. | A valid checkpoint is not evidence of an intact old prefix; local drills do not establish target filesystem recovery or a reproducible dependency setup. | Validate backups with full replay, rehearse on the intended filesystem, document stale locks and ship a separately verified dependency cache if needed. | 2–3 days |

## TOP 10 FLAWS

| Rank | ID | Flaw | Plan |
| ---: | --- | --- | --- |
| 1 | A01 | Mutable append-only event evidence | Fix in Round 9 |
| 2 | A02 | Loopback write receiver lacks authentication | Fix in Round 9 |
| 3 | A03 | Lowered evaluation budget ignores in-flight reservations | Fix in Round 9 |
| 4 | A04 | Timed-out work can report success; hung work can hold its slot | Fix late success in Round 9; isolation in Round 10 |
| 5 | A05 | HTTP endpoint alone chooses where bearer and input go | Fix origin approval in Round 9; egress isolation in Round 10 |
| 6 | A07 | Unsupported runtime and no real browser evidence | Round 10 owner verification |
| 7 | A10 | Backup, storage, and offline release evidence incomplete | Round 10 filesystem drill; Round 11 offline release rehearsal |
| 8 | A06 | Polling removes focus and hides what the owner needs to decide | Round 9 console review and top three fixes |
| 9 | A08 | Event and waiter retention lack production caps | Round 10 stress and limits |
| 10 | A09 | Two lock layers and repeated startup/poll scans | Round 11 simplify with measured long-history data |

**Fix plan:** Round 9 lands five focused audit regressions plus the three console improvements. Round 10 prioritizes the supported-runtime/browser/filesystem gates, hard deadlines, and egress and retention limits. Round 11 cleans up release/ops, measures long-history projections, tests an offline handoff on a clean machine, and closes remaining UI and documentation gaps. None of this authorizes live providers or changes the owner's autonomous defaults, ledger, or audit settings.
