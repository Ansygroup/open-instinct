// Copyright (c) the project owner

import { OwnerPolicyStore } from "@open-instinct/owner-policy";
import { ToolAuditRedactor } from "@open-instinct/audit-redaction";
import {
  TRUST_TIER_ORDER,
  type ApprovalGatePort,
  type ApprovalGateStatus,
  type PolicyGateDecision,
  type PolicyGatePort,
  type ToolAuditEntry,
  type ToolAuditOutcome,
  type ToolCallerPrincipal,
  type ToolInvokeResult,
  type ToolSpec,
  type TrustTier,
} from "./types.js";

export function tierRank(tier: TrustTier): number {
  const idx = TRUST_TIER_ORDER.indexOf(tier);
  return idx === -1 ? TRUST_TIER_ORDER.length : idx;
}

/**
 * Default policy gate:
 * - Denies if caller's `tier` is less trusted than `spec.requiredTier`.
 * - Flags `requiresApproval = true` when `approvalRequirement === "always"`, or when
 *   `approvalRequirement === "high_risk"` and `riskLevel` is `"high"` or `"critical"`.
 */
export class DefaultPolicyGate implements PolicyGatePort {
  evaluate(
    spec: ToolSpec<any, any>,
    principal: ToolCallerPrincipal,
    _args: Record<string, unknown>,
  ): PolicyGateDecision {
    if (tierRank(principal.tier) > tierRank(spec.requiredTier)) {
      return {
        allowed: false,
        requiresApproval: false,
        reason: `Principal tier '${principal.tier}' does not meet required tier '${spec.requiredTier}' for '${spec.name}'`,
      };
    }

    const requiresApproval =
      spec.approvalRequirement === "always" ||
      (spec.approvalRequirement === "high_risk" &&
        (spec.riskLevel === "high" || spec.riskLevel === "critical"));

    return {
      allowed: true,
      requiresApproval,
      reason: requiresApproval ? "Approval required by ToolSpec risk policy" : "Allowed by tier policy",
    };
  }
}

/**
 * In-memory approval gate issuing deterministic tokens (`APRV-1`, `APRV-2`, ...) and
 * settling pending approvals explicitly.
 */
export class InMemoryApprovalGate implements ApprovalGatePort {
  private counter = 0;
  private readonly records = new Map<
    string,
    {
      token: string;
      toolName: string;
      principalId: string;
      status: "pending" | "approved" | "denied";
    }
  >();

  checkOrRequest(params: {
    toolName: string;
    principalId: string;
    providedToken?: string;
  }): ApprovalGateStatus {
    if (params.providedToken) {
      const existing = this.records.get(params.providedToken);
      if (!existing) {
        return {
          status: "denied",
          token: params.providedToken,
          reason: `Unknown approval token '${params.providedToken}'`,
        };
      }
      if (existing.toolName !== params.toolName || existing.principalId !== params.principalId) {
        return {
          status: "denied",
          token: params.providedToken,
          reason: "Approval token does not match tool or principal",
        };
      }
      return {
        status: existing.status,
        token: existing.token,
        ...(existing.status === "denied" ? { reason: "Explicitly denied by owner" } : {}),
      };
    }

    this.counter += 1;
    const token = `APRV-${this.counter}`;
    this.records.set(token, {
      token,
      toolName: params.toolName,
      principalId: params.principalId,
      status: "pending",
    });
    return {
      status: "pending",
      token,
      reason: `Pending owner approval (${token})`,
    };
  }

  settle(token: string, approved: boolean): boolean {
    const rec = this.records.get(token);
    if (!rec || rec.status !== "pending") return false;
    rec.status = approved ? "approved" : "denied";
    return true;
  }
}

export interface ToolRuntimeOptions {
  ownerPolicy?: OwnerPolicyStore;
  policyGate?: PolicyGatePort;
  approvalGate?: ApprovalGatePort;
  maxBudgetUsd?: number;
  nowMs?: () => number;
}

/**
 * Policy-gated, budget-capped, fully audited tool execution runtime.
 * When `ownerPolicy` (`OwnerPolicyStore`) is attached, its autonomous defaults (`all gates off`)
 * and per-tool / per-action / scoped-rule overrides govern execution. Every `invoke()` call
 * still appends an immutable `ToolAuditEntry`.
 */
