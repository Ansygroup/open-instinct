// Copyright (c) the project owner

export {
  DIALECT_CUE_LEXICON,
  detectDialect,
  normalizeDialectSurface,
  type DetectedDialect,
  type DialectCue,
  type DialectDetectionResult,
} from "./dialect.js";

export {
  parseArabicDateTime,
  type ArabicDateTimeResult,
  type DateTimeCandidate,
} from "./datetime.js";

export {
  isolateBidi,
  LRI,
  PDI,
  stripBidiIsolates,
} from "./bidi.js";

export {
  parseApprovalVerdict,
  type ApprovalParseContext,
  type ApprovalVerdictResult,
} from "./approvals.js";

export {
  EGYPTIAN_STYLE_PRESETS,
  renderStyleGuidePrompt,
  type ReplyStylePreset,
  type StyleTonePreset,
} from "./style-guide.js";
