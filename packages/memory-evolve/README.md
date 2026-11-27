<!-- Copyright (c) the project owner -->
# @open-instinct/memory-evolve

Self-improving bilingual (Arabic-first + English) memory store for Open Instinct:

- **Fact lifecycle (`MemoryStore`)**: `add`, `query`, `correct`, `decay`, and `merge`.
- **Confidence scoring**: Source-weighted base confidence, duplicate reinforcement, access-count retention boost, and exponential half-life decay.
- **User corrections always win**: `correct()` supersedes conflicting facts, sets `confidence: 1.0`, and locks the key (`lockedByCorrection: true`) so weaker later inferences never overwrite an explicit owner correction.
- **Arabic-first normalization**: Strips tashkeel/diacritics and tatweel, unifies Alef (`أ/إ/آ/ٱ -> ا`) and Yaa/Alef Maqsura (`ى/ئ -> ي`), normalizes Arabic-Indic (`٠-٩`) and Eastern Arabic (`۰-۹`) digits to ASCII `0-9`, and tokenizes mixed Arabic/English queries cleanly.
- **Testable conversation learning**: `learnFromConversation()` runs behind the `MemoryExtractor` interface (`FakeMemoryExtractor` included for offline tests; zero network calls).
- **Atomic JSON persistence**: `JsonFileMemoryBackend` writes via temporary file + `fsync` + atomic rename.
