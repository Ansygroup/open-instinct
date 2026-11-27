// Copyright (c) the project owner
import { createHash } from "node:crypto";
import { closeSync, constants, fstatSync, openSync, readFileSync, realpathSync } from "node:fs";
import { join } from "node:path";
import { OrchestraEventLog } from "@open-instinct/agent-orchestra";
import { Checkers } from "@open-instinct/eval-harness";
import type { SkillLab } from "@open-instinct/skill-lab";

type RecordRow = Readonly<Record<string, string>>;
export interface PluginFixture { readonly id: string; readonly tools: Readonly<Record<string, readonly RecordRow[]>>; readonly expectContains: readonly string[] }
type Section = { readonly heading: string; readonly tool: string; readonly fields: readonly string[]; readonly limit: number; readonly where?: { readonly field: string; readonly equals: string } };
export interface LoadedSkillPlugin {
  readonly manifest: { readonly format: "oi-skill-v1"; readonly id: string; readonly version: string; readonly entry: "entry.json"; readonly tests: "tests.json";
    readonly needs: { readonly tools: readonly string[]; readonly policy: readonly string[] };
    readonly signature: { readonly algorithm: "placeholder"; readonly keyId: "UNSIGNED_LOCAL_FIXTURE"; readonly value: null } };
  readonly entry: { readonly format: "oi-skill-entry-v1"; readonly title: string; readonly sections: readonly Section[] };
  readonly tests: readonly PluginFixture[];
  readonly contentHash: string;
}
const skillId = /^[a-z][a-z0-9-]{1,63}$/;
const fixtureKey = /^fixture\.[a-z][a-z0-9.-]{1,80}$/;
const fieldKey = /^[a-z][a-z0-9_]{0,30}$/;
const version = /^(0|[1-9]\d{0,8})\.(0|[1-9]\d{0,8})\.(0|[1-9]\d{0,8})$/;
const MAX_FILE = 64 * 1024;
const loaded = new WeakSet<object>();
function record(value: unknown, label: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error(`Invalid ${label}`);
  return value as Record<string, unknown>;
}
function text(value: unknown, label: string, pattern?: RegExp): string {
  if (typeof value !== "string" || !value.trim() || value.length > 2000 || (pattern && !pattern.test(value))) throw new Error(`Invalid ${label}`);
  return value;
}
function array(value: unknown, label: string, min = 1, max = 30): unknown[] {
  if (!Array.isArray(value) || value.length < min || value.length > max) throw new Error(`Invalid ${label}`);
  return value;
}
function uniqueKeys(value: unknown, label: string, pattern: RegExp, min = 1) {
  const items = array(value, label, min).map(item => text(item, label, pattern));
  if (new Set(items).size !== items.length) throw new Error(`Duplicate ${label}`);
  return items;
}
function read(dir: string, basename: string) {
  const fd = openSync(join(dir, basename), constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    const stats = fstatSync(fd);
    if (!stats.isFile() || stats.size > MAX_FILE) throw new Error(`Invalid or oversized ${basename}`);
    const body = readFileSync(fd, "utf8");
    if (Buffer.byteLength(body) > MAX_FILE) throw new Error(`Oversized ${basename}`);
    return body;
  } finally { closeSync(fd); }
}
function freeze<T>(value: T): T {
  if (value && typeof value === "object") { for (const child of Object.values(value)) freeze(child); Object.freeze(value); }
  return value;
}
function rows(value: unknown): RecordRow[] {
  return array(value, "fixture rows", 0, 500).map(input => Object.fromEntries(Object.entries(record(input, "fixture row")).map(([field, value]) => [text(field, "field", fieldKey), text(value, "field value")])));
}
function fixture(input: unknown): PluginFixture {
  const f = record(input, "fixture test");
  return { id: text(f.id, "test ID", skillId), tools: Object.fromEntries(Object.entries(record(f.tools, "tool fixtures")).map(([key, value]) => [text(key, "tool fixture name", fixtureKey), rows(value)])),
    expectContains: array(f.expectContains, "expected snippets").map(value => text(value, "expected snippet")) };
}

