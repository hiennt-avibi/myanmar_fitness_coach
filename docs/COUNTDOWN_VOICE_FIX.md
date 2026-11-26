# Countdown language follow-up — 2026-11-13

The preceding Myanmar release already sends English number words to TTS. However, its countdown request URL stayed identical to releases that sent bare digits; the audio API advertises a private 24-hour browser cache. A browser can therefore keep old spoken-number clips after a deployment. Device fallback also allowed speaking without an explicitly matching voice, leaving a Vietnamese system voice available when no English voice was loaded.

The client now sends an explicit language and a countdown revision in the URL. The same revision separates only countdown files in the server cache; other fixed narration remains reusable. Both languages send explicit number words. Device fallback selects an exact language subtag (Myanmar, or the existing English fallback); no compatible voice produces the existing audio warning instead of calling system-default speech.

Regression checks cover Vietnamese-only/unloaded voice lists, locale switching with Vietnamese as device default, English preparation payloads, replacement of old on-disk countdown audio in both languages, and cached playback without additional provider requests. Production verification and release evidence are recorded in the workspace status and `evidence/countdown-deploy.txt` / `evidence/server-countdown-live.json`.

The live probe generates or reuses only the ten fixed 1–5 countdown clips through configured TTS gateways. It writes no user records and calls no LLM. Receiving audio and replaying identical bytes is not a listening test; physical device playback and fluent Burmese review remain separate checks.
