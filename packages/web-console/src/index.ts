// Copyright (c) the project owner
export type Locale = "en" | "es";
import type { ConsoleSnapshot } from "@open-instinct/api-mcp";
export type ConsoleState = ConsoleSnapshot & { readonly readOnly?: boolean; readonly ownerActions?: boolean };
export type ConsoleAction = { kind: "chat"; text: string } |
  { kind: "approve" | "reject" | "revoke"; id: string; targetType?: "approval" | "skill" };
export interface ConsolePort {
  snapshot(): ConsoleState;
  subscribe(onChange: (state: ConsoleState) => void): () => void;
  dispatch(action: ConsoleAction): void | Promise<void>;
}
const copy = {
  en: { chat: "Chat", agents: "Live agent graph", timeline: "Run timeline", memory: "Memory why-trace", approvals: "Approvals", permissions: "Permissions", send: "Send", approve: "Approve", reject: "Reject", revoke: "Revoke", locale: "Language", error: "Action did not complete." },
  es: { chat: "Conversación", agents: "Grafo de agentes en vivo", timeline: "Cronología", memory: "Razón del recuerdo", approvals: "Aprobaciones", permissions: "Permisos", send: "Enviar", approve: "Aprobar", reject: "Rechazar", revoke: "Revocar", locale: "Idioma", error: "No se completó la acción." },
} as const;
const html = (value: string) => value.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const section = (name: string, body: string) => `<section aria-label="${html(name)}"><h2>${html(name)}</h2>${body}</section>`;
const rows = <T>(data: readonly T[], row: (item: T) => string) => `<ul>${data.map(item => `<li>${row(item)}</li>`).join("")}</ul>`;

export function renderChat(state: ConsoleState, locale: Locale) {
  const t = copy[locale];
  return section(t.chat, rows(state.chat, m => `<strong>${html(m.speaker)}</strong>: ${html(m.text)}`) +
    (state.readOnly ? "" : `<form data-chat><label>${t.chat} <input name="message" required maxlength="4000"></label><button>${t.send}</button></form>`));
}
export function renderAgentGraph(state: ConsoleState, locale: Locale) {
  return section(copy[locale].agents, rows(state.agents, a =>
    `${a.parentId ? `${html(a.parentId)} → ` : ""}<strong>${html(a.id)}</strong> (${html(a.state)})`));
}
export function renderTimeline(state: ConsoleState, locale: Locale) {
  return section(copy[locale].timeline, `<ol>${state.timeline.map(e => `<li><time>${html(e.at)}</time> ${html(e.event)}</li>`).join("")}</ol>`);
}
export function renderMemory(state: ConsoleState, locale: Locale) {
  return section(copy[locale].memory, rows(state.memory, m => `<details><summary>${html(m.note)}</summary>${html(m.why)}</details>`));
}
export function renderInbox(state: ConsoleState, locale: Locale) {
  const t = copy[locale];
  const button = (kind: "approve" | "reject" | "revoke", id: string, type: "approval" | "skill" = "approval") =>
    state.readOnly && (!state.ownerActions || kind === "revoke") ? "" :
      ` <button type="button" data-action="${kind}" data-id="${html(id)}" data-target-type="${type === "skill" ? "skill" : "approval"}">${type === "skill" && kind === "approve" ? (locale === "en" ? "Promote" : "Promover") : t[kind]}</button>`;
  return section(t.approvals, rows(state.approvals, a => html(a.label) + button("approve", a.id, a.targetType) + button("reject", a.id, a.targetType))) +
    section(t.permissions, rows(state.permissions, p => html(p.label) + button("revoke", p.id)));
}
export function renderConsole(state: ConsoleState, locale: Locale = "en") {
  return `<main lang="${locale}"><label>${copy[locale].locale} <select data-locale><option value="en"${locale === "en" ? " selected" : ""}>English</option><option value="es"${locale === "es" ? " selected" : ""}>Español</option></select></label><p role="status" data-status></p>` +
    renderChat(state, locale) + renderAgentGraph(state, locale) + renderTimeline(state, locale) +
    renderMemory(state, locale) + renderInbox(state, locale) + "</main>";
}

/** Mounting needs an explicit port; no fetch, WebSocket, or credential handling. */
export function mountConsole(root: HTMLElement, port: ConsolePort, initialLocale: Locale = "en"): () => void {
  let state = port.snapshot();
  let locale = initialLocale;
  const paint = () => {
    const draft = root.querySelector<HTMLInputElement>('input[name="message"]')?.value;
    root.innerHTML = renderConsole(state, locale);
    if (draft) root.querySelector<HTMLInputElement>('input[name="message"]')!.value = draft;
  };
  async function dispatch(action: ConsoleAction) {
    try { await port.dispatch(action); } catch {
      const status = root.querySelector("[data-status]");
      if (status) status.textContent = copy[locale].error;
    }
  }
  const submit = (event: Event) => {
    const form = event.target;
    if (!(form instanceof HTMLFormElement) || !form.matches("[data-chat]")) return;
    event.preventDefault();
    const input = form.querySelector<HTMLInputElement>('input[name="message"]');
    const text = input?.value.trim();
    if (input && text) { input.value = ""; dispatch({ kind: "chat", text }); }
  };
  const click = (event: Event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const button = target.closest<HTMLButtonElement>("button[data-action]");
    const kind = button?.dataset.action;
    const id = button?.dataset.id;
    if (id && (kind === "approve" || kind === "reject" || kind === "revoke")) void dispatch({ kind, id, ...(button?.dataset.targetType === "skill" ? { targetType: "skill" } : {}) });
  };
  const change = (event: Event) => {
    const target = event.target;
    if (!(target instanceof HTMLSelectElement) || !target.matches("[data-locale]")) return;
    if (target.value === "en" || target.value === "es") { locale = target.value; paint(); }
  };
  paint();
  const unsubscribe = port.subscribe(next => { state = next; paint(); });
  root.addEventListener("submit", submit);
  root.addEventListener("click", click);
  root.addEventListener("change", change);
  return () => {
    unsubscribe();
    root.removeEventListener("submit", submit);
    root.removeEventListener("click", click);
    root.removeEventListener("change", change);
  };
}

export class MockConsolePort implements ConsolePort {
  private state: ConsoleState;
  readonly actions: ConsoleAction[] = [];
  private readonly listeners = new Set<(state: ConsoleState) => void>();
  constructor(state: ConsoleState) { this.state = structuredClone(state); }
  snapshot() { return structuredClone(this.state); }
  subscribe(listener: (state: ConsoleState) => void) {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  }
  publish(state: ConsoleState) {
    this.state = structuredClone(state);
    for (const listener of this.listeners) listener(this.snapshot());
  }
  dispatch(action: ConsoleAction) {
    this.actions.push(structuredClone(action));
    const state = this.state;
    if (action.kind === "chat") this.publish({ ...state, chat: [...state.chat, { speaker: "Owner", text: action.text }] });
    else if (action.kind === "revoke") this.publish({ ...state, permissions: state.permissions.filter(p => p.id !== action.id) });
    else this.publish({ ...state, approvals: state.approvals.filter(a => a.id !== action.id) });
  }
}

export * from "./api-port.js";
