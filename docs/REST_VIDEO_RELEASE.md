# Short rest and original video release — 2026-11-13

Deployed working snapshot `20261113T093547Z` to Myanmar Docker first, then existing Modal POC. Archive SHA-256: `1743806ca92233688d15a91511aae1a482b49158fc11bcba5b8f115213c3bd32`. Owner UI/effect edits retained; snapshot is not claimed to equal an older Git HEAD.

- Movement/side transitions10s; set/round recovery15–20s. Shared timing removes added transition/round allowances and caps old prescription values. Generated recovery uses the same bounds. Skip and old interrupted-rest restoration no longer retain long waits. Shared duration estimation uses the new timing.
- Original video quality is the default regardless of estimated connection speed. Existing explicit app low-data preference still selects compressed alternatives. First two selected-plan/intro clips preload; current player continues preparing the next clip. Browser preload behavior and original source detail limit the result; instant/no-buffering playback is not guaranteed.
- PASS: focused Node assertions documented in TESTING_GUIDE; production compilation on both deployment targets. Docker web/scheduler reported healthy; Modal CLI confirmed deployment.
- NOT RUN: full Vitest/locales/browser/public smoke, following the preceding owner skip-tests instruction. Physical-device preload/cache behavior NOT TESTED.
- User data was not reset. Existing runtime configuration, one writer per target and independent AI Chat services retained. Temporary Modal env removed after deployment.

Receipts/logs in workspace `../evidence/rest-video-release/` and `../evidence/rest-video-{stage,server,modal}.txt`.
