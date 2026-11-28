// Copyright (c) the project owner
import type { ExactExternalAction } from "@open-instinct/owner-policy";
import type { MemoryCategory, MemorySource, ScoredMemoryFact } from "@open-instinct/memory-evolve";

export type FakeChannel = "chat" | "message" | "voice" | "email" | "app" | "whatsapp";
export type TodoState = "open" | "in_progress" | "done" | "blocked" | "failed";
export type AgentState = "active" | "reported" | "cancelled";
export type WakeKind = "once" | "interval" | "cron";
export type WakePurpose = "scheduled" | "follow_up" | "watcher";
export type EvidenceKind = "test_output" | "page_snapshot" | "tool_receipt" | "command_output" | "external_confirmation";

export interface InboundMessage {
  readonly channel: FakeChannel;
  readonly messageId: string;
  readonly text: string;
  readonly replyRoute: string;
  readonly atMs: number;
  readonly conversationId: string;
  readonly assistantId: "main";
}

export interface ConversationMessage {
  readonly id: string;
  readonly channel: FakeChannel;
  readonly role: "owner" | "assistant";
  readonly text: string;
  readonly atMs: number;
  readonly conversationId: string;
  readonly assistantId: "main";
  readonly replyRoute?: string;
  readonly inReplyTo?: string;
}

export interface TodoRecord {
  readonly id: string;
  readonly title: string;
  readonly request: string;
  readonly state: TodoState;
  readonly createdAtMs: number;
  readonly updatedAtMs: number;
  readonly reportIds: readonly string[];
  readonly selfReview?: SelfReview;
}

export interface TaskAgentRecord {
  readonly id: string;
  readonly parentId: "main";
  readonly todoId: string;
  readonly scope: string;
  readonly state: AgentState;
  readonly createdAtMs: number;
  readonly reportId?: string;
  readonly canSpawnAgents: false;
  readonly reportRecipient: "main";
}

export interface EvidenceRecord {
  readonly id: string;
  readonly kind: EvidenceKind;
  readonly summary: string;
  readonly atMs: number;
}

export interface AgentReport {
  readonly id: string;
  readonly agentId: string;
  readonly todoId: string;
  readonly recipient: "main";
  readonly summary: string;
  readonly evidence: readonly EvidenceRecord[];
  readonly atMs: number;
}

export interface VerifiedClaim {
  readonly claim: string;
  readonly evidenceIds: readonly string[];
}

export interface SelfReview {
  readonly id: string;
  readonly todoId: string;
  readonly asked: string;
  readonly done: readonly string[];
  readonly verifiedClaims: readonly VerifiedClaim[];
  readonly unverified: readonly string[];
  readonly mistakes: readonly string[];
  readonly evidence: readonly EvidenceRecord[];
  readonly reviewedAtMs: number;
}

export interface RoundSelfReview {
  readonly id: string;
  readonly roundId: string;
  readonly asked: string;
  readonly done: readonly string[];
  readonly verifiedClaims: readonly VerifiedClaim[];
  readonly unverified: readonly string[];
  readonly mistakes: readonly string[];
  readonly evidence: readonly EvidenceRecord[];
  readonly reviewedAtMs: number;
}

export type WakeCondition =
  | { readonly kind: "always" }
  | { readonly kind: "todo_state"; readonly todoId: string; readonly equals: TodoState };

export interface WakeSpec {
  readonly id: string;
  readonly kind: WakeKind;
  readonly dueAtMs?: number;
  readonly intervalMs?: number;
  readonly cron?: string;
  readonly condition?: WakeCondition;
  readonly purpose?: WakePurpose;
  readonly todoId?: string;
  readonly eventId?: string;
}

export interface WakeRecord extends WakeSpec {
  readonly condition: WakeCondition;
  readonly purpose: WakePurpose;
  readonly createdAtMs: number;
  readonly nextAtMs?: number;
  readonly status: "scheduled" | "completed" | "cancelled";
  readonly lastOccurrenceKey?: string;
}

