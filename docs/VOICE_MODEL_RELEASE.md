# Configured model and voice release — 2026-11-13

Deployed working snapshot `20261113T105909Z` to Myanmar Docker first, then Modal. Archive SHA-256 `aedcd8179c2f1669bbedd7f03d4a13a1fdc3b01c449714232d16a743d762d632`. Includes current owner edits; not an exact older Git HEAD release. User data, stable private configuration and separate AI Chat services retained.

Both production Next.js environments match local configuration. LLM: `google/gemma-4-31b-it`; Myanmar TTS: `avibi-tts-burmese-1.0`, voice `voice1`; English TTS: `avibi-tts-micro-1.0`, voice `bi_global_female_sophia_ads`. The product calls configured gateways; model weights are hosted by those gateways. Keys remain server-only and are absent from receipts/images/Git.

Root cause: in-workout playback requested cached audio only, while whole-catalog synthesis was off. Missing cached cues therefore used device speech. Parallel audio fetches also had a2-second timeout. Myanmar server initially had just1 cached MP3, whereas Modal had167, without assurance that the current cue/model/voice text existed.

New authenticated `POST /api/training/tts/prepare` prepares fixed cues/counts and names for at most2 exercises. It accepts no arbitrary text, validates IDs, limits preparations to6/user/minute and uses4 workers. Content hashes include model, voice and script. Concurrent synthesis is shared; atomic rename prevents partial cache files. Durable commit precedes response. Startup bulk warm-up remains disabled.

Intro/player preparation creates only missing files and preloads the selected audio. Initial countdown waits for preparation, excludes that wait from active duration, and shows the existing localized loading/failure copy. During playback, cached-only requests remain provider-free; timeout is15s and bounded memory holds48 clips/24 preparation promises. Device fallback remains available with a preparation/audio failure indicator.

- **PASS:** production builds on both targets;2 targeted tests/2 files (mock provider, no external network), proving first generation, disk reuse, provider-free cached playback, invalid-ID/input rejection and number normalization. Existing broad suites were not rerun.
- **PASS:** actual MY/EN fixed cue requests on both configured gateways:21,549/8,492 audio bytes, repeat cached and byte-identical. The administrative check creates only public fixed audio and commits through the existing web persistence bridge; no user records/synthetic accounts.
- **PASS:** both LLM gateways return metadata HTTP200 and list the configured model. LLM inference was not called during verification.
- **NOT TESTED:** actual LLM conversation/tool response, latest browser preparation rendering/audio unlock, physical devices and fluent spoken-language approval. Receiving audio bytes does not certify voice naturalness or native playback behavior.

Sanitized evidence: `evidence/voice-model-release/`. Workspace full receipts/logs: `../evidence/live-{model-config,voice-verification}.json`, `../evidence/voice-model-{stage,server,modal}.txt`. The container-exec shell alone can omit runtime secrets; audit reads the production Next.js process environment and checks the production database path to distinguish preview processes.
