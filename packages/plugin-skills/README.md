# Versioned fixture skills

A skill version is a directory with three bounded JSON files:

- `manifest.json` (`oi-skill-v1`): ID, numeric `major.minor.patch` version, exact entry/test filenames, declared `fixture.*` tool and policy needs, and signature placeholder `{ "algorithm": "placeholder", "keyId": "UNSIGNED_LOCAL_FIXTURE", "value": null }`.
- `entry.json` (`oi-skill-entry-v1`): title and sections. A section names a declared fixture input, an optional exact-match filter, fields to display, and a row limit. There is no executable plugin code or network dispatcher.
- `tests.json`: fixture inputs and expected text snippets. Both A/B arms receive the same episode inputs and checkers. Relative latency in these reports is synthetic fixture steps, not wall-clock or provider performance.

Load the version with `loadSkillPlugin`, register it by ID and version, and run `runPluginFixture` only with fake rows and an explicit test policy such as `fixture.read`. `comparePluginVersions` uses `SkillLab` replay and does not activate either version. A SHA-256 content digest identifies package bytes; it does not authenticate a publisher. Only unsigned local fixture packages are supported. The two sample skills are `meeting-notes` (two versions) and `inbox-triage`.

Ideas only: [Goose recipes](https://github.com/block/goose) (Apache-2.0; declarative recipe packaging) and [OpenAI Agents JS](https://github.com/openai/openai-agents-js) (MIT; explicit tool needs and dispatch boundaries). No copied code or external runtime dependencies.
