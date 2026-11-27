import { OrchestraEventLog } from "@open-instinct/agent-orchestra";
import { Checkers } from "@open-instinct/eval-harness";
import { expect, it } from "vitest";
import { SkillLab } from "../src/index.js";

function events(output: string, ms: number) {
  const log = new OrchestraEventLog(`fake-${ms}`);
  log.append({ timestampMs: 1, kind: "run.started", payload: { initialAgentId: "lead" } });
  log.append({ timestampMs: 1 + ms, kind: "run.completed", payload: { finalOutput: output, wallTimeMs: ms } });
  return log.events();
}
const episode = {
  episodeId: "example",
  baselineEvents: events("missing", 50),
  candidateEvents: events("result: verified", 20),
  checkers: [Checkers.completedStatus(), Checkers.outputIncludes("result: verified")],
};
const draft = { skillId: "briefing", version: 1, title: "Briefing", instructionsMarkdown: "Summarize the result", requiredCapabilities: [], triggerDescription: "briefing" };

it("scores paired fixture replay without activating a recommendation", () => {
  const lab = new SkillLab();
  const skill = lab.registerDraft(draft);
  const p = lab.evaluateCandidateAB({ skill, episodes: [episode] });
  expect(p.recommendation).toBe("promote");
  expect(p.abReport.passRateDelta).toBe(1);
  expect(p.abReport.meanWallTimeDeltaMs).toBe(-30);
  expect(lab.listActiveSkills()).toEqual([]);
  expect(lab.applyOwnerDecision(p.proposalId, "promote").status).toBe("active");
  expect(() => lab.applyOwnerDecision(p.proposalId, "reject")).toThrow();
});

it("recommends against regression and records the owner's rejection", () => {
  const lab = new SkillLab();
  const skill = lab.registerDraft(draft);
  const p = lab.evaluateCandidateAB({ skill, episodes: [{ ...episode, baselineEvents: episode.candidateEvents, candidateEvents: episode.baselineEvents }] });
  expect(p.recommendation).toBe("reject");
  expect(lab.applyOwnerDecision(p.proposalId, "reject").status).toBe("rejected_by_owner");
});

it("rejects empty or duplicate replay pairs", () => {
  const lab = new SkillLab();
  const skill = lab.registerDraft(draft);
  for (const episodes of [[], [episode, episode]]) {
    expect(() => lab.evaluateCandidateAB({ skill, episodes })).toThrow(/uniquely identified/);
  }
});
