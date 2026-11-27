<!-- Copyright (c) the project owner -->
# Third-Party Notices

## Apache-2.0 — audit redaction

- **Project:** [`OpenMausBot`](https://github.com/milind-soni/OpenMausBot)
- **Checked-out commit:** `95f3c9f1628ce72b8b83373af7bfa46400f1c187`
- **License:** Apache-2.0. The source-root `LICENSE` and `NOTICE` are retained verbatim in `third_party/secret-redaction/`; a package attribution is also included with `@open-instinct/audit-redaction`.
- **Source retained:** `shared/redact.ts` under `third_party/secret-redaction/shared/`.
- **Adapted file:** `packages/audit-redaction/src/index.ts` adapts credential-pattern redaction from `shared/redact.ts` and generic field-name classification from inspected `server/redact.ts`. It is marked “Modified for open-instinct”; product-specific field names and dependencies were not carried forward.
- **Scope exclusion:** Nothing under `enterprise/` was read or copied. The product name and mascot are not used in Open Instinct's UI or API.

## MIT — bounded flow graph primitives

- **Project:** [`FewChat`](https://github.com/jasonc00person/fewchat)
- **Checked-out commit:** `0ffb19436be797441b37e22e69bf987f3d769fd9`
- **License:** MIT, copyright Jason Cooperson (2026); full upstream `LICENSE` is retained at `third_party/fewchat/LICENSE` and copied to `packages/flows/LICENSES/FewChat-MIT.txt`.
- **Source snapshots:** `src/graph.ts`, `src/flows.ts`, and `src/comments.ts` are retained verbatim under `third_party/fewchat/src/`.
- **Adapted file:** `packages/flows/src/index.ts`, marked “Modified for open-instinct,” adapts the bounded graph/node-port model, step-limited walker, injected channel/action/clock ports, and whole-keyword matching. The schema is revalidated and bounded locally. Cloudflare D1, queues, Meta/Instagram clients, product account policy, and persistence were not copied.
- **Tests:** local flow tests use only in-memory fake channel/action/clock ports; no live integration is configured.

## MIT — synthetic SEO fixture projections

- **Project:** [`open-seo`](https://github.com/every-app/open-seo)
- **Checked-out commit:** `6f68494e92a695db17f4b22da25e84b9bf1e582c`
- **License:** MIT, copyright Ben Senescu (2026); full upstream `LICENSE` is retained at `third_party/open-seo/LICENSE` and copied to `packages/tool-runtime/LICENSES/OpenSEO-MIT.txt`.
- **Source snapshots:** `research-keywords.ts`, `site-audit-tools.ts`, and the reviewed corresponding tests are retained under `third_party/open-seo/src/server/mcp/tools/`.
- **Adapted file:** `packages/tool-runtime/src/seo-fixtures.ts`, marked “Modified for open-instinct,” adapts the per-seed keyword-result projection and grouped, severity-prioritized, sampled, paged site-audit issue presentation. It only reads bounded caller-supplied synthetic fixtures; it does not call OpenSEO project authorization, paid keyword providers, billing, repositories, storage, workflows, Lighthouse, DNS, or a crawler.
- **Tests:** local ToolRuntime integration tests use synthetic rows and `.test` URLs; no network or account is used.

## OpenMausBot Round 12 review — no additional code copied

At the same Apache-2.0 revision above, `server/agent-tool-policy.ts`, `packages/phone-protocol/src/approval-mode.ts`, `src/lib/approval-summary.ts`, `server/step-summary.ts`, `packages/phone-protocol/src/app-triggers.ts`, `server/app-trigger-broker.ts`, and a broker retry test were reviewed outside `enterprise/`. No additional file or dependency was copied. The built-in tool allowlist is product-specific; approval levels map individual provider engines and app/UI card contracts; step summaries depend on a large product display model; and the trigger broker performs authenticated requests to a separate connected-app service with durable lifecycle and queue semantics. These are not safe standalone adapters for this workspace. The local approval-token hardening is original Open Instinct code, not copied from OpenMausBot.

## License scope

The Open Instinct workspace root `LICENSE` and all upstream `LICENSE` files remain untouched. New package manifests remain `UNLICENSED`; each adapted MIT component carries its attribution and exact license copy in its package notice/license directory as well as its upstream source snapshot in `third_party/`.
