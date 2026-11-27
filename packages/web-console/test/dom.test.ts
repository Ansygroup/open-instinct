import { expect, it, vi } from "vitest";
import { mountConsole, type ConsoleAction, type ConsolePort, type ConsoleState } from "../src/index.js";

// Deliberately tiny event/query shim: exercises mountConsole wiring, not layout or HTML parsing.
class ElementShim {
  dataset: Record<string, string> = {};
  matches(_selector: string) { return false; }
  closest(selector: string) { return selector === "button[data-action]" && this.dataset.action ? this : null; }
}
class FormShim extends ElementShim {
  input = { value: " Save a fixture " };
  override matches(selector: string) { return selector === "[data-chat]"; }
  querySelector() { return this.input; }
}
class SelectShim extends ElementShim {
  value = "es";
  override matches(selector: string) { return selector === "[data-locale]"; }
}
class RootShim extends ElementShim {
  innerHTML = "";
  status = { textContent: "" };
  input = { value: "" };
  listeners = new Map<string, (event: { target: unknown; preventDefault: () => void }) => void>();
  addEventListener(type: string, listener: RootShim["listeners"] extends Map<string, infer F> ? F : never) { this.listeners.set(type, listener); }
  removeEventListener(type: string) { this.listeners.delete(type); }
  querySelector(selector: string) { return selector === "[data-status]" ? this.status : selector === 'input[name="message"]' ? this.input : null; }
  fire(type: string, target: unknown) { const preventDefault = vi.fn(); this.listeners.get(type)?.({ target, preventDefault }); return preventDefault; }
}
const state: ConsoleState = { chat: [], agents: [], timeline: [], memory: [], approvals: [{ id: "review-fixture", label: "Fixture skill", targetType: "skill" }], permissions: [] };
it("mounts the console, dispatches fixture form and promotion, displays live updates and unmounts", async () => {
  vi.stubGlobal("Element", ElementShim); vi.stubGlobal("HTMLFormElement", FormShim); vi.stubGlobal("HTMLSelectElement", SelectShim);
  const root = new RootShim();
  const actions: ConsoleAction[] = [];
  let update: ((state: ConsoleState) => void) | undefined;
  const port: ConsolePort = { snapshot: () => state, subscribe: fn => { update = fn; return () => { update = undefined; }; },
    async dispatch(action) { actions.push(action); if (action.kind === "reject") throw new Error("fixture rejection"); } };
  try {
    const unmount = mountConsole(root as unknown as HTMLElement, port);
    expect(root.innerHTML).toContain("Promote");
    const form = new FormShim();
    expect(root.fire("submit", form)).toHaveBeenCalled();
    expect(form.input.value).toBe("");
    const button = new ElementShim(); button.dataset = { action: "approve", id: "review-fixture", targetType: "skill" };
    root.fire("click", button);
    expect(actions).toEqual([{ kind: "chat", text: "Save a fixture" }, { kind: "approve", id: "review-fixture", targetType: "skill" }]);
    update?.({ ...state, timeline: [{ at: "Now", event: "Fixture updated" }] });
    expect(root.innerHTML).toContain("Fixture updated");
    root.fire("change", new SelectShim()); expect(root.innerHTML).toContain("Cronología");
    button.dataset.action = "reject"; root.fire("click", button); await Promise.resolve();
    expect(root.status.textContent).toContain("No se completó");
    unmount(); expect(update).toBeUndefined(); expect(root.listeners.size).toBe(0);
  } finally { vi.unstubAllGlobals(); }
});
