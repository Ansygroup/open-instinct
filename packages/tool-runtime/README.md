<!-- Copyright (c) the project owner -->
# @open-instinct/tool-runtime

Hexagonal tool-execution skeleton (`Ports & Adapters`) for Open Instinct:

- **`ToolSpec` & `ToolRuntime`**: Declares `riskLevel` (`low | medium | high | critical`), `requiredTier` (`owner .. stranger`), `budgetCostUsd`, and `approvalRequirement` (`none | high_risk | always`). Enforces policy tier gates, human approval gates, cumulative budget ceilings, and immutable audit entries on every call (allowed, denied, pending_approval, or failed).
- **`BrowserPort` + `MockBrowserAdapter`**: Accessibility-snapshot ref model (`@e1`, `@e2`), ref-based `click` / `type` / `read`, deterministic action caching by semantic key for replay, and automatic **self-healing re-snapshot** when DOM mutations invalidate stale element refs.
- **`ExecPort` + `MockExecAdapter`**: Sandboxed command execution contract enforcing `cwd` path jail, binary allowlists, wall-clock timeouts, stdout/stderr byte caps, and `allowNetwork: false` by default.

*(Round 3 ships pure in-memory mock adapters only; zero real browser processes, shell commands, or network calls are executed.)*
