// Copyright (c) the project owner
import { createHash } from "node:crypto";

function record(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : undefined;
}

function privateText(value: unknown, label: string): string {
  if (typeof value !== "string") return "[REDACTED PRIVATE CONTENT]";
  const digest = createHash("sha256").update(value).digest("hex").slice(0, 16);
  return `[REDACTED ${label}; sha256=${digest}; chars=${value.length}]`;
}

function redactField(output: Record<string, unknown> | undefined, original: Record<string, unknown> | undefined, key: string, label: string): void {
  if (output && original && Object.hasOwn(original, key)) output[key] = privateText(original[key], label);
}

function redactStringList(output: Record<string, unknown> | undefined, original: Record<string, unknown> | undefined, key: string, label: string): void {
  if (!output || !original || !Array.isArray(original[key]) || !Array.isArray(output[key])) return;
  output[key] = (original[key] as unknown[]).map(item => privateText(item, label));
}

function redactEvidence(output: Record<string, unknown> | undefined, original: Record<string, unknown> | undefined, key: string, label: string): void {
  if (!output || !original || !Array.isArray(original[key]) || !Array.isArray(output[key])) return;
  output[key] = (output[key] as unknown[]).map((item, index) => {
    const safe = record((output[key] as unknown[])[index]);
    const raw = record(item);
    if (safe && raw) redactField(safe, raw, "summary", label);
    return safe ?? item;
  });
}

/** Keep event metadata and hashes, but never export private message, memory, report, or event payload text. */
export function redactAuditData(type: string, data: unknown, secretRedact: (value: unknown) => unknown): unknown {
  const safe = record(secretRedact(data));
  const original = record(data);
  if (!safe || !original) return safe ?? secretRedact(data);
  if (type === "assistant.initialized") {
    redactField(safe, original, "ownerId", "PRIVATE OWNER ID");
    redactField(safe, original, "conversationId", "PRIVATE CONVERSATION ID");
  } else if (type === "inbound.received" || type === "assistant.replied") {
    const target = record(safe.message); const source = record(original.message);
    redactField(target, source, "text", "PRIVATE MESSAGE");
    redactField(target, source, "messageId", "PRIVATE MESSAGE ID");
    redactField(target, source, "conversationId", "PRIVATE CONVERSATION ID");
    redactField(target, source, "inReplyTo", "PRIVATE MESSAGE ID");
    if (target && Object.hasOwn(target, "replyRoute")) target.replyRoute = privateText(source?.replyRoute, "PRIVATE REPLY ROUTE");
  } else if (type === "todo.created") {
    const target = record(safe.todo); const source = record(original.todo);
    redactField(target, source, "title", "PRIVATE TODO TITLE");
    redactField(target, source, "request", "PRIVATE TODO REQUEST");
  } else if (type === "todo.state_changed") {
    redactField(safe, original, "reason", "PRIVATE TODO STATE REASON");
  } else if (type === "task_agent.spawned") {
    const target = record(safe.agent); const source = record(original.agent);
    redactField(target, source, "scope", "PRIVATE TASK SCOPE");
  } else if (type === "event_watcher.registered") {
    redactField(safe.watcher as Record<string, unknown> | undefined, record(original.watcher), "eventName", "PRIVATE EVENT NAME");
  } else if (type === "agent.reported") {
    const target = record(safe.report); const source = record(original.report);
    redactField(target, source, "summary", "PRIVATE AGENT REPORT");
    redactEvidence(target, source, "evidence", "PRIVATE REPORT EVIDENCE");
  } else if (type === "self_review.recorded" || type === "round_review.recorded") {
    const target = record(safe.review); const source = record(original.review);
    redactField(target, source, "asked", "PRIVATE REVIEW REQUEST");
    redactStringList(target, source, "done", "PRIVATE VERIFIED CLAIM");
    redactStringList(target, source, "unverified", "PRIVATE UNVERIFIED CLAIM");
    redactStringList(target, source, "mistakes", "PRIVATE REVIEW NOTE");
    redactEvidence(target, source, "evidence", "PRIVATE REVIEW EVIDENCE");
    if (target && source && Array.isArray(source.verifiedClaims) && Array.isArray(target.verifiedClaims)) {
      target.verifiedClaims = (source.verifiedClaims as unknown[]).map((claim, index) => {
        const safeClaim = record((target.verifiedClaims as unknown[])[index]);
        const rawClaim = record(claim);
        if (safeClaim && rawClaim) redactField(safeClaim, rawClaim, "claim", "PRIVATE VERIFIED CLAIM");
        return safeClaim ?? claim;
      });
    }
  } else if (type === "memory.fact_added") {
    const target = record(safe.input); const source = record(original.input);
    redactField(target, source, "key", "PRIVATE MEMORY KEY");
    redactField(target, source, "value", "PRIVATE MEMORY VALUE");
    redactStringList(target, source, "tags", "PRIVATE MEMORY TAG");
    const targetProvenance = target ? record(target.provenance) : undefined;
    const sourceProvenance = source ? record(source.provenance) : undefined;
    redactField(targetProvenance, sourceProvenance, "speaker", "PRIVATE MEMORY SPEAKER");
    redactField(targetProvenance, sourceProvenance, "conversationId", "PRIVATE CONVERSATION ID");
    redactField(targetProvenance, sourceProvenance, "excerpt", "PRIVATE MEMORY EXCERPT");
  } else if (type === "external_action.requested") {
    const target = record(safe.approval); const source = record(original.approval);
    const targetAction = target ? record(target.action) : undefined;
    const sourceAction = source ? record(source.action) : undefined;
    redactField(targetAction, sourceAction, "recipient", "PRIVATE ACTION RECIPIENT");
    redactField(targetAction, sourceAction, "exactWords", "EXACT APPROVED WORDS");
    redactField(targetAction, sourceAction, "exactData", "EXACT SHARED DATA");
    redactField(targetAction, sourceAction, "amountMinor", "PRIVATE ACTION AMOUNT");
  } else if (type === "external_action.grant_created") {
    const target = record(safe.grant); const source = record(original.grant);
    redactField(target, source, "label", "PRIVATE GRANT LABEL");
    redactField(target, source, "recipient", "PRIVATE ACTION RECIPIENT");
  } else if (type === "external_action.grant_revoked") {
    redactField(safe, original, "reason", "PRIVATE GRANT REVOCATION REASON");
  } else if (type === "wake.failed") {
    redactField(safe, original, "error", "PRIVATE WAKE ERROR");
  } else if (type === "effect.attempt_failed") {
    redactField(safe, original, "error", "PRIVATE EFFECT ERROR");
  } else if (type === "fake_event.received") {
    const target = record(safe.event); const source = record(original.event);
    redactField(target, source, "name", "PRIVATE FAKE EVENT NAME");
    if (target && source && Object.hasOwn(source, "payload")) target.payload = privateText(JSON.stringify(source.payload), "FAKE EVENT PAYLOAD");
  }
  return safe;
}
