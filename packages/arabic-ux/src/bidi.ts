// Copyright (c) the project owner

/**
 * Unicode Bidirectional (BiDi) isolation helpers for RTL Arabic text.
 *
 * Wraps LTR islands—URLs, email addresses, E.164/local phone numbers, `@handles`,
 * and uppercase alphanumeric verification/approval codes (e.g. `K7P2`)—inside
 * Left-to-Right Isolate (`LRI`, U+2066) and Pop Directional Isolate (`PDI`, U+2069),
 * without double-wrapping spans that are already isolated.
 */

export const LRI = "\u2066";
export const PDI = "\u2069";

/**
 * Combined regex matching LTR technical tokens in priority order:
 * 1. Already-isolated spans `\u2066...\u2069` (preserved verbatim so `isolateBidi` is idempotent)
 * 2. URLs (`https?://...`)
 * 3. Email addresses (`user@domain.tld`)
 * 4. International / formatted phone numbers (`+20 100 123 4567`, `+1-415-555-0100`, `01012345678`)
 * 5. Agent / social `@handles` (`@maria-instinct`, `@sam_lee`)
 * 6. Alphanumeric codes & tokens containing both letters and digits or hyphenated codes (`K7P2`, `INV-2026`, `ABCD-EFGH`)
 */
const LTR_ISLAND_RE = new RegExp(
  [
    // 1. Existing LRI..PDI block
    "(\\u2066[^\\u2069]*\\u2069)",
    // 2. URLs (strip trailing sentence punctuation in replacer)
    "(https?:\\/\\/[^\\s\\u2066\\u2069]+)",
    // 3. Emails
    "([a-zA-Z0-9._%+\\-]+@[a-zA-Z0-9.\\-]+\\.[a-zA-Z]{2,})",
    // 4. Phone numbers: +country ... or Egyptian/Gulf 01x / 05x 9-11 digit numbers
    "(\\+\\d[\\d\\s()\\-]{6,}\\d|\\b0(?:1[0125]\\d{8}|5\\d{8})\\b)",
    // 5. @handles (preceded by start or non-word/Arabic whitespace)
    "((?:^|(?<=[\\s،؛؟(\\[«\"']))@[a-zA-Z0-9_][a-zA-Z0-9_.\\-]{1,62})",
    // 6. Short approval/pairing/reference codes: uppercase+digit mix (e.g. K7P2) or UPPER-UPPER pairing code (e.g. ABCD-EFGH)
    "(\\b(?:(?=[A-Z0-9]*[A-Z])(?=[A-Z0-9]*\\d)[A-Z0-9]{3,12}|[A-Z0-9]{4}-[A-Z0-9]{4})\\b)",
  ].join("|"),
  "g",
);

const TRAILING_PUNCT_RE = /[.,;:!?،؛؟)\]»"']+$/;

/**
 * Wrap phone numbers, URLs, emails, `@handles`, and verification/approval codes
 * in Unicode LRI (`\u2066`) ... PDI (`\u2069`) isolates so they render left-to-right
 * cleanly inside RTL Arabic paragraphs. Idempotent if called multiple times.
 */
export function isolateBidi(text: string): string {
  if (!text) return text;

  return text.replace(LTR_ISLAND_RE, (fullMatch, alreadyIsolated: string | undefined) => {
    if (alreadyIsolated) {
      return alreadyIsolated;
    }

    // Keep trailing punctuation outside the isolate (e.g. "https://example.com،")
    const trailingMatch = TRAILING_PUNCT_RE.exec(fullMatch);
    if (trailingMatch && !fullMatch.endsWith(")")) {
      const punct = trailingMatch[0];
      const core = fullMatch.slice(0, fullMatch.length - punct.length);
      return `${LRI}${core}${PDI}${punct}`;
    }

    return `${LRI}${fullMatch}${PDI}`;
  });
}

/**
 * Strip LRI/PDI directional isolate markers (useful for plain-text comparison in tests).
 */
export function stripBidiIsolates(text: string): string {
  return text.replace(/[\u2066\u2067\u2068\u2069]/g, "");
}
