<!-- Copyright (c) the project owner -->
# Round 11 Vendoring Decision Log

**Review date:** 2026-11-27. **Scope:** local-only, shallow source snapshots; no external project was installed or executed. I found no pre-existing `docs/VENDING.md` guidance file or root `THIRD_PARTY_NOTICES.md` at this revision, so this log is a Round 11 decision record rather than a new standing reuse policy; the root notice file is newly added for the selected component. Each selected source snapshot is preserved under `third_party/`.

Only code that closes an evidenced gap in `AUDIT.md` or the roadmap is integrated. Reuse is limited to Apache-2.0 or MIT material with its exact source revision and attribution retained. GPL, AGPL, source-available, and unclear-license material is not integrated. All tests use placeholder values and local fakes; no real account, credential, provider, or paid data source is used.

## Item 1 — OpenMausBot

| Field | Decision |
| --- | --- |
| Source | [`https://github.com/milind-soni/OpenMausBot`](https://github.com/milind-soni/OpenMausBot) |
| Shallow-clone commit | `95f3c9f1628ce72b8b83373af7bfa46400f1c187` |
| License read at that commit | Apache-2.0; root `LICENSE` and `NOTICE` are preserved verbatim in `third_party/secret-redaction/`. |
| Verdict | **Partial integration:** adapt the generic secret-redaction behavior into the new `@open-instinct/audit-redaction` leaf and call it only at the `ToolRuntime` audit-write boundary. Reject all provider-, account-, routing-, and filesystem-specific candidates. |
| Gap closed | New audit finding A17: `ToolRuntime` previously retained caller-controlled arguments and tool error text verbatim in `ToolAuditEntry`, including on failure, denial, and pending approval. |
| Files taken | Exact snapshot of `shared/redact.ts` under `third_party/secret-redaction/`, plus the root `LICENSE` and `NOTICE`. The package adapts recognized credential-shaped text patterns from `shared/redact.ts` and the generic field-name classification from `server/redact.ts`; the latter was inspected but not copied as a complete file. Product-specific field names are excluded. |
| Behavior | Audit snapshots receive a bounded detached projection: recognized credential text, secret-like fields, and caller-registered opaque values are masked. `ToolRuntime` also redacts thrown error text before returning it. Arguments passed to tools and successful outputs remain unchanged. Registration is in-process, capped and TTL-bound; this is not a vault or a zeroization guarantee. |
| Rejected components | `server/agent-tool-policy.ts` is an allowlist for a different product's built-in tools; current catalog/policy contracts do not need that list. `packages/phone-protocol/src/approval-mode.ts` maps provider-specific modes and defines a default incompatible with Open Instinct's owner-controlled autonomous policy. `server/app-trigger-broker.ts` makes authenticated external HTTP calls and depends on a separate service. `server/ask-routing.ts` and `server/local-routing.ts` rely on team, account, and host-platform models that this workspace does not have. `server/secret-vault.ts` writes durable local secret files and depends on product-specific Vault/folder integrations; a new persistent credential subsystem is not needed to close A17. The vault/policy area was reviewed only at API/scope level; no vault code was selected or copied because no separate persistent-secret-storage gap was established. No trigger, approval, routing, or secret-vault code was copied. |
| Estimated effort | 0.5–1 engineer-day for a bounded redaction package, runtime wiring, tests, architecture rule, and budget. |
| Maintenance and safety risks | Provider token formats change; patterns can miss new formats or produce false positives. Arbitrary opaque values in innocuous fields are protected only if the caller registers them. Successful outputs and other logging boundaries are deliberately outside this safeguard. The new module has fixed depth, field, array, value-count, total-character, and TTL bounds. |
| Trademark risk | No source product name, mascot, or provider behavior appears in Open Instinct's API or UI. Source naming occurs only in attribution and vendor records required for provenance. |
| License mixing | Apache-2.0 source and notice are preserved; adapted code is marked “Modified for open-instinct,” and the package attribution names the source files, marks `server/redact.ts` as inspected but not copied, and records the license and commit. The new Open Instinct package manifest remains `UNLICENSED`; it adds no external runtime dependency. Existing upstream Open Instinct `LICENSE` and notices are unchanged. |
| Node 22 / pnpm fit | The source application's manifest requires Node `>=24` and pnpm `10.33.0`; the target requires Node `>=22.19.0` and pnpm `10.6.1`. Only dependency-free TypeScript redaction logic was reused, not the source application. The local sandbox is Node `20.20.2`, below the target minimum, so these results are focused fixture evidence only. |
| Validation | `@open-instinct/audit-redaction`: 7/7 tests and build passed. `@open-instinct/tool-runtime`: 30/30 tests and build passed. Architecture unit check: 7/7; CLI: 33 packages, 202 source files, 189 workspace edges, 9 rules. The 43-metric benchmark gate passed; new 12-field audit-redaction metric mean/p95: **0.1210 / 0.1470 ms** (budgets 0.75 / 2.0 ms). Tests use placeholder values and no real credentials or external calls. The historical full suite was not rerun. |

## Items 2 and 3

### Item 2 — fewchat (MIT)

- **Source/revision:** [`https://github.com/jasonc00person/fewchat`](https://github.com/jasonc00person/fewchat), commit `0ffb19436be797441b37e22e69bf987f3d769fd9`; license identified as MIT.
- **Review scope:** repository metadata and candidate feature surface only; no code, package, or dependency selected/copied.
- **Decision:** **Reject for this round.** Nothing inspected maps to a documented audit/roadmap gap in scope. Revisiting would require a specific gap and file-level review at an exact revision.

### Item 3 — open-seo (MIT)

- **Source/revision:** [`https://github.com/every-app/open-seo`](https://github.com/every-app/open-seo), commit `6f68494e92a695db17f4b22da25e84b9bf1e582c`; license identified as MIT.
- **Review scope:** repository metadata and candidate feature surface only; no code, package, or dependency selected/copied.
- **Decision:** **Reject for this round.** Search, SEO, and web-content features do not close A17 or a gap in the requested tool-audit scope. No deeper file-level inspection or integration is justified by the current audit. Revisit only against a concrete documented gap.
