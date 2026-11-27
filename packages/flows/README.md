<!-- Copyright (c) the project owner -->
# @open-instinct/flows

A small declarative graph runner for event/keyword triggers, messages, conditions, injected actions, short delays, and weighted branches. It validates the whole graph before invoking ports and has a hard per-run step budget to stop cycles.

All I/O is injected through `FlowChannelPort`, `FlowActionPort`, and `FlowClockPort`; the package has no network, database, platform SDK, or persistence dependency. The regression tests use an in-memory fake channel, fake actions, and a fake clock. This package does not resume after process restarts, queue work, or execute arbitrary code. Consumers own durable state, authorization, idempotency, and any real-channel integration.

Parts of the graph/node/port model, bounded walk, and whole-keyword matching are adapted from FewChat's `src/graph.ts`, `src/flows.ts`, and `src/comments.ts` (MIT, commit `0ffb19436be797441b37e22da25e84b9bf3d769fd9`). The product-specific graph schema and channel behavior were not carried forward. See `NOTICE`, `NOTICE.third-party.txt`, and the retained source/license snapshots under `third_party/fewchat/`.
