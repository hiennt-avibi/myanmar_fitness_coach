# UI sync with the reference demo (mingalar-fit-8766-dev)

Reference: private repo `hiennt-avibi/mingalar-fit-8766-dev`, branch `main` (static HTML demo, no backend; `docs/screens.txt` lists screen codes).
Scope: presentation, layout, visible copy and screen flow only. No backend, auth, billing or data rules were changed. Demo mock data is not used.
Base: branch `ui-v2-mytel-review-fixes` (the app already followed an earlier demo iteration, so most screens already matched).

## Screen map (demo code -> app) and status

Legend: OK = matches in structure/copy; SYNCED = changed in this pass; DIFF = intentional difference; OPEN = not matched yet.

| Demo screen (code) | App location | Status |
|---|---|---|
| Sign in (`signin`) | `features/authentication/auth-view.tsx` | Not compared in the browser (OPEN, needs review) |
| Today (`home`) | `features/home/home-view.tsx` | OK (text and layout compared, same blocks and order) |
| Plans & credits (`billing`) | `src/app/billing`, `features/billing/*` | Not compared (OPEN) |
| Onboarding welcome (`obW`) | `features/onboarding/welcome.tsx` | OK |
| Onboarding 1-11 (`ob4`,`ob1`,`ob2`,`ob3`,`ob5`,`ob6`,`ob8`,`ob10`,`ob19`,`ob12`,`ob18`) | `features/onboarding/quick-onboarding.tsx` | SYNCED: body split into Year / Height / Weight screens (11 steps), titles for sex, weight and days-per-week follow the demo. OPEN: "Both" place + gym equipment chips (`ob8g`), health chips with doctor-clearance toggle (`ob12r`) and the "n of N days picked" note |
| Workouts (`wkQ`) | `features/discover/discover-view.tsx` | SYNCED: search icon in the header, portrait group cards. DIFF: groups, 10/15/20 minute cards and titles come from the real CMS catalog (demo has 5 fixed groups and 10/20/30) |
| View all (`wkQsec`), Quick workout intro / Duration-Intensity (`wkIntro*`) | `features/workouts/section-workouts.tsx`, `features/plan/workout-intro.tsx` | Not compared (OPEN) |
| Exercise library (`workoutsLib`), Filters sheet, See all | `features/exercises/exercise-library.tsx` (new) | SYNCED: Home/Gym, muscle chips, count + level chip with Filters sheet, thumbnail rows `Level · Muscle · Equipment`, "above your level", See all, empty state with Clear filters |
| Search (`searchEx`, `libEmpty`) | same component (search mode) | SYNCED: pill search + Close, Focus areas and Equipment chips, results, No exercises match |
| Exercise detail (`exd`) | Removed (product decision): every exercise row (library, search, coach plan) opens `features/plan/exercise-video-sheet.tsx`; no `openExercise` route/state | DIFF |
| Player / Ready to go (`player`,`active`,`rest`,`endq`,`done`,`doneP`,`music`) | `features/plan/guided-player.tsx`, `workout-music.tsx`, `training/follow-player.tsx` | Not compared (OPEN) |
| Your plan (`plan`,`plan2`,`planGym`,`planMusic`) | `features/plan/plan-screen.tsx` | OK on layout (screenshots). DIFF: plan name, phase label and the explanatory note use real adaptive-plan text |
| My programmes (`routines`,`routines2`), Build a workout (`routineNew`) | `features/plan/programs-screen.tsx` | Not compared (OPEN) |
| AI Coach + settings/insights sheets (`coach`,`coachSet`,`coachNote`) | `features/ai-coach/*` | Not compared (OPEN) |
| Water & meals (`water`,`water2`,`water3`) | `features/water/water-view.tsx` | Not compared (OPEN) |
| Progress (`progressP`), Session detail (`session`), Streak & badges (`streak`) | `features/progress/*`, `features/me/streak-view.tsx` | Progress text OK; session detail and streak not compared (OPEN) |
| Me (`me`,`me2`) | `features/me/me-view.tsx` | SYNCED: Language and Theme rows with picker sheets on Me. DIFF: kept a Settings row (privacy switches, units/equipment, Google link) and "Member since"; demo-only "Reset demo data" / "Simulate Premium" are not shipped |
| Profile & body (`profile`,`profileRisk`) | `features/me/profile-body.tsx` | Text compared: health labels are shorter in the app (OPEN, copy) |
| Training schedule | `features/plan/plan-screen.tsx` (`openPlanSchedule`) | OK |
| Notifications (`notif`,`notif2`) | `features/gamification/inbox-view.tsx` | DIFF: quiet hours 21:00-08:00 and the Web Push note come from real settings |
| Settings (`settings`) | `features/me/settings-screen.tsx` | DIFF: still reachable from Me (real features live there) |

