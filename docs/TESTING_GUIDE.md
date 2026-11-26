# Release verification — 2026-11-12

## CMS/UI deployed to Myanmar — 2026-11-26

Release `20261126T073101Z`: PASS remote Docker build/TypeScript, 134 tests/36 files, locale contracts, web/scheduler health, migrations/integrity/foreign keys, retained user/session/plan counts, public app/CMS200. PASS real CMS login/catalogue and 2,126,159-byte upload + byte-range playback with probe-file cleanup. PASS production browser CMS390/1440 × light/dark, editor open/cancel, logout, no page errors or content mutations. See `docs/RELEASE_CMS_NOV26.md`.

Deployment checks: root `python scripts/cms-release-worker.py build`, `status`, `activate`; `python scripts/verify-cms-deployment.py`; Node `scripts/verify-cms-browser.cjs <existing-playwright-core-path> <chrome.exe>`. Workers record results remotely across SSH interruptions. Media hash fixtures now reside under `tests/fixtures/` to survive source packaging; catalogue test setup creates its scratch directory in clean Docker images. Production runtime env was not synchronized or printed. Full-size150MB uploads, physical devices and paid AI inference remain NOT TESTED.

## Shared video CMS and beginner UX — local, 2026-11-26

PASS: 134 tests / 36 files, including eight catalogue regressions; Myanmar/English locale contracts; optimized Next build with TypeScript. Browser PASS: 19 layout cases and 11 flows with no page errors, loaded Noto Sans Myanmar/Open Sans, actual uploaded-video metadata/Range playback, shared publication and archive reflected by the app, and reduced motion. See `docs/CMS_SHARED_LIBRARY.md`, `output/playwright/cms-review/{index.html,results.json}`.

Use two separate disposable databases (`output/ui-unit.db`, `output/ui-review.db`). Both have the 18 migrations and existing seed; production was not migrated or deployed. Final suite: `npm exec -- vitest run --testTimeout 30000 --hookTimeout 30000`, `npm run check:locales`; build: `npm run build`, with test auth URL `http://localhost:3000`, `PERSISTENCE_MODE=test`, opt-in `LOCAL_REVIEW_DIST=.next-ui-final`, provider variables empty and `VOICE_WARMUP=0`. Follow the local database environment commands in the UI/UX v2 section below.

Browser: `node scripts/qa/cms-review.js <playwright-core-directory> <chrome.exe>` against `http://127.0.0.1:3218`. Use separate local CMS credentials (`local-review` / `Local-Cms-Review-2026`) and the existing synthetic product account, with `MEDIA_STORAGE_DIR` pointing to `output/cms-review-media`. These are disposable QA credentials only; real `.env` values are never included in receipts. Review matrix covers Workouts in MY/EN light/dark at 320/390/1440, CMS in VI light/dark at those widths, plus one mobile editor. Physical devices, fluent Burmese review, production proxy and paid LLM inference remain NOT TESTED.

## Historical catalog upgrade — Myanmar release 20261115T020601Z

PASS: production build/TypeScript; `docker run --rm --network none --entrypoint python3 mingalar-fitness:20261115T020601Z scripts/verify-seed-upgrade.py` exercises both stale plank unique keys, repeat seed, stable IDs and unrelated-record retention on a disposable database. From workspace `python scripts/verify-catalog-release.py` verifies the actual current release, read-only SQLite integrity/foreign keys, both plank identities,12 new clips,10 mirror files and four public HEAD responses. All PASS. Full suites/browser playback NOT RERUN for this deploy; see `docs/CATALOG_UPGRADE_FIX.md`.

## Countdown language — Myanmar release 20261113T150758Z

PASS: production Next build/TypeScript;5 tests/3 files using `docker run --rm --network none --entrypoint sh mingalar-fitness:20261113T150758Z -c 'npm exec -- vitest run tests/voice-preparation.test.ts tests/tts-numbers.test.ts tests/voice-language.test.ts'` on Myanmar. Regressions reject Vietnamese/default-only device voices, preserve locale selection, verify explicit word payloads, invalidate old countdown disk files, and reuse cached audio without another provider request.

