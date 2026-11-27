// Copyright (c) the project owner

export {
  canonicalTokenSet,
  hasPolarityConflict,
  normalizeDigits,
  normalizeKey,
  normalizeText,
  stemArabicArticle,
  stripArabicDiacritics,
  tokenize,
  tokenSimilarity,
  type NormalizeOptions,
} from "./arabic.js";

export {
  FakeMemoryExtractor,
  type FakeExtractorRule,
} from "./extractor.js";

export {
  InMemoryBackend,
  JsonFileMemoryBackend,
} from "./persistence.js";

export {
  computeEffectiveConfidence,
  DEFAULT_HALF_LIFE_DAYS,
  DEFAULT_SOURCE_CONFIDENCE,
  MemoryStore,
  SOURCE_AUTHORITY_RANK,
  type MemoryStoreOptions,
} from "./store.js";

export type {
  AddFactInput,
  AddFactResult,
  ConversationTurn,
  CorrectFactInput,
  CorrectFactResult,
  DecayOptions,
  DecayReport,
  ExtractedCandidate,
  LearnReport,
  MemoryCategory,
  MemoryExtractor,
  MemoryFact,
  MemoryPersistenceBackend,
  MemoryQuery,
  MemorySnapshot,
  MemorySource,
  MemoryStatus,
  MergeOptions,
  MergeReport,
  ScoredMemoryFact,
} from "./types.js";
