#!/usr/bin/env node
// Copyright (c) the project owner
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { JsonlOutcomeJournal, OutcomeLedger } from "../packages/outcome-ledger/dist/index.js";

const root = mkdtempSync(join(tmpdir(), "oi-recovery-drill-"));
const source = join(root, "source"), broken = join(root, "broken-copy"), recovered = join(root, "recovered-copy");
const hash = value => createHash("sha256").update(JSON.stringify(value)).digest("hex");
const audit = n => ({ kind: "recovery.fixture", atMs: n, actor: "fixture", details: { n } });
try {
  const journal = new JsonlOutcomeJournal(source);
  const ledger = new OutcomeLedger({ journal, nowMs: () => 10 });
  ledger.openTask({ taskId: "drill", ownerId: "fixture", requestText: "Recovery fixture", initialFollowUpMs: 5 });
  ledger.recordAudit(audit(10)); journal.writeSnapshot(); ledger.recordAudit(audit(11));
  const expected = hash([...journal.replay({ full: true })]);
  cpSync(source, broken, { recursive: true });
  const last = readdirSync(broken).filter(f => /^\d{12}\.jsonl$/.test(f)).sort().at(-1);
  const target = join(broken, last);
  writeFileSync(target, readFileSync(target).subarray(0, -8));
  assert.throws(() => [...new JsonlOutcomeJournal(broken).replay()], /Incomplete committed journal segment/);
  cpSync(source, recovered, { recursive: true });
  const restored = new JsonlOutcomeJournal(recovered);
  assert.equal(hash([...restored.replay({ full: true })]), expected);
  const reopened = new OutcomeLedger({ journal: restored, nowMs: () => 20 });
  assert.equal(reopened.pendingWakes().length, 1);
  assert.equal(reopened.auditRecords().length, 2);
  reopened.recordAudit(audit(12));
  assert.equal(new OutcomeLedger({ journal: new JsonlOutcomeJournal(recovered) }).auditRecords().length, 3);
  assert.equal(hash([...journal.replay({ full: true })]), expected);
  console.log("Recovery drill passed: rejected a torn committed tail, restored a separate verified backup, replayed its wake, and safely appended. Original untouched.");
} finally { rmSync(root, { recursive: true, force: true }); }