From the workspace, `python scripts/verify-server-countdown.py` generated/reused ten fixed1–5 EN/MY clips with the actual server TTS configuration and confirmed byte-identical cached replay (all PASS). It uses no user records or LLM inference. Web/scheduler healthy; public homepage200. Physical-device playback/listening, fluent Burmese review and full suite NOT TESTED in this release. See `docs/COUNTDOWN_VOICE_FIX.md`.

## Gym mechanics — local only, 2026-11-13

PASS:84 tests/23 files, locales/build/TypeScript. Existing remote helper with `FITNESS_BUILD_STATE=gym-review-build-sandbox.json`, profile `lointc`, builder `2025.06`, `PYTHONUTF8=1`; standard migrate/seed/test/locales/build commands. Source upload was scoped to code/config/tests/Prisma and the leg-press fixture video/poster; this is not full media-catalog QA.

Existing Playwright CLI: `-s=gymreview open '<disposable-preview-url>' --browser=msedge`, then `-s=gymreview --raw run-code --filename myanmar-fitness-coach/scripts/qa/gym-mechanics-review.js`. PASS: work countdown/pause/hold-at-zero, manual confirmation, rest countdown, load carryover and actual RIR/reps/load persistence with75% completion. No deployment performed. See `docs/GYM_MECHANICS_REVIEW.md`, `evidence/gym-review/`.

## Intake save / live language switching — 2026-11-13

PASS: 82 tests/22 files, locale contracts and production build/TypeScript in the isolated released-source snapshot (unrelated working player/audio changes excluded). Workspace helper accepts `FITNESS_SOURCE_DIR`; this run used `evidence/intake-save-source`, `FITNESS_BUILD_STATE=intake-save-build-sandbox.json`, `MODAL_PROFILE=lointc`, `MODAL_IMAGE_BUILDER_VERSION=2025.06`, `PYTHONUTF8=1`. Standard remote commands: `npm ci --no-audit --no-fund && npx prisma generate && npm run db:migrate && npm run db:seed && npm test && npm run check:locales && npm run build`, then helper `serve`.

Browser: existing Playwright CLI `-s=intakesave open '<disposable-preview-url>' --browser=msedge`, then `-s=intakesave --raw run-code --filename myanmar-fitness-coach/scripts/qa/intake-save-review.js`. PASS: real Home/Gym saves and reload; removed captions/step; failed-save language switches and 12 responsive/theme/language cases with no duplicate toast, overflow or page errors. The forced503 is an explicit UI test, not a backend outage. See `docs/INTAKE_SAVE_FIX.md`, `evidence/intake-save/`. No production test account or paid provider call.

## Single-question intake / video collections — 2026-11-13

PASS: 80 tests/21 files, locale contracts and production build/TypeScript in an isolated Modal sandbox. Scope `MODAL_PROFILE=lointc`, `MODAL_IMAGE_BUILDER_VERSION=2025.06`, `PYTHONUTF8=1` and `FITNESS_BUILD_STATE=intake-build-sandbox.json`. Workspace `scripts/product-remote.py`: `start`, then `exec 'npm ci --no-audit --no-fund && npx prisma generate && npm run db:migrate && npm run db:seed && npm test && npm run check:locales && npm run build'`, then `serve`. Do not stop another sandbox state.

Existing Playwright CLI: `node '<installed-playwright-cli.js>' -s=pickerqa open '<disposable-preview-url>' --browser=msedge`. Run `-s=pickerqa --raw run-code --filename` with these product scripts in order: `scripts/qa/intake-review.js`, `scripts/qa/player-preview-review.js`, `scripts/qa/intake-layout-review.js`, `scripts/qa/intake-touch-review.js`. They reject production origins; the first creates a disposable account and the others reuse it. PASS: single-question intake and exact saved measurements; Home19/Gym32; red Start; bilateral video during rest and actual seconds; 36 picker layout cases; native CDP touch pan and bounds. Handover: `evidence/intake-release/`, `docs/TRAINING_INTAKE_RELEASE.md`. Physical phones, fluent Myanmar review and clinical effectiveness NOT TESTED.

