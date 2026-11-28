// Copyright (c) the project owner
export type Locale = "en" | "es" | "ar";
import type { ConsoleLedgerItem, ConsoleSnapshot, ConsoleTraceSpan } from "@open-instinct/api-mcp";
export type ConsoleTraceNode = ConsoleTraceSpan;
export type { ConsoleFinanceSummary, ConsoleSkillSummary } from "@open-instinct/api-mcp";
export type ConsoleState = ConsoleSnapshot & { readonly readOnly?: boolean; readonly ownerActions?: boolean; readonly connection?: "connecting" | "current" | "unavailable" };
export type ConsoleAction = { kind: "chat"; text: string } |
  { kind: "approve" | "reject" | "revoke"; id: string; targetType?: "approval" | "skill" };
export interface ConsolePort {
  snapshot(): ConsoleState;
  subscribe(onChange: (state: ConsoleState) => void): () => void;
  dispatch(action: ConsoleAction): void | Promise<void>;
}
const copy = {
  en: { chat: "Chat", agents: "Live agent graph", timeline: "Run timeline", trace: "Replayable run trace", noSpans: "No span records to show.", truncatedTrace: "Trace display capped for safety.", memory: "Memory why-trace", approvals: "Approvals", permissions: "Permissions", ledger: "Outcome ledger", evidence: "Evidence", result: "Result", blocker: "Blocker or failure", nextAction: "Recommended next action", noLedger: "No outcome records to show.", states: { open: "Open", in_progress: "In progress", done: "Done", blocked: "Blocked", failed: "Failed" }, send: "Send", approve: "Approve", reject: "Reject", revoke: "Revoke", locale: "Language", error: "Action did not complete.", empty: "No records to show.", noApprovals: "No pending approvals.", readOnly: "Read-only view. Connect with an owner token to act.", connecting: "Connecting to the fixture API…", current: "Fixture API connected.", unavailable: "Could not refresh the fixture API. Check the connection and catalog token. Any displayed data may be stale." },
  es: { chat: "Conversación", agents: "Grafo de agentes en vivo", timeline: "Cronología", trace: "Traza de ejecución reproducible", noSpans: "No hay registros de intervalos.", truncatedTrace: "La vista de la traza se limitó por seguridad.", memory: "Razón del recuerdo", approvals: "Aprobaciones", permissions: "Permisos", ledger: "Registro de resultados", evidence: "Evidencia", result: "Resultado", blocker: "Bloqueo o error", nextAction: "Siguiente paso recomendado", noLedger: "No hay resultados registrados.", states: { open: "Abierta", in_progress: "En curso", done: "Completada", blocked: "Bloqueada", failed: "Fallida" }, send: "Enviar", approve: "Aprobar", reject: "Rechazar", revoke: "Revocar", locale: "Idioma", error: "No se completó la acción.", empty: "No hay registros.", noApprovals: "No hay aprobaciones pendientes.", readOnly: "Vista de solo lectura. Conéctate con un token de propietario para actuar.", connecting: "Conectando con la API de prueba…", current: "API de prueba conectada.", unavailable: "No se pudo actualizar la API de prueba. Comprueba la conexión y el token. Los datos mostrados pueden estar desactualizados." },
  ar: { chat: "المحادثة", agents: "مخطط الوكلاء المباشر", timeline: "الجدول الزمني للتشغيل", trace: "أثر التشغيل القابل لإعادة العرض", noSpans: "لا توجد سجلات للأجزاء.", truncatedTrace: "تم تحديد عرض الأثر لأسباب تتعلق بالسلامة.", memory: "أسباب الذاكرة", approvals: "الموافقات", permissions: "الأذونات", ledger: "سجل النتائج", evidence: "الأدلة", result: "النتيجة", blocker: "العائق أو الإخفاق", nextAction: "الخطوة التالية المقترحة", noLedger: "لا توجد نتائج مسجلة.", states: { open: "مفتوحة", in_progress: "قيد التنفيذ", done: "مكتملة", blocked: "متوقفة", failed: "فاشلة" }, send: "إرسال", approve: "موافقة", reject: "رفض", revoke: "إلغاء", locale: "اللغة", error: "لم يكتمل الإجراء.", empty: "لا توجد سجلات.", noApprovals: "لا توجد موافقات معلقة.", readOnly: "عرض للقراءة فقط. اتصل برمز المالك لاتخاذ إجراء.", connecting: "جارٍ الاتصال بواجهة الاختبار…", current: "واجهة الاختبار متصلة.", unavailable: "تعذر تحديث واجهة الاختبار. تحقق من الاتصال ورمز الفهرس. قد تكون البيانات المعروضة قديمة." },
} as const;
const html = (value: string) => value.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const section = (name: string, body: string, inbox = false) => `<section aria-label="${html(name)}"><h2${inbox ? ' data-inbox-heading tabindex="-1"' : ""}>${html(name)}</h2>${body}</section>`;
const rows = <T>(data: readonly T[], row: (item: T) => string, empty: string) => data.length ? `<ul>${data.map(item => `<li>${row(item)}</li>`).join("")}</ul>` : `<p>${empty}</p>`;

