// Copyright (c) the project owner
import { createHash, randomUUID } from "node:crypto";
import { closeSync, fsyncSync, linkSync, mkdirSync, openSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { WakeEffectRecord } from "./wake-effects.js";
import type { OutcomeTaskRecord } from "./ledger.js";
import type { OwnerPolicyAuditEntry } from "@open-instinct/owner-policy";

export type OutcomeAudit = OwnerPolicyAuditEntry | { kind: string; atMs: number; actor: string; details: Record<string, unknown> };
export type JournalRow = { kind: "task"; task: OutcomeTaskRecord } | { kind: "audit"; entry: OutcomeAudit } | { kind: "effect"; effect: WakeEffectRecord };
export interface OutcomeJournal { replay(): Iterable<JournalRow>; append(rows: readonly JournalRow[]): void }
const hash = (text: string) => createHash("sha256").update(text).digest("hex");
const segment = /^\d{12}\.jsonl$/;
const missing = (e: unknown) => (e as NodeJS.ErrnoException)?.code === "ENOENT";

/** A single-writer log of immutable JSONL transaction segments. Commit is atomic publication of a fully synced file. */
export class JsonlOutcomeJournal implements OutcomeJournal {
  #seq: number;
  #poisoned = false;
  readonly #blobs: string;
  constructor(readonly directory: string) {
    mkdirSync(directory, { recursive: true, mode: 0o700 });
    this.#blobs = join(directory, "blobs");
    mkdirSync(this.#blobs, { mode: 0o700, recursive: true });
    this.#seq = this.#files().length;
  }
  #files() { return readdirSync(this.directory).filter(name => segment.test(name)).sort(); }
  #name(seq: number) { return `${String(seq).padStart(12, "0")}.jsonl`; }
  *replay(): Iterable<JournalRow> {
    let seq = 1;
    for (const name of this.#files()) {
      if (name !== this.#name(seq++)) throw new Error("Journal sequence gap");
      const text = readFileSync(join(this.directory, name), "utf8");
      if (!text.endsWith("\n")) throw new Error("Incomplete committed journal segment");
      for (const line of text.trimEnd().split("\n")) {
        const row = JSON.parse(line) as JournalRow;
        if (!row || (row.kind === "task" ? typeof row.task?.taskId !== "string" : row.kind === "audit" ? !row.entry : row.kind !== "effect" || typeof row.effect?.key !== "string")) throw new Error("Invalid journal record");
        yield row;
      }
    }
  }
  append(rows: readonly JournalRow[]): void {
    if (!rows.length) return;
    if (this.#poisoned) throw new Error("Reopen journal after an uncertain write");
    try { this.#publish(this.directory, this.#name(this.#seq + 1), rows.map(row => JSON.stringify(row)).join("\n") + "\n"); }
    catch (error) { this.#poisoned = true; throw error; }
    this.#seq++;
  }
  #publish(dir: string, name: string, text: string): void {
    const tmp = join(dir, `.pending-${randomUUID()}`);
    const fd = openSync(tmp, "wx", 0o600);
    try {
      try { writeFileSync(fd, text, "utf8"); fsyncSync(fd); } finally { closeSync(fd); }
      linkSync(tmp, join(dir, name)); // never clobber an existing committed segment
      const directory = openSync(dir, "r");
      try { fsyncSync(directory); } finally { closeSync(directory); }
    } finally { unlinkSync(tmp); }
  }
  /** Backing storage for eval-harness ContentHashArtifactStore; its ref and data formats are unchanged. */
  persistBlob(blob: { ref: string; data: string }): void {
    if (blob.ref !== `sha256:${hash(blob.data)}`) throw new Error("Blob digest mismatch");
    const name = blob.ref.slice(7);
    if (this.readBlob(blob.ref) !== undefined) return;
    this.#publish(this.#blobs, name, blob.data);
  }
  readBlob(ref: string): string | undefined {
    if (!/^sha256:[0-9a-f]{64}$/.test(ref)) throw new Error("Invalid blob reference");
    try {
      const data = readFileSync(join(this.#blobs, ref.slice(7)), "utf8");
      if (`sha256:${hash(data)}` !== ref) throw new Error("Blob digest mismatch");
      return data;
    } catch (error) { if (missing(error)) return undefined; throw error; }
  }
}
