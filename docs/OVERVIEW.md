# Open Instinct Super: what you can try today

Open Instinct Super is a local workbench for running and reviewing assistant tasks. It can show what a task did, record its result and evidence, and ask the owner to decide when a rule calls for it. The packaged demo uses made-up tasks and responses. It does not contact a model, make a phone call, or connect an account. Round 10 adds local metadata-only tool discovery, fixture-backed quality tools and skills, deterministic plain-file memory export/recall, replayable trace bundles with a read-only console panel, and fake-only voice-provider swaps. The wider repository includes upstream integrations; their presence does not mean the demo uses them or that this round verified them.

## How it fits together

```text
Owner --> Local console --> Local API --> Owner policy
                                |              |
                                v              v
                             Task runner --> Fake model / tools
                                |
                                v
                   Event log + task journal --> Replay and evaluation
```

The owner can watch a task in the console and review a pending decision. Optional owner gates are off by default, while task records, verification, and audit remain on. A task-specific verification waiver is possible and is recorded. External adapters stay off unless deliberately configured; live evaluation stays off.

## What the checks actually show

| Capability | Built | Tested with fakes or locally | Proven live |
| --- | --- | --- | --- |
| Task runs, owner rules and outcome records | Yes | Fake tasks, replay, and owner decision tests | None |
| Plugin publisher checks | Yes | Temporary signing keys; tests for altered files, old versions and revoked keys | None |
| Live-evaluation safeguards | Local controls only | Consent, redaction, stop rules and withdrawal with made-up data | None |
| Retrying an external action without duplicating it | Reference receiver only | Local receiver: lost reply, retry, restart and conflicting payload | None |
| Packaged console | Yes | Local API and simulated page events; no browser run or screenshots | None |
| Journal failure and recovery | Yes | Temporary directories, simulated disk-full and a recovery drill on a copy | None |
| Model, speech and phone integrations | Opt-in model/speech adapter contracts and a phone-provider interface | Fake model/speech responses and simulated calls only | None |
| Tool catalog and quality tools | Metadata-only catalog; docs lookup, browser inspection and UI assertions | Fixture documents and fake browser; no real browser/network | None |
| Versioned plugin skills | Five inert sample skills and authoring guide | Local fixture loading and package tests | None |
| Plain-file memory | Stable Markdown export, checksum verification and deterministic read-only recall | Temporary files, corruption/symlink tests and package-scoped checks | None |
| Replayable trace bundles | Canonical checksummed event bundle, deterministic span tree and console panel | Local event fixtures, tamper/shape tests and escaping checks | No live agent-to-console trace feed |
| Voice provider swap | Atomic STT/TTS pair selection at a turn boundary | Fake adapters and fake clock only; no external calls | None |

Start with the [quickstart](QUICKSTART.md). The [Round 7 local checks](ROUND-7-LOCAL-CHECKS.md) explain the earlier owner browser script and journal drill; [AUDIT.md](../AUDIT.md) records Round 10 scope and limitations. Round 10 package-scoped runs include `agent-orchestra` 49/49, `api-mcp` 7/7, `http-adapters` 9/9, `memory-evolve` 44/44, `plugin-skills` 7/7, `tool-catalog` 4/4, `tool-runtime` 26/26, `voice-telephony` 10/10, and `web-console` 17/17; latest `node tools/check-bench.mjs` passed all 42 metrics. The one full-suite run on unsupported Node 20.20.2 reported 1,569/1,571 tests passed, 1 failed, 1 pending; 439/448 suites passed; 2/31 package commands failed. It was not rerun. The strict gate requires Node 22.19 or later, and there is still no real-browser evidence.

## Packages in this repository

| Package | What it does |
| --- | --- |
| `agent-orchestra` | Runs tasks with one or more agents; can serialize checksummed event bundles and replay them into deterministic span trees. |
| `ample` | Upstream tool for publishing workspace apps through Ample. |
| `api-mcp` | Serves the local tool list, console state (including an optional span-tree snapshot) and authenticated owner decisions. |
| `apps` | Upstream bridge to connected apps through Composio. |
| `arabic-ux` | Keeps older Arabic language helpers working with the shared language package. |
| `atomicmail` | Upstream connector for a hosted agent inbox. |
| `cli` | Upstream command-line tool for creating, connecting and managing agents. |
| `computer` | Upstream bridge to desktop controls. |
| `context` | Upstream connection for live web answers. |
| `core` | Upstream assistant runtime for prompts, tools, memory and schedules. |
| `eval-harness` | Compares recorded runs and supplies local safeguards for a possible future evaluation. |
| `gateway` | Upstream relay that routes messages to hosted agents. |
| `http-adapters` | Optional model and speech connections, plus the agreed shape of a phone provider connection. |
| `inkbox` | Upstream bridge for identities and messages through Inkbox. |
| `keenable` | Upstream tool for web search and page retrieval. |
| `language-ux` | Detects language and interprets date, time and approval phrases. |
| `memory-evolve` | Stores and updates remembered facts and preferences; exports a stable local Markdown snapshot for deterministic read-only recall. |
| `network` | Handles trusted contacts, invitations and permissions between assistants. |
| `outcome-ledger` | Records task outcomes, evidence, follow-ups and receipts in a replayable journal. |
| `owner-policy` | Lets the owner manage permissions, temporary rules, trusted publishers and audit history. |
| `payments` | Upstream wallet package, untouched by this work and not exercised. |
| `perf` | Runs work in parallel, handles fast-moving streams and measures fixture speed. |
| `plugin-skills` | Loads versioned skill descriptions and checks publisher signatures when required; includes five inert local samples and an authoring guide. |
| `regret-model` | Uses past approvals and corrections to estimate possible objections; automatic thresholds are off by default. |
| `server` | Upstream assistant process for chat, scheduling and incoming messages. |
| `skill-lab` | Compares skill versions offline and records the owner's promotion decision. |
| `super-cli` | Starts and checks the local demo without a real account or provider. |
| `tool-catalog` | Holds searchable, validated tool metadata; it does not execute tools or contact providers. |
| `tool-runtime` | Defines controlled browser and command interfaces, read-only docs/browser/UI quality tools, and fake adapters. |
| `voice-telephony` | Defines call, consent and safety rules; turn-taking, barge-in and STT/TTS provider swaps are tested with fakes only. |
| `web-console` | Shows task activity, pending approvals, permissions and validated replayed trace spans; no browser run was completed. |
| `whatsapp` | Upstream WhatsApp connector for a linked device. |

## What is still missing

- A run on supported Node and an actual browser check of the packaged demo. The simulated page test cannot catch layout, accessibility, or browser-only failures.
- Host-managed consent, retention, deletion and stop enforcement. The evaluation controls are in memory and made-up data is not proof that the redaction rules will catch every identifier.
- Supported-filesystem crash/power-loss evidence, an owner backup procedure and durable replay of publisher trust history. Full replay now verifies every stored snapshot and committed segment, and a temporary-copy restore drill passed; target-filesystem recovery and clean-machine/offline setup remain unproven.
- Service-by-service evidence that a real destination honors repeat keys. A retrying client alone cannot guarantee an action happened only once.
- A standalone offline release, production authentication and a provider readiness review. Keep the demo on the same machine and do not expose it to the internet.