## Independent Docker deployment — 2026-11-13

From the product directory, with the SSH key unlocked in Windows OpenSSH agent:

```powershell
python scripts/docker-release.py stage
python scripts/docker-release.py build --debian-mirror http://mirrors.huaweicloud.com
python scripts/docker-release.py configure
ssh myanmar-prod "python3 /home/github-runner/fitness-deployment/releases/20261113T041835Z/infrastructure/docker/smoke.py mingalar-fitness:20261113T041835Z"
python scripts/docker-release.py up
python scripts/docker-release.py status
```

The smoke command above is the exact verified release, not a floating latest alias. Replace both identifiers with the newly staged release for subsequent deployments. **PASS:** build/TypeScript, 76 tests/20 files, locales; disposable DB signup/profile/plan, owner isolation, protected routes, duplicate writer rejection, restart/session persistence, integrity and pre-start backup. The original smoke count assertion used a historical 62; corrected harness compares source seed IDs and passes with 73 exercises. Temporary containers/data cleaned up; no production synthetic accounts.

Public verification: root HTTPS 200, auth options Google configured, anonymous bootstrap and notification POST 401. Production read-only DB integrity ok, 0 users / 73 exercises at check; env files 600; scheduler has no volume and its authenticated tick returns 200. AI Chat before/after receipts match commit/status, start times, restart counts and healthy states.

Browser (workspace root, installed Playwright CLI with Edge):

```powershell
node '<installed-playwright-cli.js>' -s=fitnessdeploy open https://fitness.aibinhdan.vn --browser=msedge
node '<installed-playwright-cli.js>' -s=fitnessdeploy --raw run-code --filename myanmar-fitness-coach/scripts/qa/docker-deployment-review.js
node '<installed-playwright-cli.js>' -s=fitnessdeploy --raw run-code --filename myanmar-fitness-coach/scripts/qa/docker-google-entry-review.js
```

**PASS:** public login MY/EN at 320/390/1440, zero overflow/page errors/failed own-origin responses; screenshots reviewed for Myanmar shaping/wrapping and desktop layout. **FAIL:** Google entry reaches provider `redirect_uri_mismatch`; owner must register `https://fitness.aibinhdan.vn/api/auth/callback/google`. No account login/consent performed. **NOT TESTED:** completed Google login, paid LLM/TTS responses, physical devices, off-host recovery. Full evidence root `evidence/docker-deployment/`; sanitized summary inside product at the same relative path. See `docs/DOCKER_DEPLOYMENT.md` for isolation, persistence and rollback limits.

## Video creator kit / credit placement — 2026-11-13

PASS: 76 tests, locale contract and remote production build after removing inline player credits. Preview-only synthetic account checks: credits absent from the guided player at 320/390/1440px, no overflow/page errors, full author attribution still reachable via Profile → Credits & licences. No synthetic production accounts were created following the requested user-data wipe.

`python scripts/video-reference-kit.py` exports 62 IDs (35 home-capable / 27 gym equipment), 90 byte-identical images for 44 exercises, and an explicit 18-image gap list. PASS: ZIP CRC, unique IDs and all image SHA-256 values. `scripts/qa/video-kit-review.js` on a localhost-only static server decoded all 90 images, checked filters 35/27/18/62 and ID search, and verified 320/390/1440px overflow=0. The CLI blocks `file://`, so runtime verification used localhost; direct file opening in other browsers is NOT TESTED. No external assets are required to render the packaged gallery. Source/reference links are explicit and optional.

Heavy checks ran in an isolated CPU Modal sandbox using profile `lointc`, workspace `avibigateway`, active environment `main`, disposable SQLite, no customer Volume or provider keys. Workspace orchestration is `../scripts/product-remote.py`: `start`, `sync`, `exec '<command>'`, then `serve` only after build completion. Do not rebuild while reviewing a running preview: restart `serve` after the build. Targeted source sync was used during iteration; final public audio was fully synchronized and decoded with ffprobe (205.139625s / 6,566,713 bytes).

