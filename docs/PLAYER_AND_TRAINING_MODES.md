# Player and CMS training modes

2026-11-28. Local implementation; no deployment or production migration.

The shared GuidedPlayer now places the exercise name/state/countdown above the demonstration video. The video uses `object-fit: contain`; the original pink Next button and its elapsed-time fill remain below it. Ready also renders a disabled Next button with preparation progress. The top track has one segment per prescription, filled by logged sets; the current exercise and its ordinal remain visible during circuits.

CMS → Home / Gym stores independent booleans in the singleton TrainingSetting. Both default ON; disabling both is rejected by the UI and server. Migration: `20261128070000_training_modes`. Existing records/history remain stored. Bootstrap resolves an old location to an enabled location without rewriting the user's original preference. Reload/reopen applies CMS changes; there is no live push to already-open screens. Active sessions can finish.

Onboarding, Workouts, personal plans, exercise guidance and training builder only offer enabled places. Home-only hides the beginner Gym program. Library APIs filter unavailable exercises. New sessions (including saved-plan starts) reject exercises outside the enabled collections; explicit disabled-place requests are rejected. Plan reads and new AI jobs resolve to the enabled place. Existing configured LLM providers were not invoked in verification.

PASS: 158 tests / 42 files; follow-up 15 tests / 4 files, TypeScript, locale contracts, fresh disposable DB migration + seed. Browser: local Chrome, 320/390/1280 × en/my-MM × light/dark (12 screenshots), contained video and caption/media/Next order, no horizontal overflow; live pink fill advances after resume. CMS login, Home-only save, disabled Gym preview 403, both-off save disabled, Gym-only save and old Home profile fallback, restore both PASS. A CMS follow-up save initially failed because the response included `id`; save now returns only the two booleans, verified with the real CMS and regression assertion.

Screenshots: `output/playwright/player-modes/`. Automation: `scripts/qa/player-modes-{layout,cms,next}.js`, for the existing Playwright CLI session on a disposable localhost app only. Physical phones, native iOS/Android rendering, fluent Burmese translation review and production behavior NOT TESTED.

Mobile follow-up (owner): countdown is now 32px at the top left, name below, state on the right; pink Next unchanged. PASS real Chrome at 320/390/430 ? 844 and 320?640 (Next bottom 628px, no overflow, 385px video). Screenshots `output/playwright/player-modes/mobile-small-count-*.png`; script `scripts/qa/player-modes-small-count.js`. This final CSS-only adjustment was browser-verified after the successful optimized build.


## Tap to begin, quiet preparation and ratio simulation (2026-11-28)

The shared GuidedPlayer waits for an explicit localized Tap to begin before playback, voice cues, elapsed time and countdowns. A restored session resumes its saved phase after that tap. Preparation remains at low background volume across clips and gaps; the same hold covers recovery before the next exercise and media buffering. Entering work releases the preparation hold, while the ordinary voice hold lasts through Go. Turning voice off releases the preparation hold; stop clears both holds.

PASS: TypeScript, locale contracts, 6 tests/3 files (music holds + existing voice tests). Local Chrome: timer/video remain stopped before tap; 39 ready-phase volume samples stay quiet until work. Recovery test: 16 samples at 0.18 across the spoken cue/gap, then 0.55 after entering the next exercise. Audio used local WAV fixtures with browser-only TTS route interception; no provider inference or voice-quality claims.

Ratio simulation uses padded derivatives of the existing owner-supplied Side steps clip, 800x640 (5:4) and 640x800 (4:5), fulfilled only inside the QA browser. Source/catalogue media unchanged. All 6 cases at phone widths 320/390/430 passed: actual video metadata ratio, contain fit, no overflow, caption above video, Next below video and within 844px height. The 4:5 simulation gives a visibly larger demonstrator on phones. Screenshots `output/playwright/player-intro/`; automation `scripts/qa/player-intro-ratios.js` and `player-rest-audio.js`. Tests do not establish real-recording composition, physical-device audio quality or production behavior.

## Deployment2026-11-28

Owner-requested release `20261128T112209Z` deployed at https://fitness.aibinhdan.vn. Migration20261128070000_training_modes applied; Home/Gym both enabled. CMS authenticated read and signed-in app bootstrap match. User/session/plan/exercise/catalogue counts preserved; backup `/data/backups/pre-mobile-20261128T112209Z.db` integrity PASS. Full server verification passed43 test files and locale contracts. Production real voice quality and physical-device audio remain NOT TESTED.