/** Three inert JSON files. No dynamic imports, executable entries, templated expressions or network/tool dispatch. */
export function loadSkillPlugin(directory: string): LoadedSkillPlugin {
  const dir = realpathSync(directory);
  const contents = [read(dir, "manifest.json"), read(dir, "entry.json"), read(dir, "tests.json")] as const;
  const m = record(JSON.parse(contents[0]), "manifest");
  const policy = record(m.needs, "declared needs");
  const signature = record(m.signature, "signature placeholder");
  if (m.format !== "oi-skill-v1" || m.entry !== "entry.json" || m.tests !== "tests.json") throw new Error("Unsupported skill package format");
  if (signature.algorithm !== "placeholder" || signature.keyId !== "UNSIGNED_LOCAL_FIXTURE" || signature.value !== null) throw new Error("Only unsigned fixture signature placeholders are accepted");
  const id = text(m.id, "skill ID", skillId), ver = text(m.version, "version", version);
  const declared = { tools: uniqueKeys(policy.tools, "tool need", fixtureKey), policy: uniqueKeys(policy.policy, "policy need", fixtureKey, 0) };
  const e = record(JSON.parse(contents[1]), "entry");
  if (e.format !== "oi-skill-entry-v1") throw new Error("Unsupported skill entry format");
  const sections = array(e.sections, "entry sections", 1, 12).map(input => {
    const s = record(input, "section");
    const tool = text(s.tool, "entry tool", fixtureKey);
    if (!declared.tools.includes(tool)) throw new Error("Undeclared fixture tool");
    if (!Number.isSafeInteger(s.limit) || Number(s.limit) < 1 || Number(s.limit) > 100) throw new Error("Invalid section limit");
    const where = s.where === undefined ? undefined : record(s.where, "section filter");
    return { heading: text(s.heading, "section heading"), tool, fields: uniqueKeys(s.fields, "render field", fieldKey), limit: Number(s.limit),
      ...(where ? { where: { field: text(where.field, "filter field", fieldKey), equals: text(where.equals, "filter value") } } : {}) };
  });
  const tests = array(JSON.parse(contents[2]), "plugin tests").map(fixture);
  if (new Set(tests.map(t => t.id)).size !== tests.length) throw new Error("Duplicate fixture test ID");
  for (const test of tests) if (Object.keys(test.tools).some(name => !declared.tools.includes(name))) throw new Error("Undeclared tool in plugin tests");
  const plugin: LoadedSkillPlugin = freeze({ manifest: { format: "oi-skill-v1", id, version: ver, entry: "entry.json", tests: "tests.json", needs: declared,
    signature: { algorithm: "placeholder", keyId: "UNSIGNED_LOCAL_FIXTURE", value: null } },
    entry: { format: "oi-skill-entry-v1", title: text(e.title, "entry title"), sections }, tests,
    contentHash: `sha256:${createHash("sha256").update(JSON.stringify(contents)).digest("hex")}` });
  loaded.add(plugin);
  return plugin;
}

export class PluginSkillRegistry {
  readonly #plugins = new Map<string, LoadedSkillPlugin>();
  register(plugin: LoadedSkillPlugin) {
    if (!loaded.has(plugin)) throw new Error("Load the fixture package before registering");
    const key = `${plugin.manifest.id}@${plugin.manifest.version}`;
    if (this.#plugins.has(key)) throw new Error("Plugin version already registered");
    this.#plugins.set(key, plugin);
  }
  get(id: string, version: string): LoadedSkillPlugin | undefined { return this.#plugins.get(`${id}@${version}`); }
  list(): readonly LoadedSkillPlugin[] { return [...this.#plugins.values()]; }
}

export function runPluginFixture(plugin: LoadedSkillPlugin, data: PluginFixture, enabledPolicies: ReadonlySet<string>) {
  if (!loaded.has(plugin)) throw new Error("Unvalidated plugin package");
  if (plugin.manifest.needs.policy.some(key => !enabledPolicies.has(key))) throw new Error("Missing declared fixture policy");
  const cache = new Map<string, RecordRow[]>();
  const result = [plugin.entry.title];
  let fixtureSteps = 0;
  for (const section of plugin.entry.sections) {
    let source = cache.get(section.tool);
    if (!source) {
      if (!Object.hasOwn(data.tools, section.tool)) throw new Error(`Missing fixture for ${section.tool}`);
      source = rows(data.tools[section.tool]); cache.set(section.tool, source);
    }
    const selected = section.where ? source.filter(row => Object.hasOwn(row, section.where!.field) && row[section.where!.field] === section.where!.equals) : source;
    const lines = selected.slice(0, section.limit).map(row => section.fields.map(field => Object.hasOwn(row, field) ? row[field] : "").filter(Boolean).join(" — ")).filter(Boolean);
    result.push(`\n${section.heading}`, ...lines.map(line => `- ${line}`));
    fixtureSteps += 1 + lines.length;
  }
  return { text: result.join("\n"), fixtureSteps };
}

export function comparePluginVersions(lab: SkillLab, baseline: LoadedSkillPlugin, candidate: LoadedSkillPlugin,
  episodes: readonly PluginFixture[], enabledPolicies: ReadonlySet<string>) {
  if (baseline.manifest.id !== candidate.manifest.id || baseline.manifest.version === candidate.manifest.version) throw new Error("Compare distinct versions of one skill");
  const arm = (plugin: LoadedSkillPlugin, ep: PluginFixture) => {
    const log = new OrchestraEventLog(`${plugin.manifest.id}@${plugin.manifest.version}:${ep.id}`);
    log.append({ kind: "run.started", timestampMs: 0, payload: { initialAgentId: "plugin-fixture" } });
    try {
      const { text, fixtureSteps } = runPluginFixture(plugin, ep, enabledPolicies);
      log.append({ kind: "run.completed", timestampMs: fixtureSteps, payload: { wallTimeMs: fixtureSteps, finalOutput: text } });
    } catch { log.append({ kind: "run.failed", timestampMs: 0, payload: { reason: "Fixture requirements not met" } }); }
    return log.events();
  };
  return lab.compareSkillVersions(`${baseline.manifest.id}@${baseline.manifest.version}`, `${candidate.manifest.id}@${candidate.manifest.version}`,
    episodes.map(ep => ({ episodeId: ep.id, baselineEvents: arm(baseline, ep), candidateEvents: arm(candidate, ep),
      checkers: [Checkers.completedStatus(), ...ep.expectContains.map(Checkers.outputIncludes)] })));
}
