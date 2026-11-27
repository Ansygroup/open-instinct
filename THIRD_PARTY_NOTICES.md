<!-- Copyright (c) the project owner -->
# Third-Party Notices

## Apache-2.0 — audit redaction source snapshot

- **Project:** [`OpenMausBot`](https://github.com/milind-soni/OpenMausBot)
- **Checked-out commit:** `95f3c9f1628ce72b8b83373af7bfa46400f1c187`
- **License:** Apache-2.0. The source root `LICENSE` and `NOTICE` are retained verbatim in `third_party/secret-redaction/`; an Apache-2.0 license copy and third-party attribution notice are also included with `@open-instinct/audit-redaction`.
- **Source file retained:** `shared/redact.ts`, copied under `third_party/secret-redaction/shared/`.
- **Adapted file:** `packages/audit-redaction/src/index.ts` adapts credential-pattern redaction from `shared/redact.ts` and generic field-name classification from `server/redact.ts` (inspected, not copied as a complete file). It is marked “Modified for open-instinct”; product-specific field names were not carried forward. The adaptation does not include dependencies from the source project.
- **Scope exclusion:** Nothing under `enterprise/` was read or copied. The project product name and mascot are not used in Open Instinct's UI or API.

## Round 11 inspected, no code copied

The following repositories were reviewed for relevance only. Their inclusion here is provenance, not a code-license notice for any package in this workspace; no code or dependency was taken.

- [`fewchat`](https://github.com/jasonc00person/fewchat), commit `0ffb19436be797441b37e22e69bf987f3d769fd9` — MIT; rejected, no documented gap addressed.
- [`open-seo`](https://github.com/every-app/open-seo), commit `6f68494e92a695db17f4b22da25e84b9bf1e582c` — MIT; rejected, outside the tool-audit scope.