In this workspace's PowerShell, set `$env:MODAL_PROFILE='lointc'` and `$env:MODAL_IMAGE_BUILDER_VERSION='2025.06'` before Modal commands. The installed client does not support the workspace's newer default image-builder version; the read-only Volume check passed after selecting the supported builder explicitly.

Verified Linux commands:

```sh
npm ci --no-audit --no-fund
npx prisma migrate deploy
npx prisma generate
npm run db:seed
npm test
npm run check:locales
npm run build
ffprobe -v error -show_entries format=duration,size -of json public/audio/carefree.mp3
```

PASS: 76 tests / 20 files. New checks cover adaptation, repeated plan reads, idempotent weekly close, owner isolation/injected identity, actual rep completion, warm-up exclusion, missing RIR, two-session load confirmation and protection/equipment filters. The expected invalid-OAuth-state test logs a rejected state; this is not a failed authentication test.

After a post-deploy cold-navigation timeout, startup seeding was batched into one transaction and gated by a persisted source hash. Fresh and repeated disposable seeds both retained 62 exercises / 36 demos (211ms / 207ms); the full 76 tests, locale contracts and production build passed again. Actual customer-Volume seed took 2594ms. Separate read-only verification confirms the persisted seed stamp matches source, both new schema columns exist, and the pre-release backup has integrity `ok`. These are seed timings, not promises about complete cold HTTP startup. Browser follow-up navigates a clean canonical URL to discard stale provider retry queries.

Browser uses the existing Playwright CLI with Microsoft Edge (no new test runner). From the workspace root:

```powershell
node '<installed-playwright-cli.js>' -s=solaris open '<disposable-preview-url>' --browser=msedge
node '<installed-playwright-cli.js>' -s=solaris --raw run-code --filename scripts/solaris-browser-onboarding-v2.js
node '<installed-playwright-cli.js>' -s=solaris --raw run-code --filename scripts/adaptive-browser-check.js
node '<installed-playwright-cli.js>' -s=solaris --raw run-code --filename scripts/solaris-browser-review.js
node '<installed-playwright-cli.js>' -s=solaris --raw run-code --filename scripts/adaptive-player-review.js
```

Copies of these browser scripts are shipped in this repository's `scripts/qa/`. They use synthetic accounts/current authenticated preview, never real customer records. Onboarding must run before adaptive checks. They reject non-preview origins. Evidence JSON and selected screenshots are in `evidence/adaptive-release/`; the full working evidence remains at workspace `../evidence/`.

PASS: complete 21-step signup/intake, review edit and reload; adjust today's minutes/lightness; explicit weekly close; 10-second countdown; countdown/rest pause behind quit sheet; actual local licensed music playback; two logged timed sets; controlled-form feedback; calendar displays actual 100%; repeated read remains at same step. Home checks wait for actual adaptive content, not skeletons. 28 tab/layout/font cases cover English/Myanmar, light/dark, 390px plus 320/1440px home; no overflow/page errors. Player has a separate video/viewport regression after fixing aspect-ratio-driven overflow.

Live deployment smoke uses workspace `scripts/product-http-smoke.py <url>`: synthetic signup, Unicode, plan/set persistence, owner isolation, idempotency, unauthorized access and no paid LLM request. `scripts/product-volume-check.py` checks committed SQLite integrity and the synthetic records from a separate read-only container. It never creates another writer. See release notes for actual live outcomes.

NOT TESTED: physical iOS/Android devices, native fullscreen support on each OS, fluent Myanmar translation/voice approval, paid LLM/TTS responses, clinical effectiveness. Device speech availability depends on installed voices. A browser clip decode is not a trainer technique approval.


## Functional workout release (2026-11-13)

Use the existing product-remote.py helper with FITNESS_BUILD_STATE=functional-build-sandbox.json and FITNESS_SOURCE_DIR pointing to the frozen release. Keep test and browser databases separate. Verified remote command:

```sh
export DATABASE_URL=file:/tmp/functional-clock-verification.db && npm run db:migrate && npm run db:seed && npm test && npm run check:locales && npm run build
```