export function renderChat(state: ConsoleState, locale: Locale) {
  const t = copy[locale];
  return section(t.chat, rows(state.chat, m => `<bdi><strong>${html(m.speaker)}</strong></bdi>: <bdi>${html(m.text)}</bdi>`, t.empty) +
    (state.readOnly ? "" : `<form data-chat><label>${t.chat} <input name="message" required maxlength="4000"></label><button type="submit" data-chat-send>${t.send}</button></form>`));
}
export function renderAgentGraph(state: ConsoleState, locale: Locale) {
  return section(copy[locale].agents, rows(state.agents, a =>
    `${a.parentId ? `<bdi>${html(a.parentId)}</bdi> → ` : ""}<bdi><strong>${html(a.id)}</strong></bdi> (<bdi>${html(a.state)}</bdi>)`, copy[locale].empty));
}
export function renderTimeline(state: ConsoleState, locale: Locale) {
  return section(copy[locale].timeline, state.timeline.length ? `<ol>${state.timeline.map(e => `<li><time><bdi>${html(e.at)}</bdi></time> <bdi>${html(e.event)}</bdi></li>`).join("")}</ol>` : `<p>${copy[locale].empty}</p>`);
}
export function renderMemory(state: ConsoleState, locale: Locale) {
  const body = state.memory.length
    ? `<ul>${state.memory.map(m => {
      const key = `memory:${JSON.stringify([m.note, m.why])}`;
      return `<li><details data-details-key="${html(key)}"><summary data-focus-key="${html(key)}"><bdi>${html(m.note)}</bdi></summary><bdi>${html(m.why)}</bdi></details></li>`;
    }).join("")}</ul>`
    : `<p>${copy[locale].empty}</p>`;
  return section(copy[locale].memory, body);
}
export function renderLedger(state: ConsoleState, locale: Locale) {
  const t = copy[locale];
  const item = (entry: ConsoleLedgerItem) => {
    const details = [
      entry.headlineResult ? `<p><strong>${t.result}:</strong> <bdi>${html(entry.headlineResult)}</bdi></p>` : "",
      entry.blockerOrFailureDetail ? `<p><strong>${t.blocker}:</strong> <bdi>${html(entry.blockerOrFailureDetail)}</bdi></p>` : "",
      entry.nextActionRecommended ? `<p><strong>${t.nextAction}:</strong> <bdi>${html(entry.nextActionRecommended)}</bdi></p>` : "",
      `<details data-details-key="ledger:${html(entry.taskId)}"><summary data-focus-key="ledger:${html(entry.taskId)}">${t.evidence} (${entry.evidence.length})</summary>${rows(entry.evidence, evidence => `<bdi>${html(evidence.kind)}</bdi>: <bdi>${html(evidence.summary)}</bdi>`, t.empty)}</details>`,
    ].join("");
    return `<article><h3><bdi>${html(entry.taskId)}</bdi> <span class="ledger-state" aria-label="${html(`${t.result}: ${t.states[entry.state]}`)}"><bdi>${t.states[entry.state]}</bdi></span></h3>${details}</article>`;
  };
  return section(t.ledger, rows(state.ledger ?? [], item, t.noLedger));
}
export function renderInbox(state: ConsoleState, locale: Locale) {
  const t = copy[locale];
  const button = (kind: "approve" | "reject" | "revoke", id: string, label: string, type: "approval" | "skill" = "approval") => {
    if (state.connection === "unavailable" || (state.readOnly && (!state.ownerActions || kind === "revoke"))) return "";
    const verb = type === "skill" && kind === "approve" ? (locale === "en" ? "Promote" : locale === "es" ? "Promover" : "ترقية") : t[kind];
    return ` <button type="button" dir="auto" data-action="${kind}" data-id="${html(id)}" data-target-type="${type === "skill" ? "skill" : "approval"}" aria-label="${html(`${verb}: ${label}`)}">${verb}</button>`;
  };
  const hint = state.readOnly && !state.ownerActions ? `<p>${t.readOnly}</p>` : "";
  return section(t.approvals, hint + rows(state.approvals, a => `<bdi>${html(a.label)}</bdi>` + button("approve", a.id, a.label, a.targetType) + button("reject", a.id, a.label, a.targetType), t.noApprovals), true) +
    section(t.permissions, rows(state.permissions, p => `<bdi>${html(p.label)}</bdi>` + button("revoke", p.id, p.label), t.empty));
}
export { renderTracePanel } from "./trace-panel.js";
import { renderTracePanel } from "./trace-panel.js";
export { renderFinancePanel } from "./finance-panel.js";
export { renderSkillsPanel, renderSkillsFinancePanel } from "./skills-finance-panel.js";
import { renderSkillsFinancePanel } from "./skills-finance-panel.js";

