<!-- Copyright (c) the project owner -->
# @open-instinct/tool-runtime

Hexagonal tool-execution skeleton (`Ports & Adapters`) for Open Instinct:

- **`ToolSpec` & `ToolRuntime`**: Declares `riskLevel` (`low | medium | high | critical`), `requiredTier` (`owner .. stranger`), `budgetCostUsd`, and `approvalRequirement` (`none | high_risk | always`). Enforces policy tier gates, human approval gates, cumulative budget ceilings, and audit entries on every call (allowed, denied, pending_approval, or failed). Before retaining an entry, it projects arguments and error text through `@open-instinct/audit-redaction`; thrown error text is also redacted before it is returned. Use `registerSensitiveValue(value)` for opaque fixture/application values and call the returned release function when no longer needed. Successful tool outputs and execution arguments are unchanged.
- **`BrowserPort` + `MockBrowserAdapter`**: Accessibility-snapshot ref model (`@e1`, `@e2`), ref-based `click` / `type` / `read`, deterministic action caching by semantic key for replay, and automatic **self-healing re-snapshot** when DOM mutations invalidate stale element refs.
- **`docs.lookup`**: `InMemoryDocsIndex` and an injectable local `DocsLookupPort`; bounded Unicode-aware search, stable excerpts and no network/filesystem implementation.
- **`browser.inspect` and `ui.assert`**: Read-only `ToolSpec` factories that operate on an injected `BrowserPort` accessibility snapshot, cap output/check counts, and report deterministic assertion results. They do not navigate, click, or type.
- **`ExecPort` + `MockExecAdapter`**: Sandboxed command execution contract enforcing `cwd` path jail, binary allowlists, wall-clock timeouts, stdout/stderr byte caps, and `allowNetwork: false` by default.

No provider credentials or real browser processes are required. Tests inject an in-memory docs index and `MockBrowserAdapter`; this package ships no production browser, search service, or network connector.
