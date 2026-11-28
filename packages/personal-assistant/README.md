# `@open-instinct/personal-assistant`

A local-only Round 18 building block for a private assistant state shared across fake channel adapters. It makes no network calls and does not load credentials, sync, models, or production gateways.

## Guarantees and limits

- One owner-scoped `main` identity and canonical conversation history; inbound messages retain their per-channel reply route.
- Todos, parent-owned task-agent records, reports, evidence-backed self-reviews, approvals, exact grants, fake event watchers, wakes, effect receipts, and memory changes are replayed from a `0600` append-only JSONL journal in a `0700` directory.
- Journal events include a sequence, previous hash, and SHA-256 hash. Incomplete final writes are truncated during recovery; malformed complete events and broken hashes fail closed. One process holds the writer lock.
- Task agents can report only to `main` and cannot spawn more agents. Every completed todo requires a stored self-review; every claim marked done must appear as a verified claim with cited evidence.
- One-shot, interval (minimum one minute), and five-field UTC cron wakes have local verifiable conditions. A claim is written before a handler runs. A failed/pending occurrence is retried with the same idempotency key after restart; exactly-once external effects still require an idempotent receiver.
- Event watchers receive only caller-published fake events. Unmatched watcher events are reconciled on replay.
- Private memory reuses `memory-evolve` for provenance, confidence, decay, and local lexical/natural-question search. Memory content is stored in the owner-only journal. Audit export hashes and suppresses private owner/message IDs, reply routes, memory, task scopes, report/review text, exact-action recipients and bodies, and fake-event details, then also redacts credential-shaped values.
- Owner messages and data shares are bound to the exact normalized recipient plus exact text/data. Grants are exact-shape, expiring, revocable, and do not cover money. Money always starts in the explicit pending-approval state.
- `FakeExternalSender`, `FakeChannelAdapters`, `FakeEventSource`, and `FakeOwnerNotifier` are deterministic test facades. They do not deliver messages, share data, execute payments, or listen on a network.

The redacted Markdown audit includes a separately verifiable chain over the exported projection. Its source hashes refer to the private unredacted journal, which can be verified with `verifyAudit()` while the state is open.
