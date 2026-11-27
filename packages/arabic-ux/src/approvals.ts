// Copyright (c) the project owner

/**
 * Strict bilingual (Arabic + English) approval verdict parser.
 *
 * Safety invariants:
 * 1. Casual words (`تمام`, `ماشي`, `اوكي`, `أوكي`, `طيب`, `خلاص`, `حلو`, `ok`, `okay`, `sure`, `yeah`, `fine`)
 *    MUST NEVER approve money (`involvesMoney: true`) or phone calls (`involvesCall: true`)—even if the
 *    4-char token is included next to them! High-stakes approvals require an unambiguous affirmative
 *    (`موافق`, `أوافق`, `اعتمد`, `نعم`, `أيوة`, `نفذ`, `yes`, `approve`, `confirm`).
 * 2. Without a matching token in the message, casual words NEVER approve anything (even low-stakes).
 * 3. Wrong/mismatched token is always rejected (`matched: false, reason: "token_mismatch"`).
 */

export interface ApprovalParseContext {
  /** True when `purchase`, `travel.book`, or `amountUsd > 0` is involved. Default: false. */
  involvesMoney?: boolean;
  /** True when `phone.call` capability is involved. Default: false. */
  involvesCall?: boolean;
  /** Allow a bare strict verdict (without repeating the token) ONLY when caller confirms single pending & prompted context. Default: false. */
  allowBareStrict?: boolean;
}

export interface ApprovalVerdictResult {
  matched: boolean;
  approved?: boolean;
  usedToken: boolean;
  isExplicitVerb: boolean;
  rejectedCasual?: boolean;
  reason?:
    | "approved_with_token"
    | "denied_with_token"
    | "approved_bare_strict"
    | "denied_bare_strict"
    | "casual_word_blocked_for_high_stakes"
    | "casual_word_requires_token"
    | "token_mismatch"
    | "token_required"
    | "no_verdict";
  remainder: string;
}

const DIACRITICS_RE = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;
const BIDI_MARKS_RE = /[\u200E\u200F\u2066-\u2069]/g;

