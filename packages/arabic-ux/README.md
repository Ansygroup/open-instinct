<!-- Copyright (c) the project owner -->
# @open-instinct/arabic-ux

Pure, zero-network Arabic-first UX primitives for Open Instinct:

- **`detectDialect(text)`**: Classifies text into `egyptian | gulf | levantine | msa | mixed | english` with confidence score `[0, 1]` and matched lexical/morphological/Arabizi cues (`3araby`, `7aga`, code-switching).
- **`parseArabicDateTime(text, now, tz)`**: Parses natural Arabic relative & calendar expressions (`بكرة الساعة ٧ بالليل`, `بعد بكرة`, `الخميس الجاي الصبح`, `آخر الشهر`, Friday–Saturday weekend, Arabic-Indic digits `٠-٩`, `Africa/Cairo`, `Asia/Riyadh`) and returns explicit `candidates` whenever an expression is ambiguous (e.g., bare `الساعة ٧` without `صباحاً/مساءً`, or `"بكرة"` just after midnight)—never silently guessing.
- **`isolateBidi(text)`**: Wraps phone numbers (`+20...`), URLs, `@handles`, email addresses, and approval tokens (`K7P2`) in Unicode LRI/PDI (`\u2066...\u2069`) isolates so RTL text renders cleanly without scrambling LTR spans.
- **`parseApprovalVerdict(text, token, opts)`**: Strict bilingual approval parser (`موافق K7P2`, `ارفض K7P2`, `yes K7P2`). Casual words (`تمام`, `ماشي`, `اوكي`, `طيب`, `ok`, `sure`) **never** approve money (`purchase`, `amountUsd > 0`) or phone calls (`phone.call`).
- **`EGYPTIAN_STYLE_PRESETS`**: Prompt-ready Egyptian-friendly reply style presets (`concise`, `warm`, `formal`) with structured rules, greetings, and anti-patterns.
