// Copyright (c) the project owner
import type { ConsoleAction, ConsolePort, ConsoleState } from "./index.js";

type Observer = (state: ConsoleState) => void;
const empty: ConsoleState = { chat: [], agents: [], timeline: [], memory: [], approvals: [], permissions: [], readOnly: true, connection: "connecting" };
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
  #etag?: string;
  readonly #listeners = new Set<Observer>();
  #timer?: ReturnType<typeof setInterval>;
  #active?: Promise<void>;
  readonly #base: string;
  readonly #busy = new Set<string>();
  readonly #request: typeof fetch;
  constructor(private readonly options: { bearer: string; ownerToken?: string; loopbackOrigin?: string; intervalMs?: number; fetch?: typeof fetch; onError?: (error: unknown) => void }) {
    if (!options.bearer || /\s/.test(options.bearer)) throw new Error("Set a local API bearer");
    if (options.loopbackOrigin) {
      const url = new URL(options.loopbackOrigin);
      if (url.protocol !== "http:" || url.hostname !== "127.0.0.1" || url.origin !== options.loopbackOrigin) throw new Error("Expected an exact IPv4 loopback origin");
    }
    const interval = options.intervalMs ?? 1000;
    if (!Number.isSafeInteger(interval) || interval < 50 || interval > 60_000) throw new Error("Invalid console polling interval");
    this.#base = options.loopbackOrigin ?? "";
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
  dispatch(action?: ConsoleAction): Promise<void> {
    if (!this.options.ownerToken || !action || (action.kind !== "approve" && action.kind !== "reject")) throw new Error("Live console action is read-only without owner authentication");
    const type = action.targetType === "skill" ? "skill" : "approval";
    const key = JSON.stringify([type, action.id]);
    if (this.#busy.has(key)) throw new Error("Decision already in flight");
    this.#busy.add(key);
    return this.#sendDecision({ type, id: action.id, choice: action.kind }).finally(() => { this.#busy.delete(key); });
  }
  async #sendDecision(input: { type: "approval" | "skill"; id: string; choice: "approve" | "reject" }) {
    const post = (path: string, body: unknown) => this.#request(`${this.#base}${path}`, {
      method: "POST", signal: AbortSignal.timeout(5_000), redirect: "error", cache: "no-store", credentials: "omit",
      headers: { authorization: `Bearer ${this.options.bearer}`, "x-oi-owner-token": this.options.ownerToken!, "content-type": "application/json" }, body: JSON.stringify(body),
    });
    const response = await post("/owner/challenge", input);
    if (!response.ok) throw new Error(`Owner challenge failed (${response.status})`);
    const { nonce } = await response.json() as { nonce?: unknown };
    if (typeof nonce !== "string" || !/^[\w-]{32}$/.test(nonce)) throw new Error("Invalid owner challenge");
    const decision = await post("/owner/decision", { ...input, nonce });
    if (!decision.ok) throw new Error(`Owner decision failed (${decision.status})`);
    if (this.#active) await this.#active.catch(() => {});
    await this.refresh().catch(() => {}); // a refresh failure cannot undo a committed decision
  }
  #poll() { void this.refresh().catch(error => { try { this.options.onError?.(error); } catch { /* observer error */ } }); }
  refresh(): Promise<void> {
    if (!this.#active) this.#active = this.#read().finally(() => { this.#active = undefined; });
    return this.#active;
  }
  #publish(state: ConsoleState) {
    this.#state = state;
    for (const listener of this.#listeners) listener(this.snapshot());
  }
  async #read() {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5_000);
    try {
      const response = await this.#request(`${this.#base}/console/state`, { headers: { authorization: `Bearer ${this.options.bearer}`, ...(this.#etag ? { "if-none-match": this.#etag } : {}) }, signal: controller.signal,
        redirect: "error", cache: "no-store", credentials: "omit" });
      if (response.status === 304 && this.#etag) {
        if (this.#state.connection !== "current") this.#publish({ ...this.#state, connection: "current" });
        return;
      }
      if (!response.ok) throw new Error(`Console request failed (${response.status})`);
      const parsed = { ...parseSnapshot(await response.json()), ownerActions: Boolean(this.options.ownerToken) };
      this.#etag = response.headers.get("etag") ?? undefined;
      const fingerprint = this.#etag ?? JSON.stringify(parsed);
      if (fingerprint === this.#fingerprint && this.#state.connection === "current") return;
      this.#fingerprint = fingerprint;
      this.#publish({ ...parsed, connection: "current" });
    } catch (error) {
      if (this.#state.connection !== "unavailable") this.#publish({ ...this.#state, connection: "unavailable" });
      throw error;
    } finally { clearTimeout(timer); }
  }
}
