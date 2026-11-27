// Copyright (c) the project owner
import type { ConsolePort, ConsoleState } from "./index.js";

type Observer = (state: ConsoleState) => void;
const empty: ConsoleState = { chat: [], agents: [], timeline: [], memory: [], approvals: [], permissions: [], readOnly: true };
function parseSnapshot(value: unknown): ConsoleState {
  if (!value || typeof value !== "object") throw new Error("Invalid console snapshot");
  const snapshot = value as Record<string, unknown>;
  const keys = { chat: ["speaker", "text"], agents: ["id", "state"], timeline: ["at", "event"], memory: ["note", "why"], approvals: ["id", "label"], permissions: ["id", "label"] };
  for (const [key, fields] of Object.entries(keys)) {
    const items = snapshot[key];
    if (!Array.isArray(items) || items.length > 5_000 || !items.every(row => row && fields.every(field => typeof row[field] === "string") &&
        (key !== "agents" || row.parentId === undefined || typeof row.parentId === "string"))) throw new Error("Invalid console snapshot");
  }
  return { ...(value as ConsoleState), readOnly: true };
}

/** Read-only live snapshot port. Prefer same-origin URLs in browser; no auth token is persisted. */
export class ApiConsolePort implements ConsolePort {
  #state: ConsoleState = empty;
  #fingerprint?: string;
  readonly #listeners = new Set<Observer>();
  #timer?: ReturnType<typeof setInterval>;
  #active?: Promise<void>;
  readonly #endpoint: string;
  readonly #request: typeof fetch;
  constructor(private readonly options: { bearer: string; loopbackOrigin?: string; intervalMs?: number; fetch?: typeof fetch; onError?: (error: unknown) => void }) {
    if (!options.bearer || /\s/.test(options.bearer)) throw new Error("Set a local API bearer");
    if (options.loopbackOrigin) {
      const url = new URL(options.loopbackOrigin);
      if (url.protocol !== "http:" || url.hostname !== "127.0.0.1" || url.origin !== options.loopbackOrigin) throw new Error("Expected an exact IPv4 loopback origin");
    }
    const interval = options.intervalMs ?? 1000;
    if (!Number.isSafeInteger(interval) || interval < 50 || interval > 60_000) throw new Error("Invalid console polling interval");
    this.#endpoint = `${options.loopbackOrigin ?? ""}/console/state`;
    this.#request = options.fetch ?? globalThis.fetch.bind(globalThis);
  }
  snapshot() { return structuredClone(this.#state); }
  subscribe(listener: Observer) {
    this.#listeners.add(listener);
    if (!this.#timer) {
      this.#timer = setInterval(() => this.#poll(), this.options.intervalMs ?? 1000);
      this.#poll();
    }
    return () => {
      this.#listeners.delete(listener);
      if (!this.#listeners.size && this.#timer) { clearInterval(this.#timer); this.#timer = undefined; }
    };
  }
  dispatch(): never { throw new Error("Live console endpoint is read-only"); }
  #poll() { void this.refresh().catch(error => { try { this.options.onError?.(error); } catch { /* observer error */ } }); }
  refresh(): Promise<void> {
    if (!this.#active) this.#active = this.#read().finally(() => { this.#active = undefined; });
    return this.#active;
  }
  async #read() {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5_000);
    try {
      const response = await this.#request(this.#endpoint, { headers: { authorization: `Bearer ${this.options.bearer}` }, signal: controller.signal,
        redirect: "error", cache: "no-store", credentials: "omit" });
      if (!response.ok) throw new Error(`Console request failed (${response.status})`);
      const parsed = parseSnapshot(await response.json());
      const fingerprint = JSON.stringify(parsed);
      if (fingerprint === this.#fingerprint) return;
      this.#fingerprint = fingerprint;
      this.#state = parsed;
      for (const listener of this.#listeners) listener(this.snapshot());
    } finally { clearTimeout(timer); }
  }
}
