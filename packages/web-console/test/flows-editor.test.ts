import { expect, it } from "vitest";
import type { FlowDefinition } from "@open-instinct/flows";
import { createFlowEditorDraft, dryRunFlow, renderFlowsEditor, validateFlowEditorDraft } from "../src/index.js";

const fixture: FlowDefinition = {
  id: "editor-fixture",
  name: "Welcome flow",
  trigger: { kind: "keyword", keywords: ["hello", "help"] },
  nodes: [
    { id: "trigger", kind: "trigger" },
    { id: "log", kind: "action", action: "fixture.record", input: { source: "preview", enabled: true } },
    { id: "reply", kind: "message", text: "Fixture response" },
    { id: "end", kind: "end" },
  ],
  edges: [
    { from: "trigger", port: "next", to: "log" },
    { from: "log", port: "next", to: "reply" },
    { from: "reply", port: "next", to: "end" },
  ],
};

it("lists nodes with labelled keyword and action editors in English and Arabic RTL", () => {
  const english = renderFlowsEditor([fixture]);
  expect(english).toContain('lang="en" dir="ltr"');
  expect(english).toContain("trigger");
  expect(english).toContain("record");
  expect(english).toContain('label for="flow-0-keywords">Keywords (comma or new line separated)</label>');
  expect(english).toContain('label for="flow-0-action-1">Action name</label>');
  expect(english).toContain('label for="flow-0-input-1">Action input (JSON object)</label>');
  expect(english).toContain("maxlength=\"2019\"");
  expect(english).toContain("Fake channel message");
  const arabic = renderFlowsEditor([fixture], { locale: "ar" });
  expect(arabic).toContain('lang="ar" dir="rtl"');
  expect(arabic).toContain("محفّز الكلمات المفتاحية");
  expect(arabic).toContain("تشغيل تجريبي");
  expect(arabic).toContain("dir=\"auto\"");
});

it("validates keyword counts, keyword length, action names, and scalar JSON bounds", () => {
  const draft = createFlowEditorDraft(fixture);
  const originalAction = draft.actions.log!;
  expect(() => validateFlowEditorDraft(fixture, { ...draft, keywordsText: Array.from({ length: 21 }, (_, index) => `word${index}`).join(",") }))
    .toThrow(/1–20 keywords/);
  expect(() => validateFlowEditorDraft(fixture, { ...draft, keywordsText: "x".repeat(101) })).toThrow(/Invalid keyword/);
  expect(() => validateFlowEditorDraft(fixture, { ...draft, actions: { ...draft.actions, log: { ...originalAction, action: "Invalid Action" } } }))
    .toThrow(/Invalid action name/);
  expect(() => validateFlowEditorDraft(fixture, { ...draft, actions: { ...draft.actions, log: { ...originalAction, inputJson: "{" } } }))
    .toThrow(/valid JSON/);
  expect(() => validateFlowEditorDraft(fixture, { ...draft, actions: { ...draft.actions, log: { ...originalAction, inputJson: JSON.stringify({ text: "x".repeat(2_049) }) } } }))
    .toThrow(/too long/);
});

it("applies keyword and action edits through the flows validator", () => {
  const draft = createFlowEditorDraft(fixture);
  const updated = validateFlowEditorDraft(fixture, {
    ...draft,
    keywordsText: "greetings\nhello there",
    actions: { ...draft.actions, log: { action: "fixture.record", inputJson: JSON.stringify({ source: "edited", attempts: 2 }) } },
  });
  expect(updated.trigger).toEqual({ kind: "keyword", keywords: ["greetings", "hello there"] });
  expect(updated.nodes.find((node) => node.id === "log")).toEqual({ id: "log", kind: "action", action: "fixture.record", input: { source: "edited", attempts: 2 } });
});

it("dry-runs through in-memory fake channel and fake action ports only", async () => {
  const report = await dryRunFlow(fixture, "HELLO!");
  expect(report.result).toMatchObject({ flowId: "editor-fixture", status: "completed", messagesSent: 1, actionsRun: 1 });
  expect(report.messages).toEqual([{ flowId: "editor-fixture", nodeId: "reply", text: "Fixture response" }]);
  expect(report.actions).toHaveLength(1);
  expect(report.actions[0]).toMatchObject({ action: "fixture.record", input: { source: "preview", enabled: true }, context: { flowId: "editor-fixture", nodeId: "log" } });
  expect((await dryRunFlow(fixture, "unmatched text")).result.status).toBe("unmatched");
});
