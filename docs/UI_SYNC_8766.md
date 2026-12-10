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

## Update 3 (light theme, group B: measured side by side, 390x844)

Method: both apps opened in the Browser pane at 390x844 with the light colour scheme and Theme = Light; sizes, colours, radii and type were read with `getBoundingClientRect` / `getComputedStyle` (not from screenshots alone). Demo status bar (44 px) and bottom nav offsets are ignored. All new CSS lives in `src/app/ui-sync-light-b.css` (imported last in `layout.tsx`, light-theme scoped except Onboarding, which is one dark design in both themes). Small DOM/copy edits: `me-view.tsx`, `auth-view.tsx`, `water-view.tsx`, `locales/water-meals.ts`.

Legend: Matches / Fixed / Intentional / Open (with reason).

| Screen (demo code) | Result | Details |
|---|---|---|
| Sign in (`signin`) | Fixed + Intentional | Fixed: white pill phone field with #d9dce2 border, required asterisk, 44 px CTA at 15/500, 16 px side padding, 14 px tagline, ghost close button, language chip shows native name. Intentional: My Fitness logo and name (demo says MingalarFit), orange CTA tone. Open: demo hero shows the Burmese name chip first |
| Plans & credits (`billing`) | Fixed + Intentional | Fixed: photo fades into the page and the title is dark and centred below it (was white over the photo), 16 px gutters, glass plan cards with the radio on the right and price beside it, "Best value" ribbon on the card edge in #007a55, one-line description, outline top-up pills with price below, flat sticky CTA bar. Intentional: real "Free" balance card, real prices, preview note under the CTA. Open: card text wraps to 3 lines in Be Vietnam Pro where the demo (Inter) wraps to 2 |
| Me (`me`) | Fixed | Upgrade card is dark (#15110a + gold radial, gold hairline, gold gradient title, gold crown in a 44 px circle, gold caret); Sign out is solid crimson #c70036 (was pink), 44 px, 15/500, with icon; avatar 72 px #05070c 32/500; Free label #007a55 with sparkle; name 20/500; line under the name is only "N workouts" (the Free chip sits above the name as in the demo); credits block has the 1 px divider, 24 px rust bolt, "20 free credits every day" note; 24 px section gaps, 56 px rows with 24 px icons. Intentional: Settings row, real Upgrade subtitle ("Charts, history, records and photos"), "Member since" removed from Me |
| Me, Premium (`me2`) | Not measured | App Premium state needs a paid package; not reproducible locally without changing billing. The gold label colour (#b28730) was set from the demo value. Open |
| Profile & body (`profile`, `profileRisk`) | Fixed + Open | Fixed: goal 24/600, level chip (6 px radius, rust 18 % tint, ink text), muted 13 px labels, 36 px health chips at 13/500 with #d9dce2 border, 8 px textarea radius. Open: demo has pencil edit buttons beside weight/target/height, app edits through its own flow; first health chip wraps in Be Vietnam Pro |
| Training schedule | Fixed | Seven 36 px day chips in one row, 16 px stat cards with 14 px labels, 14 px intro/legend, white save bar with 44 px button. Intentional: time-zone field stays 52 px tall (touch target) |
| Notifications (`notif`, `notif2`) | Fixed + Intentional | Fixed: duplicate in-card heading hidden (screen-reader only), bee 96 px, 44x24 switches at 14/500 with 48 px rows. Intentional: quiet hours 21:00-08:00, lock on Weekly report (Free plan), "More options" block with Web Push controls. Open: notification item rows not compared (no items in the test account) |
| Settings (`settings`) | Intentional | Demo shows only Language/Theme rows; the app keeps its real settings and the same switch style. Language/Theme rows live on Me and match |
| Water & meals (`water`, `water2`, `water3`) | Fixed + Intentional | Fixed: three equal quick-add buttons (15/600, outline), Undo on the next row, 32/500 meal stats, "Quick picks" heading (copy was "Quick add"), thousands separator "1,500" instead of "1 500", flat Eating tips fold. Intentional: goal editor, glass graphic, meal photo card, real goal |
| AI Coach, settings sheet, insights sheet (`coach`, `coachSet`, `coachNote`) | Fixed + Intentional | Fixed: input bar white, 40 px send button, sheet radius 16, titles 20/600, 14 px labels, 128 px textareas with 8 px radius, 44 px Save. Intentional: "not connected yet" banner, no sample chat. Open: no mic button or credit-cost line (no voice / no LLM) |
| Onboarding welcome (`obW`) | Fixed | Headline 20/500 and 20 px side padding as in the demo. Intentional: bright orange CTA with dark text |
| Onboarding steps (`ob4`, `ob1`, `ob2`, `ob3`, `ob5`, `ob6`, `ob8`, `ob10`, `ob19`, `ob12`) | Fixed + Open | Fixed: counter 13/400, 44 px Next at 15/500, option pills 15/400 on 6 % glass with a 20 % border, days-per-week and time-per-workout as segmented pills (358x50 container, 67x40 / 85x40 items), year wheel centred higher. Open: demo shows a back chevron on step 1 and body-figure images on the health step (`ob12`, `ob12r`); the app has neither. "Both" place (`ob8`, `ob8g`) is intentionally absent |
| Onboarding summary (`ob18`) and creating (`obMake`) | Fixed | Rows 70 px, label 14/600, value and Edit muted. Creating state not captured in the app (flash too short to measure) |

Not part of this pass / known global differences seen while measuring: page background token is #f4f5f7 in the app and #f6f7f9 in the demo (global token `--ds-bg`, left to avoid conflicts); app page gutter is 18 px vs 16 px in the demo on Me-area pages.
