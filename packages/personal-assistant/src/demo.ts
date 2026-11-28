// Copyright (c) the project owner
import { FakeChannelAdapters, FakeExternalSender, FakeOwnerNotifier } from "./fakes.js";
import { PersonalAssistant, verifyRedactedAuditExport } from "./runtime.js";

export interface FakeDemoResult {
  readonly conversationId: string;
  readonly inboundMessages: number;
  readonly todoId: string;
  readonly reportId: string;
  readonly approvalStatus: string;
  readonly fakeSendCalls: number;
  readonly followUpNotifications: number;
  readonly auditValid: boolean;
  readonly auditExportValid: boolean;
  readonly auditEvents: number;
}

/** Full fake-only example: inbound -> parent-owned agent -> report -> exact approval -> send -> follow-up -> audit. */
export async function runFakeEndToEndDemo(directory: string, nowMs: () => number = () => Date.UTC(2026, 10, 27, 12, 0, 0)): Promise<FakeDemoResult> {
  let currentMs = nowMs();
  const clock = () => currentMs;
  const assistant = new PersonalAssistant({ directory, ownerId: "fixture-owner", nowMs: clock });
  try {
    const channels = new FakeChannelAdapters(assistant);
    const external = new FakeExternalSender(nowMs);
    const notifier = new FakeOwnerNotifier();
    channels.receive({ channel: "email", messageId: "email-demo-1", text: "Prepare a short update for the synthetic vendor." });
    channels.receive({ channel: "chat", messageId: "chat-demo-1", text: "Use the same assistant state across channels." });
    const todo = assistant.createTodo({ id: "demo-vendor-update", title: "Prepare vendor update", request: "Draft a one-time update and retain a proof trail." });
    const agent = assistant.spawnTaskAgent({ id: "demo-writer", todoId: todo.id, scope: "Draft only the update; report only to main; do not send." });
    const report = assistant.reportFromAgent({
      agentId: agent.id,
      summary: "Draft reviewed locally; no real recipient was contacted.",
      evidence: [{ id: "draft-check", kind: "test_output", summary: "Fake draft fixture produced and checked." }],
    });
    const action = { kind: "owner_message", recipient: "vendor@example.test", exactWords: "The synthetic update is ready for your review." } as const;
    const approval = assistant.requestExternalAction(action, { id: "demo-send-approval" });
    if (approval.status !== "pending" || external.calls.length !== 0) throw new Error("Fake action bypassed explicit approval");
    assistant.approveAction(approval.id);
    await assistant.executeApprovedAction(approval.id, external);
    await assistant.executeApprovedAction(approval.id, external);
    const dueAtMs = currentMs + 60_000;
    assistant.scheduleFollowUp(todo.id, dueAtMs, "demo-follow-up");
    currentMs = dueAtMs;
    const early = await assistant.runDueWakes(dueAtMs, (wake, occurrence) => notifier.notify(wake.id, `Follow up on ${wake.todoId}.`, occurrence.idempotencyKey));
    if (early.completed !== 0) throw new Error("Follow-up fired before its todo condition was true");
    const review = assistant.recordSelfReview({
      todoId: todo.id,
      asked: "Draft the exact vendor update and keep a verifiable audit.",
      done: ["The fake external sender recorded one idempotent delivery."],
      verifiedClaims: [{ claim: "The fake external sender recorded one idempotent delivery.", evidenceIds: ["send-proof"] }],
      unverified: ["No real vendor response was checked."],
      mistakes: [],
      evidence: [{ id: "send-proof", kind: "tool_receipt", summary: "One fake delivery receipt; repeated effect key did not duplicate." }],
    });
    assistant.completeTodo(todo.id, review.id);
    const followUp = await assistant.runDueWakes(dueAtMs, (wake, occurrence) => notifier.notify(wake.id, `Follow up on ${wake.todoId}.`, occurrence.idempotencyKey));
    const audit = assistant.verifyAudit();
    const auditExportValid = verifyRedactedAuditExport(assistant.exportAudit()).valid;
    const snapshot = assistant.snapshot();
    if (!audit.valid || !auditExportValid || followUp.completed !== 1) throw new Error("Fake end-to-end audit or follow-up verification failed");
    return Object.freeze({
      conversationId: snapshot.conversationId,
      inboundMessages: snapshot.messages.filter(message => message.role === "owner").length,
      todoId: todo.id,
      reportId: report.id,
      approvalStatus: assistant.snapshot().approvals.find(item => item.id === approval.id)?.status ?? "missing",
      fakeSendCalls: external.calls.length,
      followUpNotifications: notifier.notifications.length,
      auditValid: audit.valid,
      auditExportValid,
      auditEvents: audit.eventCount,
    });
  } finally { assistant.close(); }
}
