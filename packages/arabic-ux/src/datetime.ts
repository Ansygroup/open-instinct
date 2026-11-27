// Copyright (c) the project owner

/**
 * Timezone-aware Arabic natural date/time parser.
 *
 * Key guarantees:
 * 1. Handles Egyptian, Gulf, Levantine & MSA relative expressions ("بكرة الساعة ٧ بالليل",
 *    "بعد بكرة", "الخميس الجاي الصبح", "آخر الشهر", "الويك إند الجاي" -> Friday/Saturday).
 * 2. Converts Arabic-Indic (٠-٩) & Eastern Arabic (۰-۹) digits cleanly.
 * 3. Respects IANA timezones (`Africa/Cairo`, `Asia/Riyadh`, etc.) accurately without external deps.
 * 4. NEVER silently guesses when ambiguous:
 *    - Bare 1..12 hour without daypart ("الساعة ٧" without الصبح / بالليل / مساءً) -> `ambiguous: true`
 *      with two explicit candidates (AM and PM).
 *    - Relative day words ("بكرة", "بعد بكرة") spoken between 00:00 and 03:59 local time ->
 *      `ambiguous: true` with candidates for both "sleep-cycle tomorrow (later today)" and "calendar tomorrow".
 *    - "الويك إند" (Friday–Saturday weekend in Egypt/Saudi) without a specific day ->
 *      `ambiguous: true` with Friday and Saturday candidates.
 */

export interface DateTimeCandidate {
  /** ISO-8601 UTC instant corresponding to the local wall-clock time in `timeZone`. */
  isoUtc: string;
  /** Formatted local wall-clock timestamp `YYYY-MM-DDTHH:mm:ss` in `timeZone`. */
  localIso: string;
  /** Human-readable explanation in Arabic/English of what this candidate represents. */
  label: string;
}

export interface ArabicDateTimeResult {
  matched: boolean;
  ambiguous: boolean;
  reason?: string;
  timeZone: string;
  /** Populated ONLY when `matched === true` and `ambiguous === false`. */
  resolved?: DateTimeCandidate;
  /** Always contains 1 item when unambiguous, 2+ items when ambiguous, or 0 when unmatched. */
  candidates: DateTimeCandidate[];
}

interface WallClock {
  year: number;
  month: number; // 1..12
  day: number; // 1..31
  hour: number; // 0..23
  minute: number; // 0..59
  second: number; // 0..59
  weekday: number; // 0=Sun .. 6=Sat
}

const ARABIC_INDIC_RE = /[\u0660-\u0669]/g;
const EASTERN_ARABIC_RE = /[\u06F0-\u06F9]/g;
const DIACRITICS_RE = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;

function toAsciiDigits(s: string): string {
  return s
    .replace(ARABIC_INDIC_RE, (c) => String(c.charCodeAt(0) - 0x0660))
    .replace(EASTERN_ARABIC_RE, (c) => String(c.charCodeAt(0) - 0x06f0));
}

