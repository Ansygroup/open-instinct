<!-- Copyright (c) the project owner -->
# @open-instinct/skill-lab

Evaluates candidate `SkillPlaybook` drafts via `@open-instinct/eval-harness` replay over historical `OrchestraEventLog` episodes, computes concrete pass-rate/latency/tool-call/cost deltas, surfaces a `promote` vs `reject` recommendation, and leaves the final promotion decision strictly to the owner.
