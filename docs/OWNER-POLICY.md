<!-- Copyright (c) the project owner -->
# Owner Policy (`@open-instinct/owner-policy`)

## Overview

In the new Open Instinct packages (`@open-instinct/voice-telephony`, `@open-instinct/tool-runtime`, `@open-instinct/agent-orchestra` `PermissionBroker`, and `@open-instinct/regret-model`), **the owner is the sole authority**. There are no hard-coded restrictions baked into the new runtime layer:

- **Default = Fully Autonomous (`AUTONOMOUS_OWNER_POLICY_DEFAULTS`):** Out of the box, every approval prompt, trust-tier block, voice quiet-hours check, caller-ID announcement, recording consent prompt, Do-Not-Call list check, emergency-number block, voice-payment block, budget ceiling, exec `cwd` jail / binary allowlist / network block, and regret-model hard floor starts **switched OFF** (`allow_autonomous`).
- **Switchable Per Subsystem, Per Tool, and Per Action:** You can enable gates globally for a subsystem (e.g., `voice.requireOwnerApproval = true`), per tool (`setToolOverride("bank.transfer", "block")`), or per specific action (`setActionOverride("voice.dial", "require_approval")`).
- **Scoped Rules with Expiry & Instant Revoke:** Add rules scoped to a tool, action, principal, target prefix, or USD ceiling with an optional TTL/expiry timestamp (`addScopedRule`). Calling `revokeRule(ruleId)` takes effect immediately—**revoke always wins**.
- **Always-On Observability & Config Auditing:** Outcome ledger tracking, post-run verification, and execution audit logs remain **ON** at all times, and every change to `OwnerPolicyStore` (settings update, override change, rule addition, or rule revocation) is recorded in an append-only `OwnerPolicyAuditEntry` log.
- **Layered Cleanly Above Upstream Core:** Upstream `@open-instinct/core` defaults and `@open-instinct/payments` are untouched; `@open-instinct/owner-policy` sits cleanly on top across the new packages.

## Precedence Order

When evaluating any action (`store.evaluate(...)`):

1. **Active Scoped Rules (`ScopedPolicyRule`):** Non-revoked, non-expired rules matching the request scope. If multiple active rules match, `block` beats `require_approval`, which beats `allow_autonomous`. Any revoked or expired rule is immediately skipped.
2. **Per-Action Override (`actionOverrides[action]`):** Beats per-tool overrides so you can block or allow one specific sub-action inside a broader tool.
3. **Per-Tool Override (`toolOverrides[toolName]`):** Applies across all actions of a named tool.
4. **Subsystem Setting / Default Autonomous:** Falls back to the subsystem setting if switched on, or `allow_autonomous` by default.

## Legal & Regulatory Responsibility Note

Some countries and jurisdictions legally regulate call recording (such as one-party or all-party consent laws), caller identification disclosures, quiet hours, Do-Not-Call registries, and automated or AI-placed phone calls. Because `@open-instinct/owner-policy` ships with all restrictions off by default so you have full control, **you (the owner) are responsible for configuring caller ID, recording notices/consent, quiet hours, and dialing rules to comply with the laws that apply to you and the people you call.**