function normAr(s: string): string {
  return toAsciiDigits(s.normalize("NFKC"))
    .replace(DIACRITICS_RE, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/[ىئ]/g, "ي")
    .replace(/ة/g, "ه")
    .toLowerCase()
    .replace(/[،؛؟!"#$%&'()*+,./:;<=>?@[\\\]^_`{|}~-]/g, (m) => (m === ":" ? ":" : " "))
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Safe whole-word/phrase boundary helper for normalized Arabic + ASCII strings
 * (avoids JS `\b`, which only recognizes ASCII `[A-Za-z0-9_]` as word characters!).
 */
function hasPhrase(haystack: string, ...phrases: string[]): boolean {
  const padded = ` ${haystack} `;
  return phrases.some((p) => padded.includes(` ${p} `));
}

function execUnicodeToken(haystack: string, innerPattern: string): RegExpExecArray | null {
  const re = new RegExp(`(?:^|\\s)(?:${innerPattern})(?=\\s|$)`);
  return re.exec(haystack);
}

const WEEKDAY_MAP: ReadonlyArray<{ names: string[]; dow: number; arLabel: string }> = [
  { names: ["الاحد", "احد", "حد", "الحد"], dow: 0, arLabel: "الأحد" },
  { names: ["الاثنين", "الاتنين", "اثنين", "اتنين"], dow: 1, arLabel: "الاثنين" },
  { names: ["الثلاثاء", "التلات", "ثلاثاء", "تلات"], dow: 2, arLabel: "الثلاثاء" },
  { names: ["الاربعاء", "الاربع", "اربعاء", "اربع"], dow: 3, arLabel: "الأربعاء" },
  { names: ["الخميس", "خميس"], dow: 4, arLabel: "الخميس" },
  { names: ["الجمعه", "جمعه"], dow: 5, arLabel: "الجمعة" },
  { names: ["السبت", "سبت"], dow: 6, arLabel: "السبت" },
];

function extractWallClock(instant: Date, timeZone: string): WallClock {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour12: false,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    weekday: "short",
  });
  const parts = fmt.formatToParts(instant);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "0";
  const year = Number(get("year"));
  const month = Number(get("month"));
  const day = Number(get("day"));
  let hour = Number(get("hour"));
  if (hour === 24) hour = 0;
  const minute = Number(get("minute"));
  const second = Number(get("second"));
  const wdStr = get("weekday");
  const wdMap: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  const weekday = wdMap[wdStr] ?? new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return { year, month, day, hour, minute, second, weekday };
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function formatLocalIso(y: number, m: number, d: number, hh: number, mm: number, ss = 0): string {
  return `${y}-${pad2(m)}-${pad2(d)}T${pad2(hh)}:${pad2(mm)}:${pad2(ss)}`;
}

/**
 * Convert local wall-clock `(year, month, day, hour, minute)` in `timeZone` into a UTC `Date`.
 * Uses iterative offset refinement so any timezone / DST offset resolves accurately.
 */
function wallClockToUtcDate(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  timeZone: string,
): Date {
  const targetUtcLikeMs = Date.UTC(year, month - 1, day, hour, minute, 0, 0);
  let guessMs = targetUtcLikeMs;

  for (let i = 0; i < 3; i++) {
    const wc = extractWallClock(new Date(guessMs), timeZone);
    const observedMs = Date.UTC(wc.year, wc.month - 1, wc.day, wc.hour, wc.minute, wc.second, 0);
    const diffMs = targetUtcLikeMs - observedMs;
    if (diffMs === 0) break;
    guessMs += diffMs;
  }

  return new Date(guessMs);
}

function addCalendarDays(year: number, month: number, day: number, deltaDays: number): { year: number; month: number; day: number; weekday: number } {
  const dt = new Date(Date.UTC(year, month - 1, day + deltaDays));
  return {
    year: dt.getUTCFullYear(),
    month: dt.getUTCMonth() + 1,
    day: dt.getUTCDate(),
    weekday: dt.getUTCDay(),
  };
}

function lastDayOfMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

interface DateTarget {
  year: number;
  month: number;
  day: number;
  label: string;
}

interface TimeTarget {
  hour: number;
  minute: number;
  label: string;
}

const WORD_HOURS: Readonly<Record<string, number>> = {
  واحده: 1,
  وحده: 1,
  اتنين: 2,
  اثنين: 2,
  تلاته: 3,
  ثلاثه: 3,
  اربعه: 4,
  خمسه: 5,
  سته: 6,
  سبعه: 7,
  تمانيه: 8,
  ثمانيه: 8,
  تسعه: 9,
  عشره: 10,
  حداشر: 11,
  احدعشر: 11,
  اتناشر: 12,
  اثناعشر: 12,
};

function parseTimePart(norm: string): {
  explicit: boolean;
  ambiguousReason?: string;
  times: TimeTarget[];
} {
  const hasMorning = hasPhrase(norm, "الصبح", "صباحا", "صباح", "ص", "الفجر", "بدري");
  const hasNoon = hasPhrase(norm, "الظهر", "الضهر", "ظهرا");
  const hasAfternoon = hasPhrase(norm, "العصر", "عصرا", "بعد الظهر", "بعد الضهر");
  const hasEvening = hasPhrase(norm, "بالليل", "بليل", "مساء", "م", "المغرب", "العشاء", "العشا");

  let minuteOffset = 0;
  let hasMinuteModifier = false;
  if (hasPhrase(norm, "ونص", "ونصف")) {
    minuteOffset = 30;
    hasMinuteModifier = true;
  } else if (hasPhrase(norm, "الا ربع")) {
    minuteOffset = -15;
    hasMinuteModifier = true;
  } else if (hasPhrase(norm, "وربع")) {
    minuteOffset = 15;
    hasMinuteModifier = true;
  } else if (hasPhrase(norm, "الا تلت", "الا ثلث")) {
    minuteOffset = -20;
    hasMinuteModifier = true;
  } else if (hasPhrase(norm, "وتلت", "وثلث")) {
    minuteOffset = 20;
    hasMinuteModifier = true;
  }

  let rawHour: number | undefined;
  let rawMinute: number | undefined;

  const colonMatch = /(?:^|\s)(\d{1,2}):(\d{2})(?=\s|$)/.exec(norm);
  if (colonMatch) {
    rawHour = Number(colonMatch[1]);
    rawMinute = Number(colonMatch[2]);
  } else {
    const hourAfterWord = execUnicodeToken(norm, "(?:الساعه|ساعه|ع الساعه|علي الساعه)\\s+(\\d{1,2})");
    if (hourAfterWord) {
      rawHour = Number(hourAfterWord[1]);
    } else {
      for (const [word, hVal] of Object.entries(WORD_HOURS)) {
        if (
          (hasPhrase(norm, `الساعه ${word}`) || hasPhrase(norm, word)) &&
          (hasPhrase(norm, "الساعه") || hasMorning || hasEvening || hasAfternoon || hasNoon || hasMinuteModifier)
        ) {
          rawHour = hVal;
          break;
        }
      }
      if (rawHour === undefined) {
        const bareWithDaypart = execUnicodeToken(
          norm,
          "(\\d{1,2})\\s+(?:ونص\\s+|وربع\\s+|الا ربع\\s+)?(?:الصبح|صباحا|ص|بالليل|بليل|مساء|م|الظهر|الضهر|العصر)",
        );
        if (bareWithDaypart) {
          rawHour = Number(bareWithDaypart[1]);
        }
      }
    }
  }

  if (rawHour !== undefined && (rawHour < 0 || rawHour > 23 || (rawMinute !== undefined && rawMinute > 59))) {
    return { explicit: false, times: [] };
  }

  const applyOffset = (h24: number, baseMin: number): { hour: number; minute: number } => {
    let total = h24 * 60 + baseMin + (rawMinute === undefined ? minuteOffset : 0);
    total = ((total % 1440) + 1440) % 1440;
    return { hour: Math.floor(total / 60), minute: total % 60 };
  };

  if (rawHour !== undefined) {
    const baseMin = rawMinute ?? 0;

    if (rawHour >= 13 || rawHour === 0) {
      const t = applyOffset(rawHour, baseMin);
      return {
        explicit: true,
        times: [{ ...t, label: `${pad2(t.hour)}:${pad2(t.minute)}` }],
      };
    }

    if (hasMorning) {
      const h24 = rawHour === 12 ? 0 : rawHour;
      const t = applyOffset(h24, baseMin);
      return { explicit: true, times: [{ ...t, label: `${pad2(t.hour)}:${pad2(t.minute)} صباحاً` }] };
    }
    if (hasEvening || hasAfternoon) {
      const h24 = rawHour < 12 ? rawHour + 12 : 12;
      const t = applyOffset(h24, baseMin);
      return { explicit: true, times: [{ ...t, label: `${pad2(t.hour)}:${pad2(t.minute)} مساءً` }] };
    }
    if (hasNoon) {
      const h24 = rawHour === 12 ? 12 : rawHour < 6 ? rawHour + 12 : rawHour;
      const t = applyOffset(h24, baseMin);
      return { explicit: true, times: [{ ...t, label: `${pad2(t.hour)}:${pad2(t.minute)} ظهراً` }] };
    }

    // AMBIGUOUS HOUR (1..12 without صباحاً / مساءً)! Return both AM and PM candidates, never guess.
    const amH24 = rawHour === 12 ? 0 : rawHour;
    const pmH24 = rawHour === 12 ? 12 : rawHour + 12;
    const am = applyOffset(amH24, baseMin);
    const pm = applyOffset(pmH24, baseMin);
    return {
      explicit: true,
      ambiguousReason: `Hour ${rawHour} has no AM/PM indicator (صباحاً أو مساءً)`,
      times: [
        { ...am, label: `${pad2(am.hour)}:${pad2(am.minute)} صباحاً (AM)` },
        { ...pm, label: `${pad2(pm.hour)}:${pad2(pm.minute)} مساءً (PM)` },
      ],
    };
  }

  if (hasMorning) {
    return { explicit: true, times: [{ hour: 9, minute: 0, label: "09:00 الصبح" }] };
  }
  if (hasNoon) {
    return { explicit: true, times: [{ hour: 12, minute: 0, label: "12:00 الظهر" }] };
  }
  if (hasAfternoon) {
    return { explicit: true, times: [{ hour: 16, minute: 0, label: "16:00 العصر" }] };
  }
  if (hasEvening) {
    return { explicit: true, times: [{ hour: 20, minute: 0, label: "20:00 بالليل" }] };
  }

  return { explicit: false, times: [{ hour: 9, minute: 0, label: "09:00 (افتراضي صباحاً)" }] };
}

export function parseArabicDateTime(
  text: string,
  now: Date = new Date(),
  tz = "Africa/Cairo",
): ArabicDateTimeResult {
  const localNow = extractWallClock(now, tz);
  const norm = normAr(text);

  if (!norm) {
    return { matched: false, ambiguous: false, timeZone: tz, candidates: [] };
  }

  const isAfterMidnightWindow = localNow.hour >= 0 && localNow.hour < 4;
  const dates: DateTarget[] = [];
  let dateAmbiguousReason: string | undefined;

  // 1. Check "بعد بكرة / بعد غد / عقب باجر" BEFORE "بكرة"
  if (hasPhrase(norm, "بعد بكره", "بعد بكرا", "بعد غد", "عقب باجر")) {
    const d2 = addCalendarDays(localNow.year, localNow.month, localNow.day, 2);
    if (isAfterMidnightWindow) {
      const d1 = addCalendarDays(localNow.year, localNow.month, localNow.day, 1);
      dateAmbiguousReason = "Phrase spoken after midnight (00:00–03:59): 'بعد بكرة' may mean +1 or +2 calendar days";
      dates.push(
        { year: d1.year, month: d1.month, day: d1.day, label: "بعد بكرة (حسب السهر قبل الفجر +١ يوم)" },
        { year: d2.year, month: d2.month, day: d2.day, label: "بعد بكرة (تقويمياً +٢ يوم)" },
      );
    } else {
      dates.push({ year: d2.year, month: d2.month, day: d2.day, label: "بعد بكرة" });
    }
  } else if (hasPhrase(norm, "بكره", "بكرا", "غدا", "باجر")) {
    // 2. "بكرة / غداً / باجر"
    const d1 = addCalendarDays(localNow.year, localNow.month, localNow.day, 1);
    if (isAfterMidnightWindow) {
      dateAmbiguousReason = "Phrase spoken after midnight (00:00–03:59): 'بكرة' may mean later today (after sleep) or calendar tomorrow";
      dates.push(
        { year: localNow.year, month: localNow.month, day: localNow.day, label: "اليوم بعد النوم (لأن الوقت بعد نص الليل)" },
        { year: d1.year, month: d1.month, day: d1.day, label: "بكرة تقويمياً" },
      );
    } else {
      dates.push({ year: d1.year, month: d1.month, day: d1.day, label: "بكرة" });
    }
  } else if (hasPhrase(norm, "النهارده", "النهاردا", "اليوم", "هاليوم")) {
    // 3. "النهارده / اليوم"
    dates.push({ year: localNow.year, month: localNow.month, day: localNow.day, label: "النهارده" });
  } else if (hasPhrase(norm, "اخر الشهر", "نهايه الشهر")) {
    // 4. "آخر الشهر / نهاية الشهر"
    const lastDay = lastDayOfMonth(localNow.year, localNow.month);
    dates.push({
      year: localNow.year,
      month: localNow.month,
      day: lastDay,
      label: `آخر الشهر (${localNow.year}-${pad2(localNow.month)}-${pad2(lastDay)})`,
    });
  } else if (hasPhrase(norm, "اول الشهر الجاي", "اول الشهر القادم")) {
    const nextMonth = localNow.month === 12 ? 1 : localNow.month + 1;
    const nextYear = localNow.month === 12 ? localNow.year + 1 : localNow.year;
    dates.push({
      year: nextYear,
      month: nextMonth,
      day: 1,
      label: `أول الشهر الجاي (${nextYear}-${pad2(nextMonth)}-01)`,
    });
  } else if (hasPhrase(norm, "الويك اند", "الويكاند", "عطله نهايه الاسبوع")) {
    // 5. Friday-Saturday weekend (Egypt, Saudi Arabia, Gulf)
    let deltaToFri = (5 - localNow.weekday + 7) % 7;
    if (deltaToFri === 0) deltaToFri = 7;
    const fri = addCalendarDays(localNow.year, localNow.month, localNow.day, deltaToFri);
    const sat = addCalendarDays(localNow.year, localNow.month, localNow.day, deltaToFri + 1);
    dateAmbiguousReason = "الويك إند يشمل الجمعة والسبت؛ يرجى تحديد اليوم";
    dates.push(
      { year: fri.year, month: fri.month, day: fri.day, label: "الجمعة (بداية الويك إند)" },
      { year: sat.year, month: sat.month, day: sat.day, label: "السبت (ثاني يوم الويك إند)" },
    );
  } else {
    // 6. Named weekdays: e.g. "الخميس الجاي", "يوم الجمعة"
    for (const entry of WEEKDAY_MAP) {
      const matchedName = entry.names.find(
        (n) => hasPhrase(norm, n) || hasPhrase(norm, `يوم ${n}`),
      );
      if (matchedName) {
        let delta = (entry.dow - localNow.weekday + 7) % 7;
        if (delta === 0) delta = 7;
        const target = addCalendarDays(localNow.year, localNow.month, localNow.day, delta);
        dates.push({
          year: target.year,
          month: target.month,
          day: target.day,
          label: `${entry.arLabel} (${target.year}-${pad2(target.month)}-${pad2(target.day)})`,
        });
        break;
      }
    }
  }

  const timeParsed = parseTimePart(norm);

  if (dates.length === 0 && !timeParsed.explicit) {
    return { matched: false, ambiguous: false, timeZone: tz, candidates: [] };
  }

  if (dates.length === 0 && timeParsed.explicit) {
    if (isAfterMidnightWindow) {
      const d1 = addCalendarDays(localNow.year, localNow.month, localNow.day, 1);
      dateAmbiguousReason = "Time given after midnight without explicit date";
      dates.push(
        { year: localNow.year, month: localNow.month, day: localNow.day, label: "اليوم" },
        { year: d1.year, month: d1.month, day: d1.day, label: "غداً" },
      );
    } else {
      dates.push({ year: localNow.year, month: localNow.month, day: localNow.day, label: "اليوم" });
    }
  }

  const candidates: DateTimeCandidate[] = [];
  for (const d of dates) {
    for (const t of timeParsed.times) {
      const utcDate = wallClockToUtcDate(d.year, d.month, d.day, t.hour, t.minute, tz);
      candidates.push({
        isoUtc: utcDate.toISOString(),
        localIso: formatLocalIso(d.year, d.month, d.day, t.hour, t.minute, 0),
        label: `${d.label} — ${t.label}`,
      });
    }
  }

  const reasons = [dateAmbiguousReason, timeParsed.ambiguousReason].filter(Boolean);
  const ambiguous = candidates.length > 1 || reasons.length > 0;

  return {
    matched: true,
    ambiguous,
    ...(reasons.length > 0 ? { reason: reasons.join("; ") } : {}),
    timeZone: tz,
    ...(!ambiguous && candidates[0] ? { resolved: candidates[0] } : {}),
    candidates,
  };
}