function normalizeWord(word: string): string {
  return word
    .normalize("NFKC")
    .replace(BIDI_MARKS_RE, "")
    .replace(DIACRITICS_RE, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/[ىئ]/g, "ي")
    .replace(/ة/g, "ه")
    .toLowerCase()
    .replace(/^[،؛؟.,!:;"'()[\]«»\-]+|[،؛؟.,!:;"'()[\]«»\-]+$/g, "");
}

const STRICT_APPROVE_SINGLE = new Set([
  // Arabic strict affirmatives
  "موافق",
  "موافقه",
  "اوافق",
  "نعم",
  "ايوه",
  "ايوا",
  "اعتمد",
  "اكد",
  "نفذ",
  "توكيد",
  // English strict affirmatives
  "yes",
  "y",
  "yep",
  "approve",
  "approved",
  "confirm",
  "confirmed",
]);

const STRICT_APPROVE_PHRASES: ReadonlyArray<readonly string[]> = [
  ["go", "ahead"],
  ["do", "it"],
  ["book", "it"],
  ["توكل", "علي", "الله"],
];

const STRICT_DENY_SINGLE = new Set([
  // Arabic strict negatives
  "لا",
  "لاا",
  "ارفض",
  "رفض",
  "مرفوض",
  "الغاء",
  "الغي",
  "بلاش",
  // English strict negatives
  "no",
  "n",
  "nope",
  "nah",
  "deny",
  "denied",
  "decline",
  "declined",
  "reject",
  "rejected",
  "dont",
  "don't",
]);

const EXPLICIT_APPROVAL_VERBS = new Set([
  "موافق",
  "موافقه",
  "اوافق",
  "اعتمد",
  "ارفض",
  "رفض",
  "مرفوض",
  "approve",
  "approved",
  "confirm",
  "confirmed",
  "deny",
  "denied",
  "decline",
  "declined",
  "reject",
  "rejected",
]);

/**
 * Casual conversational fillers that people say to acknowledge a message—NEVER valid for money/calls,
 * and NEVER valid without an explicit token even on low-stakes items.
 */
const CASUAL_AFFIRMATIVES = new Set([
  "تمام",
  "ماشي",
  "اوكي",
  "اوك",
  "طيب",
  "حلو",
  "جميل",
  "قشطه",
  "خلاص",
  "زين",
  "ok",
  "okay",
  "k",
  "sure",
  "yeah",
  "yea",
  "fine",
  "cool",
  "alright",
]);

const CASUAL_NEGATIVES = new Set(["cancel", "stop", "وقف", "كنسل"]);

const POLITE_FILLERS = new Set([
  "يا",
  "باشا",
  "فندم",
  "رييس",
  "لو",
  "سمحت",
  "من",
  "فضلك",
  "شكرا",
  "جزيلا",
  "please",
  "pls",
  "thanks",
  "thank",
  "you",
  "thx",
]);

export function parseApprovalVerdict(
  text: string,
  expectedToken: string,
  ctx: ApprovalParseContext = {},
): ApprovalVerdictResult {
  const cleanInput = text.replace(BIDI_MARKS_RE, "").trim();
  const normExpected = expectedToken.trim().toUpperCase();
  if (!cleanInput || !normExpected) {
    return { matched: false, usedToken: false, isExplicitVerb: false, reason: "no_verdict", remainder: "" };
  }

  const highStakes = Boolean(ctx.involvesMoney || ctx.involvesCall);

  // Extract 4-char alphanumeric tokens (matching ApprovalStore's 4-char token format)
  const tokenCandidates: string[] =
    cleanInput.toUpperCase().match(/(?:^|(?<=[\s،؛؟.,!:;(\["']))[A-Z0-9]{4}(?=$|[\s،؛؟.,!:;)\]"'])/g) ?? [];
  const hasExpectedToken = tokenCandidates.includes(normExpected);

  // Check if user typed a DIFFERENT uppercase+digit 4-char code (e.g. wrong token Z9Q4 instead of K7P2)
  const mixedCodeCandidates = tokenCandidates.filter((c) => /[A-Z]/.test(c) && /\d/.test(c));
  if (!hasExpectedToken && mixedCodeCandidates.length > 0) {
    return {
      matched: false,
      usedToken: false,
      isExplicitVerb: false,
      reason: "token_mismatch",
      remainder: cleanInput,
    };
  }

  // Remove the matched token (first occurrence) to inspect verdict words and remainder
  let withoutToken = cleanInput;
  if (hasExpectedToken) {
    const tokenRe = new RegExp(`(^|[\\s،؛؟.,!:;(\["'])${normExpected}(?=$|[\\s،؛؟.,!:;)\\]"'])`, "i");
    withoutToken = cleanInput.replace(tokenRe, "$1").trim();
  }

  const rawWords = withoutToken.split(/\s+/).filter(Boolean);
  const normWords = rawWords.map(normalizeWord).filter(Boolean);

  if (normWords.length === 0) {
    return { matched: false, usedToken: hasExpectedToken, isExplicitVerb: false, reason: "no_verdict", remainder: "" };
  }

  const first = normWords[0]!;
  const second = normWords[1];
  const third = normWords[2];
  const isExplicitVerb = normWords.some((w) => EXPLICIT_APPROVAL_VERBS.has(w));

  // Determine verdict class of leading words
  let strictVerdict: boolean | undefined;
  let consumedWords = 0;

  // Check multi-word strict phrases first
  for (const phrase of STRICT_APPROVE_PHRASES) {
    if (
      phrase.length === 2 &&
      first === phrase[0] &&
      second === phrase[1]
    ) {
      strictVerdict = true;
      consumedWords = 2;
      break;
    }
    if (
      phrase.length === 3 &&
      first === phrase[0] &&
      second === phrase[1] &&
      third === phrase[2]
    ) {
      strictVerdict = true;
      consumedWords = 3;
      break;
    }
  }

  if (strictVerdict === undefined) {
    if (STRICT_APPROVE_SINGLE.has(first)) {
      strictVerdict = true;
      consumedWords = 1;
    } else if (STRICT_DENY_SINGLE.has(first)) {
      strictVerdict = false;
      consumedWords = 1;
    }
  }

  let casualVerdict: boolean | undefined;
  if (strictVerdict === undefined) {
    if (CASUAL_AFFIRMATIVES.has(first)) {
      // Watch out for "تمام ارفض" or "طيب لا" where casual word is just a discourse opener before a strict denial/approval!
      if (second && STRICT_DENY_SINGLE.has(second)) {
        strictVerdict = false;
        consumedWords = 2;
      } else if (second && STRICT_APPROVE_SINGLE.has(second)) {
        strictVerdict = true;
        consumedWords = 2;
      } else {
        casualVerdict = true;
        consumedWords = 1;
      }
    } else if (CASUAL_NEGATIVES.has(first)) {
      casualVerdict = false;
      consumedWords = 1;
    }
  }

  // Consume optional trailing polite fillers ("موافق يا باشا", "yes please")
  while (consumedWords < normWords.length && POLITE_FILLERS.has(normWords[consumedWords]!)) {
    consumedWords++;
  }

  const remainder = rawWords
    .slice(consumedWords)
    .join(" ")
    .replace(/^[،؛؟.,!:;\-\s]+/, "")
    .trim();

  // Case A: Token WAS provided
  if (hasExpectedToken) {
    if (strictVerdict !== undefined) {
      return {
        matched: true,
        approved: strictVerdict,
        usedToken: true,
        isExplicitVerb,
        reason: strictVerdict ? "approved_with_token" : "denied_with_token",
        remainder,
      };
    }

    if (casualVerdict !== undefined) {
      // Casual affirmative ("تمام K7P2", "ماشي K7P2", "ok K7P2", "sure K7P2")
      // NEVER approves money or phone calls!
      if (casualVerdict === true && highStakes) {
        return {
          matched: false,
          usedToken: true,
          isExplicitVerb: false,
          rejectedCasual: true,
          reason: "casual_word_blocked_for_high_stakes",
          remainder,
        };
      }
      // Casual denial ("كنسل K7P2", "cancel K7P2") is always safe to deny, and casual yes on low-stakes with token is allowed
      return {
        matched: true,
        approved: casualVerdict,
        usedToken: true,
        isExplicitVerb: false,
        reason: casualVerdict ? "approved_with_token" : "denied_with_token",
        remainder,
      };
    }

    return {
      matched: false,
      usedToken: true,
      isExplicitVerb: false,
      reason: "no_verdict",
      remainder: withoutToken,
    };
  }

  // Case B: No token provided
  if (casualVerdict !== undefined) {
    return {
      matched: false,
      usedToken: false,
      isExplicitVerb: false,
      rejectedCasual: true,
      reason: highStakes ? "casual_word_blocked_for_high_stakes" : "casual_word_requires_token",
      remainder: cleanInput,
    };
  }

  if (strictVerdict !== undefined) {
    // Bare strict verdict is only accepted if `allowBareStrict: true` AND there is no extra unrelated sentence
    if (!ctx.allowBareStrict || remainder.length > 0) {
      return {
        matched: false,
        usedToken: false,
        isExplicitVerb,
        reason: "token_required",
        remainder: cleanInput,
      };
    }
    return {
      matched: true,
      approved: strictVerdict,
      usedToken: false,
      isExplicitVerb,
      reason: strictVerdict ? "approved_bare_strict" : "denied_bare_strict",
      remainder: "",
    };
  }

  return {
    matched: false,
    usedToken: false,
    isExplicitVerb: false,
    reason: "no_verdict",
    remainder: cleanInput,
  };
}