export class ToolRuntime {
  private readonly tools = new Map<string, ToolSpec<any, any>>();
  public readonly ownerPolicy?: OwnerPolicyStore;
  private readonly policyGate: PolicyGatePort;
  private readonly approvalGate: ApprovalGatePort;
  private readonly maxBudgetUsd?: number;
  private readonly nowMs: () => number;
  private readonly auditRedactor: ToolAuditRedactor;
  private spentUsd = 0;
  private callCounter = 0;
  private readonly auditLog: ToolAuditEntry[] = [];

  constructor(opts: ToolRuntimeOptions = {}) {
    if (opts.ownerPolicy) {
      this.ownerPolicy = opts.ownerPolicy;
    }
    this.policyGate = opts.policyGate ?? new DefaultPolicyGate();
    this.approvalGate = opts.approvalGate ?? new InMemoryApprovalGate();
    this.maxBudgetUsd = opts.maxBudgetUsd;
    this.nowMs = opts.nowMs ?? (() => Date.now());
    this.auditRedactor = new ToolAuditRedactor();
  }

  register<Args, Result>(spec: ToolSpec<Args, Result>): void {
    this.tools.set(spec.name, spec);
  }

  getSpentUsd(): number {
    return this.spentUsd;
  }

  /** Keep an opaque value out of audit records until released or its one-hour default TTL expires. */
  registerSensitiveValue(value: string): () => void {
    return this.auditRedactor.registerSensitiveValue(value);
  }

  getAuditLog(): readonly ToolAuditEntry[] {
    return this.auditLog;
  }

  private recordAudit(entry: Omit<ToolAuditEntry, "seq">): void {
    const safeEntry = this.auditRedactor.redactValue(entry) as Omit<ToolAuditEntry, "seq">;
    this.auditLog.push({
      seq: this.auditLog.length + 1,
      ...safeEntry,
    });
  }