export function renderConsole(state: ConsoleState, locale: Locale = "en", actionFailed = false) {
  const t = copy[locale];
  return `<div lang="${locale}" dir="${locale === "ar" ? "rtl" : "ltr"}" class="console-panels"><label>${t.locale} <select data-locale><option value="en"${locale === "en" ? " selected" : ""}>English</option><option value="es"${locale === "es" ? " selected" : ""}>Español</option><option value="ar"${locale === "ar" ? " selected" : ""}>العربية</option></select></label>` +
    `<p role="status" data-connection>${state.connection ? t[state.connection] : ""}</p><p role="status" data-status>${actionFailed ? t.error : ""}</p>` +
    (state.connection === "connecting" || (state.connection === "unavailable" && !state.chat.length && !state.agents.length && !state.timeline.length && !state.memory.length && !state.approvals.length && !state.permissions.length && !state.ledger?.length && !state.traceTree?.length && !state.finance && state.skills === undefined)
      ? "" : renderInbox(state, locale) + renderLedger(state, locale) + renderTimeline(state, locale) + renderTracePanel(state, locale) + renderSkillsFinancePanel(state, locale) + renderAgentGraph(state, locale) + renderChat(state, locale) + renderMemory(state, locale)) + "</div>";
}

/** Mounting needs an explicit port; no fetch, WebSocket, or credential handling. */
export function mountConsole(root: HTMLElement, port: ConsolePort, initialLocale: Locale = "en"): () => void {
  let state = port.snapshot();
  let locale = initialLocale;
  let actionFailed = false;
  let mounted = true;
  const inputSelector = 'input[name="message"]';
  const paint = () => {
    const openDetails = new Set(Array.from(root.querySelectorAll<HTMLDetailsElement>("details[data-details-key]"))
      .filter(detail => detail.open && detail.dataset.detailsKey).map(detail => detail.dataset.detailsKey!));
    const oldInput = root.querySelector<HTMLInputElement>(inputSelector);
    const active = root.ownerDocument?.activeElement;
    const focused = active && root.contains(active) ? active as HTMLElement : undefined;
    const selection = focused === oldInput ? [oldInput?.selectionStart, oldInput?.selectionEnd] : undefined;
    root.innerHTML = renderConsole(state, locale, actionFailed);
    for (const detail of Array.from(root.querySelectorAll<HTMLDetailsElement>("details[data-details-key]"))) {
      if (detail.dataset.detailsKey) detail.open = openDetails.has(detail.dataset.detailsKey);
    }
    const input = root.querySelector<HTMLInputElement>(inputSelector);
    if (input && oldInput) input.value = oldInput.value;
    if (!focused) return;
    const action = focused.dataset.action;
    let next: HTMLElement | null | undefined;
    if (action) {
      next = Array.from(root.querySelectorAll<HTMLButtonElement>("button[data-action]")).find(button =>
        button.dataset.action === action && button.dataset.id === focused.dataset.id && button.dataset.targetType === focused.dataset.targetType);
      next ??= root.querySelector<HTMLElement>("[data-inbox-heading]");
    } else if (focused.dataset.focusKey) {
      next = Array.from(root.querySelectorAll<HTMLElement>("[data-focus-key]"))
        .find(element => element.dataset.focusKey === focused.dataset.focusKey);
    } else if (focused.matches("[data-locale]")) next = root.querySelector<HTMLElement>("[data-locale]");
    else if (focused.matches(inputSelector)) next = input;
    else if (focused.matches("[data-chat-send]")) next = root.querySelector<HTMLElement>("[data-chat-send]");
    next?.focus({ preventScroll: true });
    if (input && next === input && selection?.[0] != null && selection[1] != null) input.setSelectionRange(selection[0], selection[1]);
  };
  const showActionStatus = () => {
    if (!mounted) return;
    const status = root.querySelector("[data-status]");
    if (status) status.textContent = actionFailed ? copy[locale].error : "";
  };
  async function dispatch(action: ConsoleAction) {
    if (state.connection === "unavailable") return;
    actionFailed = false; showActionStatus();
    try { await port.dispatch(action); } catch { actionFailed = true; showActionStatus(); }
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
    if (target.value === "en" || target.value === "es" || target.value === "ar") { locale = target.value; paint(); }
  };
  paint();
  const unsubscribe = port.subscribe(next => { state = next; paint(); });
  root.addEventListener("submit", submit);
  root.addEventListener("click", click);
  root.addEventListener("change", change);
  return () => {
    mounted = false;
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
export * from "./flows-editor.js";
