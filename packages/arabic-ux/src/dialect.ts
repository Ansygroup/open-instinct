// Copyright (c) the project owner

/**
 * Dialect detection across Arabic scripts, Arabizi (3araby, 7aga, etc.), and code-switching.
 * Classifies text into: "egyptian" | "gulf" | "levantine" | "msa" | "mixed" | "english".
 */

export type DetectedDialect = "egyptian" | "gulf" | "levantine" | "msa" | "mixed" | "english";

export interface DialectCue {
  dialect: "egyptian" | "gulf" | "levantine" | "msa";
  pattern: string;
  weight: number;
  arabizi?: boolean;
}

export interface DialectDetectionResult {
  dialect: DetectedDialect;
  confidence: number;
  matchedCues: string[];
  scores: {
    egyptian: number;
    gulf: number;
    levantine: number;
    msa: number;
    english: number;
  };
  scriptMix: {
    hasArabicScript: boolean;
    hasLatinScript: boolean;
    hasArabizi: boolean;
    isCodeSwitched: boolean;
  };
}

const DIACRITICS_AND_TATWEEL_RE = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;
const ALEF_RE = /[أإآٱ]/g;
const YAA_RE = /[ىئ]/g;
const TEH_MARBUTA_RE = /ة/g;

export function normalizeDialectSurface(input: string): string {
  return input
    .normalize("NFKC")
    .replace(DIACRITICS_AND_TATWEEL_RE, "")
    .replace(ALEF_RE, "ا")
    .replace(YAA_RE, "ي")
    .replace(TEH_MARBUTA_RE, "ه")
    .toLowerCase()
    .replace(/[،؛؟!"#$%&'()*+,\-./:;<=>?@[\\\]^_`{|}~]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Curated lexicon of regional & register cues (normalized form).
 * Multi-word phrases and high-specificity morphological markers get higher weights.
 */
export const DIALECT_CUE_LEXICON: readonly DialectCue[] = [
  // --- Egyptian (العامية المصرية + المصري الفرانكو/Arabizi) ---
  { dialect: "egyptian", pattern: "ازيك", weight: 2.5 },
  { dialect: "egyptian", pattern: "عامل ايه", weight: 2.8 },
  { dialect: "egyptian", pattern: "اخبارك ايه", weight: 2.5 },
  { dialect: "egyptian", pattern: "عايز", weight: 2.2 },
  { dialect: "egyptian", pattern: "عايزه", weight: 2.2 },
  { dialect: "egyptian", pattern: "عاوز", weight: 2.2 },
  { dialect: "egyptian", pattern: "ازاي", weight: 2.4 },
  { dialect: "egyptian", pattern: "دلوقتي", weight: 2.5 },
  { dialect: "egyptian", pattern: "النهارده", weight: 2.5 },
  { dialect: "egyptian", pattern: "امبارح", weight: 2.3 },
  { dialect: "egyptian", pattern: "بكره", weight: 1.5 },
  { dialect: "egyptian", pattern: "بعد بكره", weight: 1.8 },
  { dialect: "egyptian", pattern: "كده", weight: 2.0 },
  { dialect: "egyptian", pattern: "ليه", weight: 1.4 },
  { dialect: "egyptian", pattern: "فين", weight: 1.8 },
  { dialect: "egyptian", pattern: "عشان", weight: 1.4 },
  { dialect: "egyptian", pattern: "علشان", weight: 2.0 },
  { dialect: "egyptian", pattern: "بتاع", weight: 2.3 },
  { dialect: "egyptian", pattern: "بتاعت", weight: 2.3 },
  { dialect: "egyptian", pattern: "بتاعي", weight: 2.3 },
  { dialect: "egyptian", pattern: "معلش", weight: 2.0 },
  { dialect: "egyptian", pattern: "خالص", weight: 1.7 },
  { dialect: "egyptian", pattern: "قوي", weight: 1.3 },
  { dialect: "egyptian", pattern: "اوي", weight: 2.0 },
  { dialect: "egyptian", pattern: "ماشي", weight: 1.4 },
  { dialect: "egyptian", pattern: "خلاص", weight: 1.2 },
  { dialect: "egyptian", pattern: "طيب", weight: 0.8 },
  { dialect: "egyptian", pattern: "بص", weight: 1.6 },
  { dialect: "egyptian", pattern: "شوفلي", weight: 1.8 },
  { dialect: "egyptian", pattern: "هاتلي", weight: 2.2 },
  { dialect: "egyptian", pattern: "ابعتلي", weight: 2.0 },
  { dialect: "egyptian", pattern: "فكرني", weight: 2.0 },
  { dialect: "egyptian", pattern: "كلملي", weight: 2.0 },
  { dialect: "egyptian", pattern: "الجاي", weight: 1.5 },
  { dialect: "egyptian", pattern: "الجايه", weight: 1.5 },
  { dialect: "egyptian", pattern: "امتي", weight: 2.2 },
  { dialect: "egyptian", pattern: "حاجه", weight: 2.0 },
  { dialect: "egyptian", pattern: "مفيش", weight: 2.4 },
  { dialect: "egyptian", pattern: "مبحبش", weight: 2.5 },
  { dialect: "egyptian", pattern: "مش", weight: 1.5 },
  { dialect: "egyptian", pattern: "يا باشا", weight: 2.5 },
  { dialect: "egyptian", pattern: "يا فندم", weight: 2.4 },
  { dialect: "egyptian", pattern: "يا ريت", weight: 1.3 },
  { dialect: "egyptian", pattern: "بالليل", weight: 1.4 },
  // Egyptian Arabizi
  { dialect: "egyptian", pattern: "3ayez", weight: 2.6, arabizi: true },
  { dialect: "egyptian", pattern: "3ayza", weight: 2.6, arabizi: true },
  { dialect: "egyptian", pattern: "7aga", weight: 2.5, arabizi: true },
  { dialect: "egyptian", pattern: "delwa2ty", weight: 2.8, arabizi: true },
  { dialect: "egyptian", pattern: "elnaharda", weight: 2.8, arabizi: true },
  { dialect: "egyptian", pattern: "ezayak", weight: 2.7, arabizi: true },
  { dialect: "egyptian", pattern: "ezayek", weight: 2.7, arabizi: true },
  { dialect: "egyptian", pattern: "3amel eh", weight: 2.8, arabizi: true },
  { dialect: "egyptian", pattern: "keda", weight: 2.0, arabizi: true },
  { dialect: "egyptian", pattern: "mafeesh", weight: 2.5, arabizi: true },
  { dialect: "egyptian", pattern: "bokra", weight: 2.0, arabizi: true },
  { dialect: "egyptian", pattern: "3ashan", weight: 2.0, arabizi: true },
  { dialect: "egyptian", pattern: "3araby", weight: 2.0, arabizi: true },
  { dialect: "egyptian", pattern: "eb3at", weight: 2.3, arabizi: true },
  { dialect: "egyptian", pattern: "ba2a", weight: 2.3, arabizi: true },

  // --- Gulf (اللهجة الخليجية) ---
  { dialect: "gulf", pattern: "شلونك", weight: 2.7 },
  { dialect: "gulf", pattern: "شلون", weight: 2.4 },
  { dialect: "gulf", pattern: "وشلون", weight: 2.6 },
  { dialect: "gulf", pattern: "ابغي", weight: 2.5 },
  { dialect: "gulf", pattern: "ابي", weight: 2.1 },
  { dialect: "gulf", pattern: "ابا", weight: 2.2 },
  { dialect: "gulf", pattern: "الحين", weight: 2.4 },
  { dialect: "gulf", pattern: "ذلحين", weight: 2.6 },
  { dialect: "gulf", pattern: "دحين", weight: 2.5 },
  { dialect: "gulf", pattern: "باجر", weight: 2.6 },
  { dialect: "gulf", pattern: "وايد", weight: 2.7 },
  { dialect: "gulf", pattern: "واجد", weight: 2.5 },
  { dialect: "gulf", pattern: "مره حلو", weight: 2.2 },
  { dialect: "gulf", pattern: "زين", weight: 1.9 },
  { dialect: "gulf", pattern: "طال عمرك", weight: 2.8 },
  { dialect: "gulf", pattern: "يعطيك العافيه", weight: 1.6 },
  { dialect: "gulf", pattern: "قواك الله", weight: 2.6 },
  { dialect: "gulf", pattern: "وش", weight: 2.1 },
  { dialect: "gulf", pattern: "ويش", weight: 2.3 },
  { dialect: "gulf", pattern: "اشفيك", weight: 2.5 },
  { dialect: "gulf", pattern: "عيل", weight: 2.4 },
  { dialect: "gulf", pattern: "يبيله", weight: 2.7 },
  { dialect: "gulf", pattern: "لاهنت", weight: 2.6 },
  { dialect: "gulf", pattern: "لا هنت", weight: 2.6 },
  { dialect: "gulf", pattern: "السالفه", weight: 2.3 },
  { dialect: "gulf", pattern: "فديتك", weight: 2.3 },
  { dialect: "gulf", pattern: "ابشر", weight: 2.2 },
  { dialect: "gulf", pattern: "تو الناس", weight: 2.5 },
  { dialect: "gulf", pattern: "ما قصرت", weight: 1.9 },
  // Gulf Arabizi
  { dialect: "gulf", pattern: "shlonak", weight: 2.7, arabizi: true },
  { dialect: "gulf", pattern: "al7een", weight: 2.6, arabizi: true },
  { dialect: "gulf", pattern: "abgha", weight: 2.6, arabizi: true },
  { dialect: "gulf", pattern: "wayed", weight: 2.7, arabizi: true },
  { dialect: "gulf", pattern: "bajer", weight: 2.5, arabizi: true },

  // --- Levantine (اللهجة الشامية) ---
  { dialect: "levantine", pattern: "كيفك", weight: 2.5 },
  { dialect: "levantine", pattern: "شو اخبارك", weight: 2.7 },
  { dialect: "levantine", pattern: "شو", weight: 2.2 },
  { dialect: "levantine", pattern: "بدي", weight: 2.6 },
  { dialect: "levantine", pattern: "بدك", weight: 2.5 },
  { dialect: "levantine", pattern: "هلق", weight: 2.7 },
  { dialect: "levantine", pattern: "هلا", weight: 1.2 },
  { dialect: "levantine", pattern: "هلأ", weight: 2.7 },
  { dialect: "levantine", pattern: "اسا", weight: 2.2 },
  { dialect: "levantine", pattern: "كتير", weight: 2.4 },
  { dialect: "levantine", pattern: "منيح", weight: 2.6 },
  { dialect: "levantine", pattern: "منيحه", weight: 2.6 },
  { dialect: "levantine", pattern: "مبارح", weight: 2.3 },
  { dialect: "levantine", pattern: "بكرا", weight: 2.2 },
  { dialect: "levantine", pattern: "ليش", weight: 1.8 },
  { dialect: "levantine", pattern: "وين", weight: 1.6 },
  { dialect: "levantine", pattern: "عنجد", weight: 2.6 },
  { dialect: "levantine", pattern: "كرمال", weight: 2.6 },
  { dialect: "levantine", pattern: "مشان", weight: 2.4 },
  { dialect: "levantine", pattern: "زلمه", weight: 2.6 },
  { dialect: "levantine", pattern: "تكرم عينك", weight: 2.8 },
  { dialect: "levantine", pattern: "يسلمو", weight: 2.3 },
  { dialect: "levantine", pattern: "ما في", weight: 2.0 },
  // Levantine Arabizi
  { dialect: "levantine", pattern: "baddi", weight: 2.6, arabizi: true },
  { dialect: "levantine", pattern: "7alla2", weight: 2.7, arabizi: true },
  { dialect: "levantine", pattern: "halla2", weight: 2.7, arabizi: true },
  { dialect: "levantine", pattern: "kteer", weight: 2.5, arabizi: true },
  { dialect: "levantine", pattern: "mnee7", weight: 2.7, arabizi: true },
  { dialect: "levantine", pattern: "kifak", weight: 2.5, arabizi: true },

  // --- Modern Standard Arabic / الفصحى (MSA) ---
  { dialect: "msa", pattern: "اريد", weight: 2.1 },
  { dialect: "msa", pattern: "ارغب", weight: 2.3 },
  { dialect: "msa", pattern: "يرجي", weight: 2.5 },
  { dialect: "msa", pattern: "الرجاء", weight: 2.4 },
  { dialect: "msa", pattern: "سوف", weight: 2.4 },
  { dialect: "msa", pattern: "غدا", weight: 2.1 },
  { dialect: "msa", pattern: "الان", weight: 1.7 },
  { dialect: "msa", pattern: "ماذا", weight: 2.3 },
  { dialect: "msa", pattern: "لماذا", weight: 2.3 },
  { dialect: "msa", pattern: "كيف حالك", weight: 2.3 },
  { dialect: "msa", pattern: "متي", weight: 2.0 },
  { dialect: "msa", pattern: "حيث", weight: 2.3 },
  { dialect: "msa", pattern: "كذلك", weight: 2.1 },
  { dialect: "msa", pattern: "ايضا", weight: 1.8 },
  { dialect: "msa", pattern: "القادم", weight: 1.9 },
  { dialect: "msa", pattern: "القادمه", weight: 1.9 },
  { dialect: "msa", pattern: "صباحا", weight: 1.6 },
  { dialect: "msa", pattern: "مساء", weight: 1.6 },
  { dialect: "msa", pattern: "هل يمكنك", weight: 2.5 },
  { dialect: "msa", pattern: "من فضلك", weight: 2.0 },
  { dialect: "msa", pattern: "جدوله", weight: 1.9 },
  { dialect: "msa", pattern: "تذكيري", weight: 1.9 },
  { dialect: "msa", pattern: "الموعد", weight: 1.4 },
  { dialect: "msa", pattern: "التقرير", weight: 1.5 },
];

const ARABIC_SCRIPT_RE = /[\u0600-\u06FF]/;
const LATIN_SCRIPT_RE = /[a-zA-Z]/;
/** Classic Arabizi digit-letter tokens like 3araby, 7aga, ma3lesh, 2olk, 5alas, 9aba7, 8aly. */
const ARABIZI_TOKEN_RE = /\b(?=[a-z0-9]*[a-z])(?=[a-z0-9]*[235789])[a-z235789]{3,}\b/gi;

const COMMON_ENGLISH_WORDS = new Set([
  "the", "and", "for", "with", "please", "schedule", "book", "meeting", "tomorrow",
  "today", "can", "you", "my", "check", "calendar", "send", "email", "flight",
  "hotel", "dinner", "remind", "me", "at", "in", "on", "to", "from", "what",
  "when", "where", "how", "is", "are", "this", "week", "next", "morning", "evening",
]);

function matchesWholePhrase(haystack: string, phrase: string): boolean {
  const padded = ` ${haystack} `;
  return padded.includes(` ${phrase} `);
}

export function detectDialect(text: string): DialectDetectionResult {
  const hasArabicScript = ARABIC_SCRIPT_RE.test(text);
  const hasLatinScript = LATIN_SCRIPT_RE.test(text);
  const norm = normalizeDialectSurface(text);
  const tokens = norm ? norm.split(" ") : [];

  const scores = {
    egyptian: 0,
    gulf: 0,
    levantine: 0,
    msa: 0,
    english: 0,
  };

  const matchedCues: string[] = [];
  let matchedArabiziLexicon = false;

  for (const cue of DIALECT_CUE_LEXICON) {
    const cueNorm = normalizeDialectSurface(cue.pattern);
    if (cueNorm && matchesWholePhrase(norm, cueNorm)) {
      scores[cue.dialect] += cue.weight;
      matchedCues.push(`${cue.dialect}:${cue.pattern}`);
      if (cue.arabizi) matchedArabiziLexicon = true;
    }
  }

  // Morphological prefix/suffix cues on Arabic tokens
  for (const tok of tokens) {
    if (!ARABIC_SCRIPT_RE.test(tok) || tok.length < 4) continue;
    // Egyptian negations: م...ش (e.g. معرفش، مقلتش، مجاش)
    if (/^م[\u0621-\u064A]{2,}ش$/.test(tok) && tok !== "معلش" && tok !== "مفيش") {
      scores.egyptian += 2.2;
      matchedCues.push(`egyptian:morph(مـ..ـش:${tok})`);
    }
    // Egyptian future prefix هـ + verb (هروح، هكلم، هسافر، هبعت)
    if (/^ه(روح|كلم|سافر|بعت|عمل|شوف|قابلك|حجز)$/.test(tok)) {
      scores.egyptian += 2.0;
      matchedCues.push(`egyptian:morph(هـ:${tok})`);
    }
    // Levantine progressive عم + verb (separate token "عم")
    if (tok === "عم") {
      scores.levantine += 2.0;
      matchedCues.push("levantine:عم");
    }
  }

  const arabiziMatches = text.match(ARABIZI_TOKEN_RE) ?? [];
  // Filter out pure hex/codes like "k7p2" (4-char uppercase/alphanumeric approval codes or version tags like "v2", "mp3")
  const genuineArabizi = arabiziMatches.filter((tok) => {
    const lower = tok.toLowerCase();
    if (/^(mp3|mp4|v\d+|h264|x86|b2b|b2c|p2p|o2|k7p2|[a-z]\d[a-z]\d)$/i.test(lower)) return false;
    return /[235789]/.test(lower) && /[aeiouy]/.test(lower);
  });

  const hasArabizi = matchedArabiziLexicon || genuineArabizi.length > 0;
  if (genuineArabizi.length > 0 && scores.egyptian === 0 && scores.gulf === 0 && scores.levantine === 0) {
    // Generic Arabizi defaults slightly toward Egyptian/colloquial unless disambiguated, record cue
    scores.egyptian += 1.2 * genuineArabizi.length;
    for (const ga of genuineArabizi) {
      matchedCues.push(`arabizi:${ga.toLowerCase()}`);
    }
  }

  // Count English words (excluding matched Arabizi tokens)
  const arabiziSet = new Set(genuineArabizi.map((t) => t.toLowerCase()));
  let englishWordCount = 0;
  let latinTokenCount = 0;
  for (const tok of tokens) {
    if (/^[a-z]+$/.test(tok) && !arabiziSet.has(tok)) {
      // Skip if this token was part of an Arabizi lexicon match
      const inArabiziCue = DIALECT_CUE_LEXICON.some(
        (c) => c.arabizi && c.pattern.split(" ").includes(tok),
      );
      if (inArabiziCue) continue;
      latinTokenCount++;
      if (COMMON_ENGLISH_WORDS.has(tok) || tok.length >= 3) {
        englishWordCount++;
      }
    }
  }
  scores.english = Number((englishWordCount * 1.1).toFixed(2));

  const arabicDialectEntries: Array<["egyptian" | "gulf" | "levantine" | "msa", number]> = [
    ["egyptian", scores.egyptian],
    ["gulf", scores.gulf],
    ["levantine", scores.levantine],
    ["msa", scores.msa],
  ];
  arabicDialectEntries.sort((a, b) => b[1] - a[1]);

  const topArabic = arabicDialectEntries[0]!;
  const secondArabic = arabicDialectEntries[1]!;
  const totalArabicScore =
    scores.egyptian + scores.gulf + scores.levantine + scores.msa;

  const isCodeSwitched =
    (hasArabicScript && englishWordCount >= 2) ||
    (hasArabizi && englishWordCount >= 2);

  // Case 1: No Arabic script, no Arabizi, and English/Latin present -> "english"
  if (!hasArabicScript && !hasArabizi && totalArabicScore === 0) {
    const conf = latinTokenCount > 0 ? Math.min(0.98, 0.65 + latinTokenCount * 0.06) : 0.5;
    return {
      dialect: "english",
      confidence: Number(conf.toFixed(3)),
      matchedCues: englishWordCount > 0 ? ["english:latin-words"] : [],
      scores,
      scriptMix: { hasArabicScript, hasLatinScript, hasArabizi, isCodeSwitched },
    };
  }

  // Case 2: Arabic script present, but zero regional/MSA cues matched -> neutral MSA fallback
  if (hasArabicScript && totalArabicScore === 0) {
    if (englishWordCount >= 3) {
      return {
        dialect: "mixed",
        confidence: 0.68,
        matchedCues: ["arabic:script", "english:code-switch"],
        scores,
        scriptMix: { hasArabicScript, hasLatinScript, hasArabizi, isCodeSwitched: true },
      };
    }
    scores.msa = 1.0;
    return {
      dialect: "msa",
      confidence: 0.6,
      matchedCues: ["msa:neutral-arabic-default"],
      scores,
      scriptMix: { hasArabicScript, hasLatinScript, hasArabizi, isCodeSwitched },
    };
  }

  // Case 3: Heavy code-switching where English dominates or ties closely with weak Arabic, OR two distinct regional dialects strongly mixed
  const twoColloquialsClash =
    topArabic[1] >= 2.0 &&
    secondArabic[1] >= 2.0 &&
    topArabic[0] !== "msa" &&
    secondArabic[0] !== "msa" &&
    secondArabic[1] / topArabic[1] >= 0.6;

  const heavyEnglishArabicMix =
    isCodeSwitched &&
    englishWordCount >= 4 &&
    scores.english >= topArabic[1] * 0.95;

  if (twoColloquialsClash || heavyEnglishArabicMix) {
    const conf = Math.min(0.92, 0.65 + (topArabic[1] + secondArabic[1]) * 0.04);
    return {
      dialect: "mixed",
      confidence: Number(conf.toFixed(3)),
      matchedCues,
      scores,
      scriptMix: { hasArabicScript, hasLatinScript, hasArabizi, isCodeSwitched },
    };
  }

  // Case 4: Clear winning Arabic variety (even with natural 1-2 English loanwords like "meeting" or "PDF")
  const margin = topArabic[1] - secondArabic[1];
  const rawConf = 0.55 + Math.min(0.42, topArabic[1] * 0.08 + margin * 0.05);

  return {
    dialect: topArabic[0],
    confidence: Number(Math.min(0.99, rawConf).toFixed(3)),
    matchedCues,
    scores,
    scriptMix: { hasArabicScript, hasLatinScript, hasArabizi, isCodeSwitched },
  };
}
