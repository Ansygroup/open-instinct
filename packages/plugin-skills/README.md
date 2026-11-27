# Versioned fixture skills

A skill version is a directory with three bounded JSON files:

- `manifest.json` (`oi-skill-v1`): ID, numeric `major.minor.patch` version, exact entry/test filenames, declared `fixture.*` tool and policy needs, and signature placeholder `{ "algorithm": "placeholder", "keyId": "UNSIGNED_LOCAL_FIXTURE", "value": null }`.
- `entry.json` (`oi-skill-entry-v1`): title and sections. A section names a declared fixture input, an optional exact-match filter, fields to display, and a row limit. There is no executable plugin code or network dispatcher.
- `tests.json`: fixture inputs and expected text snippets. Both A/B arms receive the same episode inputs and checkers. Relative latency in these reports is synthetic fixture steps, not wall-clock or provider performance.

Load the version with `loadSkillPlugin`, register it by ID and version, and run `runPluginFixture` only with fake rows and an explicit test policy such as `fixture.read`. `comparePluginVersions` uses `SkillLab` replay and does not activate either version. A SHA-256 content digest identifies package bytes; it does not authenticate a publisher. Unsigned local fixtures are allowed by default only in fixture mode. For a trusted package, the owner approves an Ed25519 SPKI public key with `approvePluginPublisherKey`, then loads with `ownerPolicy` and `mode: "trusted"`. Use `setPluginSignaturesRequired(true)` to also require signatures in fixture mode. Revocation is audited and takes effect on previously loaded handles. The two sample skills are `meeting-notes` (two versions) and `inbox-triage`.

Ideas only: [Goose recipes](https://github.com/block/goose) (Apache-2.0; declarative recipe packaging) and [OpenAI Agents JS](https://github.com/openai/openai-agents-js) (MIT; explicit tool needs and dispatch boundaries). No copied code or external runtime dependencies.

To sign v1, set `signature.algorithm` to `ed25519`, `publisher` and `keyId` to owner-approved identifiers, and sign the bytes from `skillSignaturePayload(manifest, entryText, testText)` with the private key in the publisher's own environment. Set `signature.value` to the unpadded base64url signature. The payload sorts the manifest keys, excludes only the signature value, and binds the exact UTF-8 entry and test bytes. Verified loads advance a per-publisher/skill version floor; durable rollback protection requires an owner-policy audit sink and replay. Publisher identity is not inferred from package content. Never put private key material in a package or audit record.