## Intentional differences

- Fonts and orange CTA tone: the app keeps Be Vietnam Pro and the brighter orange chosen in the 2026-12-03 owner review (see comments in `mf-v3.css`); the demo uses Inter and a darker rust CTA in light theme.
- Workouts groups and counts are real CMS data, not the demo's fixed five groups.
- Settings row remains on Me because it holds real features (usage statistics opt-out, Google link, units, equipment).
- Demo test controls (reset data, simulate Premium) are not shipped. Premium/credits UI stays as already implemented in the app.
- Birth year picker keeps the app's 18+ range (demo allows 1940-2012).
- Default theme is now System (as in the demo); the earlier default was Dark.

## Needs a product decision

- "Both" as a training place (demo `ob8`) needs a backend/profile model change (`trainingLocation` is home|gym only).
- Whether to replace the app's CMS-driven Workouts groups with the demo's five groups.
- Whether the owner-approved brighter orange / Be Vietnam Pro should give way to the demo tokens.

## Verification run in this pass

See the final report of the task. Heavy tests and the production build were not run locally (project rule: remote environment).

## Update 2 (decisions applied)

Product decisions: keep the app for four points: no "Both" place, keep CMS Workouts groups, keep Be Vietnam Pro + approved orange, keep the Settings row on Me.

Additional changes:
- Onboarding: gym equipment chips (UI only, optional, passed to the existing equipment intake field); risky health answers now show the doctor note and the existing clearance switch, and Next stays disabled until it is on (healthClearance was already accepted by the intake API).
- Water & meals: amounts shown in ml (e.g. 1,450 of 2,050 ml) like the demo and Today.
- My programmes: "Build a workout" button opens the existing free workout builder (demo's separate Build screen is not rebuilt).
- Profile & body: health check labels now match the demo and onboarding.

Status of previously OPEN screens (compared by text; layout screenshots were unreliable because the Browser pane crops mobile viewports):
| Screen | Result |
|---|---|
| Plans & credits | OK (same text; prices, free-credit card and preview note are real config) |
| Notifications, Training schedule | OK (DIFF: real quiet hours and Web Push note) |
| My programmes | OK + Build a workout entry |
| Water & meals | Synced units. DIFF: meal block copy ("Describe what you ate", photo card), Edit goal and glass graphic are real features |
| AI Coach + sheets | Same structure (header, insights, settings sheets). DIFF: coach shows "not connected yet" because no LLM is configured (product rule: no fake chat) |
| Streak & badges | DIFF: app shows the real gamification (achievements list, streak protection) |
| Session detail | Already built to the same design (journey-view); no finished session in the test DB to compare |
| Quick workout intro | OK; Duration/Intensity row is hidden for curated CMS workouts (locked options) |
| Exercise detail | Removed in the app too: exercise rows open the video box |
| Player / Ready to go / Rest / Done | OPEN: the app player is a different, working layout (video + controls, 8 s countdown, "Prev/Next"); the demo is a full-bleed mock with a large 10 s countdown and a Start button. Not changed to avoid regressions in the timing and voice logic. Needs a dedicated pass |
| Sign in | OPEN: not compared |
| Onboarding "n of N days picked" note | Already present in the app as "Choose N days. x/N" |
