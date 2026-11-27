# `@open-instinct/tool-catalog`

A small deterministic, data-only registry for versioned tool manifests. It validates IDs, semver versions, risk/approval metadata and JSON input schemas; computes a stable SHA-256 manifest digest; and supports stable search/filter/pagination and immutable snapshots. Batch registration validates atomically.

The catalog is descriptive, not an execution system: it does not import tool code, contact providers, grant owner-policy permission, or bypass the separate `ToolRuntime`. A manifest can describe a tool, but runtime authorization and owner-controlled policy remain authoritative. No external code or dependencies are used.
