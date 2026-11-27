// Copyright (c) the project owner

import { closeSync, existsSync, fsyncSync, mkdirSync, openSync, readFileSync, renameSync, writeSync } from "node:fs";
import { dirname } from "node:path";
import type { MemoryFact, MemoryPersistenceBackend, MemorySnapshot } from "./types.js";

function hydrateFact(f: MemoryFact): MemoryFact {
  const fallbackTs = f.createdAt || new Date(0).toISOString();
  return {
    ...f,
    highImpact: Boolean(f.highImpact),
    lastVerifiedAt: typeof f.lastVerifiedAt === "string" ? f.lastVerifiedAt : fallbackTs,
    needsReverify: Boolean(f.needsReverify),
    provenance: f.provenance
      ? { ...f.provenance }
      : { timestamp: fallbackTs, speaker: "owner" },
    history: Array.isArray(f.history)
      ? f.history.map((h) => ({
          ...h,
          ...(h.provenance ? { provenance: { ...h.provenance } } : {}),
          ...(h.relatedFactIds ? { relatedFactIds: [...h.relatedFactIds] } : {}),
        }))
      : [],
    tags: Array.isArray(f.tags) ? [...f.tags] : [],
    supersedesIds: Array.isArray(f.supersedesIds) ? [...f.supersedesIds] : [],
  };
}

/**
 * Atomic JSON-file persistence backend for MemoryStore.
 * Writes to `<filePath>.tmp.<pid>` with fsync before renaming over `<filePath>`.
 */
export class JsonFileMemoryBackend implements MemoryPersistenceBackend {
  public readonly filePath: string;

  constructor(filePath: string) {
    this.filePath = filePath;
  }

  load(): MemorySnapshot | undefined {
    if (!existsSync(this.filePath)) {
      return undefined;
    }
    const raw = readFileSync(this.filePath, "utf8").trim();
    if (!raw) {
      return undefined;
    }
    const parsed = JSON.parse(raw) as Partial<MemorySnapshot>;
    if (parsed.version !== 1 || !Array.isArray(parsed.facts)) {
      throw new Error(`Invalid memory snapshot format in ${this.filePath}`);
    }
    return {
      version: 1,
      savedAt: typeof parsed.savedAt === "string" ? parsed.savedAt : new Date(0).toISOString(),
      facts: parsed.facts.map((f) => hydrateFact(f)),
    };
  }

  save(snapshot: MemorySnapshot): void {
    const dir = dirname(this.filePath);
    mkdirSync(dir, { recursive: true });
    const tmpPath = `${this.filePath}.tmp.${process.pid}.${Date.now()}`;
    const payload = JSON.stringify(snapshot, null, 2) + "\n";
    const fd = openSync(tmpPath, "w", 0o600);
    try {
      writeSync(fd, payload, 0, "utf8");
      fsyncSync(fd);
    } finally {
      closeSync(fd);
    }
    renameSync(tmpPath, this.filePath);
  }
}

/**
 * In-memory persistence backend useful for isolated tests.
 */
export class InMemoryBackend implements MemoryPersistenceBackend {
  private snapshot: MemorySnapshot | undefined;

  load(): MemorySnapshot | undefined {
    if (!this.snapshot) return undefined;
    return JSON.parse(JSON.stringify(this.snapshot)) as MemorySnapshot;
  }

  save(snapshot: MemorySnapshot): void {
    this.snapshot = JSON.parse(JSON.stringify(snapshot)) as MemorySnapshot;
  }
}
