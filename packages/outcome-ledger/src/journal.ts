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
  *replay(options: { full?: boolean } = {}): Iterable<JournalRow> {
    const files = this.#files();
    for (const [i, name] of files.entries()) if (name !== this.#name(i + 1)) throw new Error("Journal sequence gap");
    let after = 0;
    if (!options.full) {
      const checkpoint = readdirSync(this.directory).filter(name => /^snapshot-\d{12}\.json$/.test(name)).sort().at(-1);
      if (checkpoint) {
        after = Number(checkpoint.slice(9, 21));
        const decoded = this.#decode(readFileSync(join(this.directory, checkpoint), "utf8"));
        const snapshot = JSON.parse(decoded) as { through: number; rows: unknown[] };
        if (snapshot.through !== after || after > files.length || !Array.isArray(snapshot.rows)) throw new Error("Invalid journal snapshot boundary");
        for (const row of snapshot.rows) yield this.#validate(row);
      }
    }
    for (const name of files.slice(after)) {
      const text = readFileSync(join(this.directory, name), "utf8");
      if (!text.endsWith("\n")) throw new Error("Incomplete committed journal segment");
      const [first, ...tail] = text.slice(0, -1).split("\n");
      const envelope = JSON.parse(first!);
      if (envelope?.format === "oi-segment-v2") {
        if (typeof envelope.digest !== "string" || hash(tail.join("\n")) !== envelope.digest) throw new Error("Journal segment digest mismatch");
        for (const line of tail) yield this.#validate(JSON.parse(line));
      } else {
        yield this.#validate(envelope);
        for (const line of tail) yield this.#validate(JSON.parse(line));
      }
    }
  }
  #validate(raw: unknown): JournalRow {
    const row = raw as JournalRow;
    if (!row || (row.kind === "task" ? typeof row.task?.taskId !== "string" || !Array.isArray(row.task.followUps)
        : row.kind === "audit" ? !row.entry || typeof row.entry.actor !== "string"
        : row.kind !== "effect" || typeof row.effect?.key !== "string")) throw new Error("Invalid journal record");
    return row;
  }
  #decode(text: string): string {
    const envelope = JSON.parse(text);
    if (envelope?.format !== "oi-snapshot-v1" || typeof envelope.payload !== "string" || hash(envelope.payload) !== envelope.digest) {
      throw new Error("Journal snapshot digest mismatch");
    }
    return envelope.payload;
  }
  /** Single-writer checkpoint; tasks and effects are compacted, audit order is retained. Old segments are not deleted. */
  writeSnapshot(): number {
    if (this.#poisoned || this.#seq !== this.#files().length) throw new Error("Reopen journal before snapshot");
    if (!this.#seq) return 0;
    const name = `snapshot-${String(this.#seq).padStart(12, "0")}.json`;
    try { this.#decode(readFileSync(join(this.directory, name), "utf8")); return this.#seq; }
    catch (error) { if (!missing(error)) throw error; }
    const tasks = new Map<string, JournalRow>(), effects = new Map<string, JournalRow>();
    const audit: JournalRow[] = [];
    for (const row of this.replay()) {
      if (row.kind === "task") tasks.set(row.task.taskId, row);
      else if (row.kind === "effect") effects.set(row.effect.key, row);
      else audit.push(row);
    }
    const payload = JSON.stringify({ through: this.#seq, rows: [...tasks.values(), ...effects.values(), ...audit] });
    this.#publish(this.directory, name, JSON.stringify({ format: "oi-snapshot-v1", digest: hash(payload), payload }));
    return this.#seq;
  }
  append(rows: readonly JournalRow[]): void {
    if (!rows.length) return;
    if (this.#poisoned) throw new Error("Reopen journal after an uncertain write");
    const body = rows.map(row => JSON.stringify(row)).join("\n");
    const header = JSON.stringify({ format: "oi-segment-v2", digest: hash(body) });
    try { this.#publish(this.directory, this.#name(this.#seq + 1), `${header}\n${body}\n`); }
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
