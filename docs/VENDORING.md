<!-- Copyright (c) the project owner -->
# Vendoring and Source-Review Decision Log

**Review date:** 2026-11-27. **Active branch:** `super/round-11`; local changes only. Source decisions below are file-level, pinned to shallow-clone commits. Only useful Apache-2.0 or MIT material is adapted, with snapshots, attribution, and license copies retained. No GPL, AGPL, source-available, or unclear-license material is integrated. Do not treat this log as approval for a live provider, account, or network integration.

All Round 12 tests use synthetic values and in-memory fakes. No real keys/secrets, payment-code changes, live integrations, non-loopback tests, push, or deployment were used. The upstream root `LICENSE` files were not edited.

## Existing Round 11 adaptation — OpenMausBot audit redaction

| Field | Decision |
| --- | --- |
| Source | [`OpenMausBot`](https://github.com/milind-soni/OpenMausBot), Apache-2.0, commit `95f3c9f1628ce72b8b83373af7bfa46400f1c187`. |
| Selected files | `shared/redact.ts` is snapshotted under `third_party/secret-redaction/shared/`; the root `LICENSE` and `NOTICE` are preserved. `packages/audit-redaction/src/index.ts` adapts its credential-shaped text patterns and generic field-name classification from inspected `server/redact.ts`; the latter was not copied as a whole file. |
| Why useful | Closes AUDIT A17 at the `ToolRuntime` audit-write boundary without changing tool inputs, successful outputs, or adding a provider dependency. The adapted package is marked “Modified for open-instinct.” |
| Explicit exclusions | `enterprise/` was not read or copied. No source product name/mascot, account policy, routing, vault, or platform integration was adopted. A full license/attribution record remains in `THIRD_PARTY_NOTICES.md` and the package notice. |

## Round 12 — FewChat flow primitives

| Field | Decision |
| --- | --- |
| Source/revision | [`FewChat`](https://github.com/jasonc00person/fewchat), MIT, commit `0ffb19436be797441b37e22e69bf987f3d769fd9`; copyright Jason Cooperson (2026). |
| Files inspected | `README.md`, `LICENSE`, `package.json`, `src/graph.ts`, `src/flows.ts`, `src/comments.ts`, and `test/flows.test.ts`. |
| Selected/adapted files | Bounded graph/node-port validation and the iterative step-budget model from `src/graph.ts`/`src/flows.ts`, plus whole-keyword matching from `src/comments.ts`, are adapted in `packages/flows/src/index.ts` and marked “Modified for open-instinct.” Exact reviewed source snapshots and the MIT license are retained under `third_party/fewchat/`; the package also carries `LICENSES/FewChat-MIT.txt`, `NOTICE`, and `NOTICE.third-party.txt`. |
| Rejected file-level scope | `src/comments.ts`'s trigger lookup is coupled to D1 and platform-specific records; the Meta/Instagram message and comment delivery paths in `src/flows.ts` are not a standalone channel adapter. Cloudflare persistence, queue/lifecycle behavior, product account policy, and platform APIs were not imported. `test/flows.test.ts` informed behavior but is not copied; local tests use fakes. |
| Local boundary | `@open-instinct/flows` accepts validated declarative nodes and injected channel/action/clock ports. It caps graph size, steps, per-delay and aggregate delay; it has no network/database SDK or real-channel implementation. Action authorization, durability, and idempotency remain consumer responsibilities. |
| Validation | Node `v22.19.0`: package build passed; 5/5 tests passed using only fake ports. |

## Round 12 — OpenSEO fixture projections

| Field | Decision |
| --- | --- |
| Source/revision | [`open-seo`](https://github.com/every-app/open-seo), MIT, commit `6f68494e92a695db17f4b22da25e84b9bf1e582c`; copyright Ben Senescu (2026). |
| Files inspected | `LICENSE`; `.agents/skills/keyword-research/SKILL.md` and `.agents/skills/seo-audit/SKILL.md`; `src/server/mcp/tools/research-keywords.ts` and `research-keywords.test.ts`; `site-audit-tools.ts` and `site-audit-tools.test.ts`. The four MCP source/test files and license are retained verbatim under `third_party/open-seo/`. |
| Selected/adapted file | `packages/tool-runtime/src/seo-fixtures.ts` is marked “Modified for open-instinct.” It adapts the per-seed keyword-row projection and issue grouping, severity ordering, sampling, and paging shape. Package attribution and a license copy are in `packages/tool-runtime/NOTICE.third-party.txt` and `LICENSES/OpenSEO-MIT.txt`. |
| Rejected file-level scope | `research-keywords.ts` invokes project authorization, market/location resolution, billing, provider-backed `KeywordResearchService`, and product telemetry; live search metrics are not self-contained. `site-audit-tools.ts` relies on project auth, audit services/repositories, billing, storage, background workflows, DNS checks, crawling/rendering, and Lighthouse. Those handlers were not adapted or run. The two skills are operational instructions for genuine SEO work, not safe local fixture tooling, and were not copied. |
| Local boundary | `InMemorySeoFixtures` accepts bounded synthetic rows only. The owner-gated `fixture.seo.keyword_research` and `fixture.seo.site_audit` tools are read-only, label all output `synthetic-fixture`, and accept only HTTPS `.test` page hosts. They never fetch, crawl, or return live provider metrics. |
| Validation | Node `v22.19.0`: `@open-instinct/tool-runtime` build passed; all 37/37 package tests passed, including 3 SEO-fixture tests. |

## Round 12 — OpenMausBot second source review

The same Apache-2.0 revision was re-cloned and verified. No `enterprise/` file was read or copied, and no additional OpenMausBot source file or dependency was vendored.

| Files reviewed | File-level finding and decision |
| --- | --- |
| `server/agent-tool-policy.ts`, `server/agent-tool-policy.test.ts` | A deliberately curated product-specific allowlist assigns `readOnlyHint`, `destructiveHint`, `idempotentHint`, and `openWorldHint`; unknown names/prefixes do not become reads. The list is not portable to Open Instinct's `ToolSpec` catalog, and the annotations are not a substitute for the local owner-policy execution gate. No code copied; no separate matching audit gap justified adding metadata. |
| `packages/phone-protocol/src/approval-mode.ts` (re-exported by `shared/approval-mode.ts`) | Modes `ask`/`edits`/`auto`/`full`/`custom` map to individual model drivers and include product defaults/grant transitions. They do not map to the workspace's per-tool owner-policy effects; the upstream default `full` conflicts with the local owner-controlled policy. Rejected. |
| `src/lib/approval-summary.ts`, `server/step-summary.ts` | Approval/outbound summaries and step labels depend on `OptionCardData`, product locales, turn-progress types, and UI routing. The command parser is broad product code, not a small policy/runtime/outcome-ledger component. No code copied. |
| `packages/phone-protocol/src/app-triggers.ts`, `server/app-trigger-broker.ts`, `server/app-trigger-retry.test.ts` | The wire schema is tied to Composio trigger types, remote accounts, queued events and lifecycle receipts. `brokerClient` performs authenticated HTTP with a bearer token, schema parsing, retries and polling against a separate service. This is not a local fixture or ledger adapter; no network code/test was copied or run. |

Reviewing the approval contracts exposed local AUDIT gap A18: `InMemoryApprovalGate` ignored arguments when validating an approval token, did not expire pending tokens, and allowed approved-token replay. The fix in `packages/tool-runtime/src/approval-binding.ts` and `src/runtime.ts` is original Open Instinct code, **not** copied from OpenMausBot: bounded JSON arguments are SHA-256 fingerprinted without retaining raw arguments; cryptographically opaque tokens bind principal, tool, risk and arguments, expire after 15 minutes by default, and are consumed after one approved execution. Invalid argument structures fail closed. Custom approval ports must implement the same contract; the in-memory gate is not durable. The digest is not a secret-storage mechanism.

**Validation:** `@open-instinct/tool-runtime` build passed; 37/37 focused package tests passed, including fingerprint, altered-argument, replay, expiry, and malformed-argument cases. Audit entries continue to use the existing A17 redaction boundary.

## Round 12 runtime and workspace evidence

- Node `v22.19.0` was installed from the official archive without root and verified by checksum; pnpm `10.6.1` was used.
- The supported-runtime owner gate passed **349/349 tests across 14 packages**, with architecture at that point passing 33 packages / 202 source files / 189 workspace edges / 9 rules, and **43/43** benchmark metrics within budget.
- The pre-additions Node `v22.19.0` workspace run passed **1,648/1,649 tests, 0 failed, 1 pending; 468/468 suites; 0/33 package commands failed**. The pending test was in `@open-instinct/inkbox` (172/173).
- After the Round 12 code commits, the requested full run completed with **1,171/1,172 passed, 1 failed, 0 pending; 316/317 suites; aggregate 8/34 package commands failed**. `@open-instinct/super-cli` had one `STACK_TRACE_ERROR` in `launcher.test.ts`; multiple child commands were killed (exit 137) or reported closed worker channels. The runner exited 1 and was not repeated. The new packages themselves passed: flows 5/5, ToolRuntime 37/37.
- Final Round 12 architecture check passed **34 packages, 205 source files, 189 workspace edges, 9 boundary rules**; the final hot-path benchmark gate passed **43/43 metrics**. `toolRuntime.auditRedaction.12_fields` measured **0.0919 ms mean / 0.1446 ms p95** against 0.75 / 2.0 ms budgets.
- Final offline-doc check passed **23 pages / 149 local links** and rejected its broken-link fixture. `sha256sum -c exports/CHECKSUMS.txt` passed for the two existing Round 10 exports; no Round 12 export was created.
- The Node 22 owner-gate method/results are recorded in `docs/RUN-ON-NODE22.md`; the full chronology, audit finding A18, and limitations are in `AUDIT.md`.

## Scope limits and ongoing risk

- Keyword metrics and site-audit findings in this repository are synthetic examples, not advice or live observations. The `.test` host check is a fixture boundary, not an egress security control.
- The flow package never authorizes action implementations. Any consumer connecting a real channel/action must put it behind the local owner-policy/tool-runtime contract and separately supply durable idempotency and recovery.
- Tool annotations are descriptive metadata; authorization must remain in the execution gate. A custom approval port can still be unsafe if it ignores the request digest or one-use/expiry requirements.
- No browser, screen-reader/AT, live OAuth, connected-app, search provider, crawling, messaging, payment, or production service was exercised. The supported Node gate is now verified; real browser/AT and production filesystem/deployment checks remain separate owner decisions.