PASS91 tests/26 files, locales, TypeScript and production build. Generate mobile variants on remote CPU only with `python scripts/prepare-mobile-video.py`; FFmpeg is needed for regeneration, not runtime. `python scripts/audit-workout-media.py` checks registered source assets/provenance/codecs.

Using the installed Playwright CLI and a disposable *.w.modal.host preview, run --raw run-code --filename for scripts/qa/{functional-onboarding,functional-gym-intake,functional-player,functional-entries,gym-mechanics-review,functional-slow-media}.js. These scripts guard against production test accounts. Slow-media uses actual CDP throttling and always restores network conditions. See evidence/functional-review/*.json and FUNCTIONAL_RELEASE.md for results/limits. Existing analytics tests aggregate the test DB, so do not run them against the browser-preview DB.

After stop-before-deploy on existing Modal profile lointc / main, run scripts/verify-functional-volume.py with FITNESS_SOURCE_DIR set to the exact deployed snapshot. It mounts the Volume read-only and checks source-matching seed, backup integrity and user/session/set/profile/measurement ID preservation without printing personal IDs.

## Short recovery and original video follow-up (2026-11-13)

PASS: targeted lightweight Node assertions, invoked from the product directory with `node --require tsx/cjs -` and JavaScript supplied on stdin. Checked `blockRest` for base10/15/20/40/90/180/600 and set indices0/1/5: transitions and paired sides10s, set/round recovery15–20s. `secondsFor` returns130s for two20s movements repeated twice (10s preparation +80s work +10/20/10s rest), and60s for one paired20s Bird Dog round. With a mocked2G/Save-Data/downlink0.1 navigator, `prefersLightVideo()` stays false unless explicit `mingalar-lowdata=on`; original URLs remain selected by default.

Existing rest expectations in intake/functional tests were updated to the requested policy. Full Vitest, locales and browser QA were not rerun under the owner's preceding skip-tests instruction. Production compilation and Docker's existing startup health wait remain deployment requirements. Preload coverage is source-inspected (first two selected-plan/intro clips plus the player's next clip); browser completion/cache-hit behavior on physical devices is NOT TESTED for this follow-up. Original quality is bounded by supplied footage, and preload is a browser hint rather than a promise of instant playback on every connection.

## Configured voices follow-up (2026-11-13)

Verified remotely against runtime image `mingalar-fitness:20261113T105909Z`:

```sh
docker run --rm --network none --entrypoint sh mingalar-fitness:20261113T105909Z -c 'npm exec -- vitest run tests/voice-preparation.test.ts tests/tts-numbers.test.ts'
```

PASS2 tests/2 files, mocked provider and no external network. Both production compilations also passed. From workspace root, verified `python scripts/audit-live-model-config.py` (read-only actual Next process environment, keys never printed), then owner-authorized `python scripts/verify-live-voices.py --generate-fixed-cues` (two public fixed cues per target, cached replay and LLM metadata only). Actual MY/EN audio/cache PASS on both; LLM metadata200/model listed, inference NOT TESTED. The latter command can synthesize missing fixed cues through the configured provider; it requires the explicit flag and does not create user records. Latest browser preparation/UI/native audio playback and fluent spoken quality NOT TESTED. Evidence: product `evidence/voice-model-release/`, release note VOICE_MODEL_RELEASE.md.


## CMS proxy Origin regression (2026-11-13)

Verified remote command: `docker run --rm --network none --entrypoint sh mingalar-fitness:20261113T121137Z -c 'npm exec -- vitest run tests/admin-origin.test.ts tests/origins.test.ts'`. PASS4 tests/2 files; required production build/TypeScript also passed. From workspace root, `python scripts/inspect-admin-login.py` compares local/runtime admin fields privately and logs in to the public CMS, checks the signed-in cookie, then logs out. Before fix:403 FORBIDDEN; after:200 and signedIn true. No credential/cookie values printed; no user records created. Browser UI/physical devices NOT TESTED. See ADMIN_LOGIN_FIX.md and evidence/admin-login-fix/.


## Myanmar user reset verification (2026-11-13)

Immediately after the authorized reset/restart, verified from workspace root: `python scripts/verify-server-user-reset.py 20261113T144320Z`. PASS: separate read-only database and backup integrity, zero users/auth sessions/accounts/profiles/workouts/sets/measurements/AI messages/admin grants, retained73 exercises/translations and public home200. This zero-row check is specific to a fresh reset; later real registrations should not be deleted to satisfy it. The prior writable maintenance container ran only after both Fitness services stopped, with a verified backup before transactional deletion. Evidence in product evidence/server-reset-20261113T144320Z/. No synthetic production users or unrelated services touched.

## Full regression (2026-11-14)
Preview with the fake streaming LLM (no paid calls) and a throwaway CMS login, on the sandbox:
`node scripts/qa/fake-llm.js 8787 12` in the background, then start with `BETTER_AUTH_URL=<preview> LLM_BASE_URL=http://127.0.0.1:8787 LLM_API_KEY=fake-test LLM_MODEL=fake-plan ADMIN_USERNAME=qa-cms ADMIN_PASSWORD=qa-cms-pass-2026 npm run start`.
Stop old servers in a separate `exec` from the start command; a kill loop that matches `next start` also matches its own shell.
Scripts (disposable `*.w.modal.host` previews only; screenshots in `D:/workout_fitness/output/playwright/regression/`):
- `scripts/qa/regression-1-onboarding.js` (Playwright CLI `run-code`): sign-up, welcome, 18-step intake, AI plan overlay (progress never goes back, card centred), AI plan with varied moves, Day 1 open and Day 2 locked.
- `scripts/qa/regression-2-player.js` (plain node, about 8 min: `node scripts/qa/regression-2-player.js <url> <playwright-core dir> <chrome.exe> <outDir>`): plays the whole Day 1, covering a one-sided move (left, 5 s "Switch sides" mirrored, right mirrored), summary and feedback, Day 1 done, and Day 2 start refused with `PLAN_DAY_LOCKED`.
- `scripts/qa/regression-3-screens.js`: Home water +250, Exercises library with the new clips and posters, quick 15/20/30, detail video and sticky Start, free set, Me and inbox, then a layout matrix: 3 tabs at 320/390/1440 px, light and dark, Myanmar and English. Checks no overflow and that the Myanmar font loaded.
- `scripts/qa/regression-4-gym-cms.js`: gym single-arm move mirrored halfway through the rep set, then the CMS: wrong password, login, grant/revoke, delete gated by typed email, and sign-in refused after delete.
Unit/integration: `tests/sides.test.ts` (one-sided clips, switch timing, intensity work time, LLM catalogue and thin check, odd-set refusal, 5 s switch log) and `tests/admin-users.test.ts`.

## UI/UX v2 — local review, 2026-11-26

PASS: 126 tests/35 files, locales, optimized Next build including TypeScript, git diff --check; 48 browser layout cases and 8 functional flows. See `docs/UI_UX_V2_REVIEW.md` for evidence and font/native-device limitations. Production unchanged.

Use separate disposable databases for browser and unit QA to prevent profile mutations across suites. Final unit commands (PowerShell; fresh migrated/seeded `output/ui-unit.db`):

```powershell
$env:DATABASE_URL='file:../output/ui-unit.db'
$env:PERSISTENCE_MODE='test'
$env:BETTER_AUTH_URL='http://localhost:3000'
$env:BETTER_AUTH_SECRET='local-unit-test-secret-only-20261126'
npm exec -- vitest run --testTimeout 30000 --hookTimeout 30000
npm run check:locales
$env:LOCAL_REVIEW_DIST='.next-ui-build'
$env:VOICE_WARMUP='0'
$env:LLM_BASE_URL=''; $env:LLM_API_KEY=''; $env:LLM_MODEL=''
$env:GOOGLE_CLIENT_ID=''; $env:GOOGLE_CLIENT_SECRET=''
npm run build
```

Browser QA: `node scripts/qa/ui-v2-review.js <playwright-core-directory> <chrome.exe>` on local3218 with a separate `output/ui-review.db`, as documented in the handover. The test-only auth URL must be localhost3000 for existing Google callback expectations. Custom review dist paths are opt-in and ignored; restore generated TypeScript include paths after isolated builds.