export interface WakeOccurrence {
  readonly id: string;
  readonly wakeId: string;
  readonly dueAtMs: number;
  readonly idempotencyKey: string;
  readonly status: "pending" | "completed";
  readonly claimedAtMs: number;
  readonly completedAtMs?: number;
  readonly result?: unknown;
}

export interface EventWatcher {
  readonly id: string;
  readonly eventName: string;
  readonly todoId?: string;
  readonly fieldEquals?: { readonly field: string; readonly value: string | number | boolean | null };
  readonly enabled: boolean;
  readonly createdAtMs: number;
  readonly createdSeq: number;
}

export interface FakeEvent {
  readonly id: string;
  readonly name: string;
  readonly payload: Readonly<Record<string, string | number | boolean | null>>;
  readonly atMs: number;
}

export interface ApprovalRecord {
  readonly id: string;
  readonly action: ExactExternalAction;
  readonly actionHash: string;
  readonly status: "pending" | "approved" | "rejected" | "expired" | "executed";
  readonly authorization: "explicit" | "exact_grant";
  readonly grantId?: string;
  readonly createdAtMs: number;
  readonly expiresAtMs: number;
  readonly decidedAtMs?: number;
  readonly effectId?: string;
}

export interface ExactGrantRecord {
  readonly id: string;
  readonly label: string;
  readonly actionHash: string;
  readonly actionKind: Exclude<ExactExternalAction["kind"], "money">;
  readonly recipient: string;
  readonly createdAtMs: number;
  readonly expiresAtMs: number;
  readonly revokedAtMs?: number;
  readonly revokedReason?: string;
}

export interface AuditChainResult {
  readonly valid: boolean;
  readonly eventCount: number;
  readonly tipHash: string;
  readonly reason?: string;
}

export interface AssistantMemoryFact {
  readonly id: string;
  readonly key: string;
  readonly value: string;
  readonly confidence: number;
  readonly effectiveConfidence: number;
  readonly source: MemorySource;
  readonly speaker: string;
  readonly conversationId?: string;
}

export interface AssistantSnapshot {
  readonly assistantId: "main";
  readonly ownerId: string;
  readonly conversationId: string;
  readonly messages: readonly ConversationMessage[];
  readonly memory: readonly AssistantMemoryFact[];
  readonly todos: readonly TodoRecord[];
  readonly agents: readonly TaskAgentRecord[];
  readonly reports: readonly AgentReport[];
  readonly roundReviews: readonly RoundSelfReview[];
  readonly wakes: readonly WakeRecord[];
  readonly wakeOccurrences: readonly WakeOccurrence[];
  readonly watchers: readonly EventWatcher[];
  readonly approvals: readonly ApprovalRecord[];
  readonly grants: readonly ExactGrantRecord[];
  readonly audit: readonly { readonly seq: number; readonly atMs: number; readonly type: string; readonly hash: string }[];
}

export interface RememberInput {
  readonly key: string;
  readonly value: string;
  readonly category?: MemoryCategory;
  readonly confidence?: number;
  readonly source?: MemorySource;
  readonly halfLifeDays?: number;
  readonly highImpact?: boolean;
  readonly tags?: readonly string[];
  readonly speaker: string;
  readonly conversationId: string;
  readonly excerpt?: string;
  readonly atMs?: number;
}

export interface MemorySearchResult {
  readonly memory: ScoredMemoryFact;
  readonly source: MemorySource;
  readonly speaker: string;
  readonly conversationId?: string;
}

export interface PersonalAssistantOptions {
  readonly directory: string;
  readonly ownerId: string;
  readonly nowMs?: () => number;
  readonly approvalTtlMs?: number;
}

export interface WakeHandler {
  (wake: WakeRecord, occurrence: WakeOccurrence): Promise<unknown> | unknown;
}