  async invoke<T = unknown>(params: {
    toolName: string;
    args: Record<string, unknown>;
    principal: ToolCallerPrincipal;
    approvedToken?: string;
  }): Promise<ToolInvokeResult<T>> {
    this.callCounter += 1;
    const callId = `call-${this.callCounter}`;
    const startMs = this.nowMs();
    const spec = this.tools.get(params.toolName);

    if (!spec) {
      this.recordAudit({
        callId,
        timestampMs: startMs,
        toolName: params.toolName,
        principalId: params.principal.id,
        principalTier: params.principal.tier,
        riskLevel: "low",
        budgetCostUsd: 0,
        outcome: "execution_error",
        reason: `Unregistered tool '${params.toolName}'`,
        durationMs: 0,
        argsSummary: params.args,
      });
      return { status: "error", callId, reason: `Unregistered tool '${params.toolName}'` };
    }

    // 1. Policy Gate (OwnerPolicyStore when attached, otherwise legacy PolicyGatePort)
    const actionKey =
      typeof params.args.action === "string" ? params.args.action : undefined;
    let policy: PolicyGateDecision;

    if (this.ownerPolicy) {
      const trs = this.ownerPolicy.settings.toolRuntime;
      const basePolicy = this.policyGate.evaluate(spec, params.principal, params.args);
      if (trs.enforceTierPolicy && !basePolicy.allowed) {
        policy = basePolicy;
      } else {
        const subsystemDefault =
          trs.requireApprovals && basePolicy.requiresApproval
            ? "require_approval"
            : "allow_autonomous";
        const evaluated = this.ownerPolicy.evaluate({
          toolName: spec.name,
          ...(actionKey ? { action: actionKey } : {}),
          principalId: params.principal.id,
          ...(typeof params.args.amountUsd === "number"
            ? { amountUsd: params.args.amountUsd }
            : {}),
          subsystemDefault,
        });
        if (evaluated.effect === "block") {
          policy = { allowed: false, requiresApproval: false, reason: evaluated.reason };
        } else if (evaluated.effect === "require_approval") {
          policy = { allowed: true, requiresApproval: true, reason: evaluated.reason };
        } else {
          policy = { allowed: true, requiresApproval: false, reason: evaluated.reason };
        }
      }
    } else {
      policy = this.policyGate.evaluate(spec, params.principal, params.args);
    }

    if (!policy.allowed) {
      this.recordAudit({
        callId,
        timestampMs: startMs,
        toolName: spec.name,
        principalId: params.principal.id,
        principalTier: params.principal.tier,
        riskLevel: spec.riskLevel,
        budgetCostUsd: 0,
        outcome: "denied_policy",
        reason: policy.reason,
        durationMs: this.nowMs() - startMs,
        argsSummary: params.args,
      });
      return { status: "denied", callId, outcome: "denied_policy", reason: policy.reason };
    }

    // 2. Budget Gate (checked before raising approval or executing)
    const effectiveMaxBudget = this.ownerPolicy
      ? this.ownerPolicy.settings.toolRuntime.enforceBudget
        ? (this.maxBudgetUsd ?? this.ownerPolicy.settings.toolRuntime.maxBudgetUsd ?? undefined)
        : undefined
      : this.maxBudgetUsd;

    if (
      effectiveMaxBudget !== undefined &&
      Number((this.spentUsd + spec.budgetCostUsd).toFixed(6)) > effectiveMaxBudget
    ) {
      const reason = `Budget ceiling ($${effectiveMaxBudget.toFixed(2)}) exceeded: spent $${this.spentUsd.toFixed(2)}, tool requires $${spec.budgetCostUsd.toFixed(2)}`;
      this.recordAudit({
        callId,
        timestampMs: startMs,
        toolName: spec.name,
        principalId: params.principal.id,
        principalTier: params.principal.tier,
        riskLevel: spec.riskLevel,
        budgetCostUsd: 0,
        outcome: "denied_budget",
        reason,
        durationMs: this.nowMs() - startMs,
        argsSummary: params.args,
      });
      return { status: "denied", callId, outcome: "denied_budget", reason };
    }

    // 3. Approval Gate
    let usedApprovalToken: string | undefined;
    if (policy.requiresApproval) {
      const gateRes = this.approvalGate.checkOrRequest({
        toolName: spec.name,
        principalId: params.principal.id,
        riskLevel: spec.riskLevel,
        args: params.args,
        providedToken: params.approvedToken,
      });
      usedApprovalToken = gateRes.token;

      if (gateRes.status === "pending") {
        const reason = gateRes.reason ?? "Approval pending";
        this.recordAudit({
          callId,
          timestampMs: startMs,
          toolName: spec.name,
          principalId: params.principal.id,
          principalTier: params.principal.tier,
          riskLevel: spec.riskLevel,
          budgetCostUsd: 0,
          outcome: "pending_approval",
          reason,
          approvalToken: gateRes.token,
          durationMs: this.nowMs() - startMs,
          argsSummary: params.args,
        });
        return {
          status: "pending_approval",
          callId,
          approvalToken: gateRes.token,
          reason,
        };
      }

      if (gateRes.status === "denied") {
        const reason = gateRes.reason ?? "Approval denied";
        this.recordAudit({
          callId,
          timestampMs: startMs,
          toolName: spec.name,
          principalId: params.principal.id,
          principalTier: params.principal.tier,
          riskLevel: spec.riskLevel,
          budgetCostUsd: 0,
          outcome: "denied_approval",
          reason,
          approvalToken: gateRes.token,
          durationMs: this.nowMs() - startMs,
          argsSummary: params.args,
        });
        return { status: "denied", callId, outcome: "denied_approval", reason };
      }
    }

    // 4. Execute Tool & Charge Budget
    try {
      const output = (await spec.execute(params.args, {
        callId,
        principal: params.principal,
        approvedToken: usedApprovalToken,
        timestampMs: startMs,
      })) as T;

      this.spentUsd = Number((this.spentUsd + spec.budgetCostUsd).toFixed(6));
      const outcome: ToolAuditOutcome = "executed";
      this.recordAudit({
        callId,
        timestampMs: startMs,
        toolName: spec.name,
        principalId: params.principal.id,
        principalTier: params.principal.tier,
        riskLevel: spec.riskLevel,
        budgetCostUsd: spec.budgetCostUsd,
        outcome,
        ...(usedApprovalToken ? { approvalToken: usedApprovalToken } : {}),
        durationMs: this.nowMs() - startMs,
        argsSummary: params.args,
      });

      return {
        status: "ok",
        callId,
        output,
        costChargedUsd: spec.budgetCostUsd,
      };
    } catch (err) {
      const msg = this.auditRedactor.redactText(err instanceof Error ? err.message : String(err));
      this.recordAudit({
        callId,
        timestampMs: startMs,
        toolName: spec.name,
        principalId: params.principal.id,
        principalTier: params.principal.tier,
        riskLevel: spec.riskLevel,
        budgetCostUsd: 0,
        outcome: "execution_error",
        reason: msg,
        ...(usedApprovalToken ? { approvalToken: usedApprovalToken } : {}),
        durationMs: this.nowMs() - startMs,
        argsSummary: params.args,
      });
      return { status: "error", callId, reason: msg };
    }
  }
}
