// Copyright (c) the project owner

import type {
  ExecutionMode,
  FanOutBranchSpec,
  RoleSpec,
  SequentialStepSpec,
  StandardRoleId,
} from "./types.js";

/**
 * Built-in agent roles represented purely as structured data (`planner`, `researcher`, `executor`, `critic`).
 */
export const DEFAULT_ROLES: Readonly<Record<StandardRoleId, RoleSpec>> = {
  planner: {
    id: "planner",
    name: "Planner",
    description: "Decomposes complex goals into crisp, independent sub-tasks or an ordered execution sequence.",
    systemPrompt:
      "You are the Planner. Break the user goal into independent research subtasks or concrete sequential actions.",
    canHandoffTo: ["researcher", "executor", "critic"],
    defaultBudget: { maxTokens: 2_000, maxToolCalls: 2, maxWallTimeMs: 15_000, maxCostUsd: 0.05 },
  },
  researcher: {
    id: "researcher",
    name: "Researcher",
    description: "Gathers facts, compares options in parallel, and writes verified notes to the shared scratchpad.",
    systemPrompt:
      "You are the Researcher. Investigate your assigned question thoroughly, cite concrete evidence, and stay concise.",
    canHandoffTo: ["executor", "critic"],
    defaultBudget: { maxTokens: 4_000, maxToolCalls: 6, maxWallTimeMs: 25_000, maxCostUsd: 0.1 },
  },
  executor: {
    id: "executor",
    name: "Executor",
    description: "Executes approved tool calls, synthesizes research findings, and produces actionable deliverables.",
    systemPrompt:
      "You are the Executor. Carry out the planned steps accurately while respecting all policy and budget limits.",
    canHandoffTo: ["critic"],
    defaultBudget: { maxTokens: 4_000, maxToolCalls: 8, maxWallTimeMs: 30_000, maxCostUsd: 0.15 },
  },
  critic: {
    id: "critic",
    name: "Critic",
    description: "Verifies completeness, checks safety invariants, and flags contradictions before final delivery.",
    systemPrompt:
      "You are the Critic. Audit the proposed output for accuracy, safety, and user alignment before approving.",
    canHandoffTo: ["executor"],
    defaultBudget: { maxTokens: 2_000, maxToolCalls: 2, maxWallTimeMs: 15_000, maxCostUsd: 0.05 },
  },
};

export interface RoutingInput {
  goal: string;
  subtasks?: readonly string[];
  hasInterdependentSteps?: boolean;
  preferMode?: ExecutionMode;
}

export interface RoutingDecision {
  mode: ExecutionMode;
  reason: string;
  branches?: FanOutBranchSpec[];
  steps?: SequentialStepSpec[];
}

const PARALLEL_SIGNAL_RE =
  /\b(compare|versus|vs\.?|across|both|each of|in parallel|simultaneously|research all)\b/i;
const SEQUENTIAL_SIGNAL_RE =
  /\b(first\b.*\bthen\b|after that|once done|step by step|sequentially|depend on)\b/i;

/**
 * Deterministic router choosing `fan_out` (parallel branches + join) vs. `sequential`
 * (pipeline / handoff steps) based on explicit subtasks and dependency cues.
 */
export class TaskRouter {
  decide(input: RoutingInput): RoutingDecision {
    if (input.preferMode === "fan_out" && input.subtasks && input.subtasks.length >= 2) {
      return {
        mode: "fan_out",
        reason: "Explicit fan_out mode preference with multiple subtasks",
        branches: input.subtasks.map((task, idx) => ({
          branchId: `branch-${idx + 1}`,
          agentId: "researcher",
          task,
        })),
      };
    }

    if (input.preferMode === "sequential") {
      return {
        mode: "sequential",
        reason: "Explicit sequential mode preference",
        steps: this.buildSequentialSteps(input.goal, input.subtasks),
      };
    }

    if (input.hasInterdependentSteps || SEQUENTIAL_SIGNAL_RE.test(input.goal)) {
      return {
        mode: "sequential",
        reason: "Detected step-to-step dependency cues requiring ordered execution",
        steps: this.buildSequentialSteps(input.goal, input.subtasks),
      };
    }

    if (input.subtasks && input.subtasks.length >= 2) {
      return {
        mode: "fan_out",
        reason: `Independent list of ${input.subtasks.length} subtasks suitable for parallel fan-out`,
        branches: input.subtasks.map((task, idx) => ({
          branchId: `branch-${idx + 1}`,
          agentId: "researcher",
          task,
        })),
      };
    }

    // Auto-split "Compare X vs Y" into parallel researcher branches
    const vsSplit = /\bcompare\s+(.+?)\s+(?:vs\.?|versus|and)\s+(.+?)(?:[?.!]|$)/i.exec(input.goal);
    if (vsSplit && PARALLEL_SIGNAL_RE.test(input.goal)) {
      const left = vsSplit[1]!.trim();
      const right = vsSplit[2]!.trim();
      return {
        mode: "fan_out",
        reason: "Detected multi-option comparison suitable for parallel researcher fan-out",
        branches: [
          { branchId: "branch-1", agentId: "researcher", task: `Evaluate option: ${left}` },
          { branchId: "branch-2", agentId: "researcher", task: `Evaluate option: ${right}` },
        ],
      };
    }

    return {
      mode: "sequential",
      reason: "Single cohesive goal routed to sequential execution",
      steps: this.buildSequentialSteps(input.goal, input.subtasks),
    };
  }

  private buildSequentialSteps(goal: string, subtasks?: readonly string[]): SequentialStepSpec[] {
    if (subtasks && subtasks.length > 0) {
      return subtasks.map((prompt, idx) => ({
        stepId: `step-${idx + 1}`,
        agentId: idx === 0 ? "planner" : idx === subtasks.length - 1 ? "critic" : "executor",
        prompt,
      }));
    }
    return [{ stepId: "step-1", agentId: "planner", prompt: goal }];
  }
}
