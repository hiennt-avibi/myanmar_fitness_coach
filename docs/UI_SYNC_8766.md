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

## Light sync, group A (Today, plan, workouts, library, programmes, player, progress)

Scope: light theme only (every rule in `src/app/ui-sync-light-a.css` is scoped with `:root:not([data-theme=dark])`, loaded last from `layout.tsx`). Measured side by side at 390x844 with `getComputedStyle` / `getBoundingClientRect` on the demo (`localhost:8767`) and the app (light theme, English). Screenshots could not be saved to disk by the Browser pane, so evidence is the measured values below. Demo main has a 55px status-bar padding, so vertical gaps (not absolute y) were compared.

Method note: the demo reference source for each block is in `js/app-view2.js` (`.mg-tl-*`, `.mg-wc`, `.mg-sr-*`, `.mg-px-*`), which gave exact sizes where the measurement was ambiguous.

Legend: Matches / Fixed / Intentional / Open.

| Screen (demo code) | Result | Details |
|---|---|---|
| Today (`home`) | Fixed + Intentional | Fixed: section titles 18/600 -> 16/500, View all 14/400, workout card title 20 -> 16/500, level badge is now a white 8px-radius pill with a hairline (was glass), 24px gap under the coach card. Intentional: the real Premium line "Basic plan - N moves a day" in Active plan is kept (compacted); card is about 26px taller than the demo. Open: page side padding is 18px vs 16px in the demo (global `main` padding, shared by every screen; changing it needs the `-18px` bleed margins of ~15 rules to change together). |
| Today empty | Open | No separate screen code in the demo `screens.txt`, not compared. |
| Your plan (`plan`) | Fixed | Edit: borderless pen + text (13/400). Plan name 20 -> 16/500, Change 14/500 (brand orange kept). Week card: grey `#eceef2`, 80px high, bee without circle, 16/500 name, `0/3` 15/500. Explanatory notes (AI rationale, time budget) moved below the timeline in `.mf-ps-foot`, small and muted (they are real product copy, kept). Timeline 12px gaps, dots 14px below card top, today card has a hairline grey border and a flat 28% overlay (no orange border, no gradient), Day title 32/700, Upcoming badge 22px white tag, Day title 28/700, subtitle 15/500. Today card now 240px high like the demo. |
| Your plan Day 1 done (`plan2`) | Fixed (CSS only) | Done colours `#007a55` on `#ecfdf5` as in the demo. Not reproduced in the browser (no finished workout in the local DB). |
| Plan Gym / Music (`planGym`, `planMusic`) | Not compared | Same components as `plan`; Gym needs a Premium entitlement in the test user; music sheet unchanged. |
| Workouts (`wkQ`) | Fixed + Intentional | Fixed: section titles 16/500, View all 13/500, cards 258x323 (4:5, next card peeks), chips are the demo glass (dark 28% + white 14%, 12/400), card title 20/600 with 2-line clamp, Home/Gym switch `#f8f8f8` with a 1px ring, page background `#f6f7f9` (was `#f4f5f7`). Intentional: CMS groups and names (no description line under the title, CMS has none). |
| View all (`wkQsec`) | Fixed | Wide cards 358x269 (4:3) instead of 2:1. Open: the demo has a group description paragraph under the title, the CMS does not provide one. |
| Quick workout intro (`wkIntro`) | Fixed + Intentional | Hero 300px, lead 13/400, tags 22px/12px, exercise rows 88px with a 108px thumbnail, titles 15/500, meta 12/400. Intentional: "Change moves" and the bee avatar are real features. The Duration / Intensity row is hidden for curated CMS workouts (decision recorded earlier), so `wkIntroSheet` is not reachable in the app. |
| Exercise library (`workoutsLib`) | Fixed + Intentional | Chips 40px with soft shadow, selected chip tinted `#f6e4dd` (rust text), count 13/400, level pill 32px `#eceef2`, row title 14/600 and meta 13/400, chevron-left back icon. Intentional (DEV-WRK-04): the Workouts magnifier opens the search page directly; the library page is reachable only without that flag. |
| Search (`searchEx`) | Fixed | Focus areas are now round 64px photos with labels (4 per row, photo taken from the first exercise of the area), grey 40px pill input, 16/600 headings, grey equipment chips. |
| Library empty (`libEmpty`) | Not compared in the browser | Copy "No exercises match" unchanged. |
| Library from Build (`libFromBuild`) | Open | The app's Build a workout has its own picker (not the Exercise library page); not changed. |
| My programmes (`routines`, `routines2`) | Fixed | Section titles 16/500 ink, intro 14/400, cards radius 16 (active 200px, others 126px), title 24/600 and 16/500, "Use this" is white text on glass, 44px buttons, "Build a workout" is a grey pill with a plus icon, chevron-left back icon. |
| Build a workout (`routineNew`) | Fixed | Cards without outline, Remove 13/400 in `#c70036`, labels 14/400, inputs 40px white pills with a grey border, Start now / Save as programme switch is the demo segmented control. Open: the "Add exercise from the library" link exists in the app (and in `screens.txt`) but was not in the demo DOM dump for this state. |
| Player Ready to go (`player`) | Fixed in part, Open | Start button is full width, 64px, 20px corners; clock 56/800 left aligned; name 20/500. Open: the demo is a full-bleed photo with a "Ready to go!" heading and a 140px countdown over it; the app keeps its working layout (video on top, panel below, spoken cues, music, full screen). Reproducing it needs a player layout change that touches timing and voice code. |
| Player active / Rest / Done / Exit (`active`, `rest`, `done`, `doneP`, `endq`) | Open | Not compared in this pass (the Ready state only was captured). |
| Progress (`progressP`) | Fixed | "0 of 3 workouts" 16/500, streak icon circle 44px `#eceef2`, heatmap cells radius 3. |
| Session detail (`session`) | Open | No finished session in the local test DB to compare. |
| Streak & badges (`streak`) | Intentional | The app renders the real gamification screen (protection, weekly goal, six badges). Owned by the gamification work, not restyled here. |

Back icons: plan sub-screens, programmes, Build and the library use `ChevronLeft` like the demo (was `ArrowLeft`).

Checks run: `npx tsc --noEmit` and `npm run check:locales` (both pass). Not run locally: vitest (needs DB, left to CI), `npm run build`, dark theme, Myanmar language, 320px and 1440px reviews.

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

## Update 4 (onboarding: where to train, switch on-state; measured 390x844)

Files: `src/app/ui-sync-onboarding.css` (new), `features/onboarding/quick-onboarding.tsx` (place step markup), `locales/ds-ui.ts` (`gearChips`).

- `ob8`/`ob8g` "Where will you train?": the two photo cards are replaced by chips + one preview photo as in the demo. Measured demo vs app: chips 41.1 px high, 15/400, 18 px side padding, 999 radius, 6 % glass with a 20 % border, 10 px gap; selected = gradient orange with inset highlight and 2/10 glow (demo gradient is #ff8a3d dark / #c2410c light, app keeps #ff7e00 in both); title-to-chips 48 px (app was 16 px, now 48 on this step only); preview 358.4x340, radius 20, 28 px below the chips, 0.35 s fade-in, cover/centre; disabled Next is the orange CTA at 45 % opacity (app default is a white pill, changed on this step only). Gym adds "What equipment is there?" (14/400, 70 % white, 24 px above, 10 px below) and six multi-select chips in the demo order Dumbbells, Barbell, Machines, Cables, Bench, Bands (UI-only, equipment still saved as before).
- Intentionally kept: no "Both" chip (`trainingLocation` stays home|gym); Be Vietnam Pro; bright orange; Premium crown on the Gym chip when locked; the equipment block sits under the photo (the demo clone defines it in `EQ8` but never renders it, so its position is not specified).
- Switches (`Switch` / `.me2-sw`, used by onboarding doctor clearance, Profile & body, Settings, Notifications): ON is now brand orange #ff7e00 in light and dark and also outside `.me2` (cause: the on-colour used `--me2-accent`, which only exists inside `.me2`, so onboarding showed no orange). Geometry unified for both themes to the demo values: 44x24 track, 18 px thumb, 3 px inset, 20 px travel, label 14/500; off = #d9dce2 (light), 15 % white (dark and onboarding).
- Other onboarding pills: unified in Update 4b below. The demo clone's `ob12` shows only the doctor note (no switch); the app keeps the switch because it gates Next.

Update 4b (same chip on every onboarding step, measured at 390x844 on demo and app, real flow):
- Shared chip: 41.1 px high, 15/400, 999 radius, 6 % glass, 20 % border, 10 px gap; selected = orange gradient with inset highlight and glow, text #1c1f24, weight 400 (demo #c2410c light / #ff8a3d dark; app keeps #ff7e00). Applied to sex (`ob4`), goal (`ob5`, full-width column), level (`ob6`), days of week (`ob19`), health (`ob12`; None of these stays exclusive, doctor switch and note kept, note 14 px).
- Spacing: title bottom to first chip/label is 48 px on goal, level, schedule, days and health (was 16). Sex: figures 24 px under the title (400 px high, clamped on short screens), chips 12 px below, "Prefer not to say" 16 px below at 44 px; equal to the demo offsets. The tick icon in sex chips is hidden (demo has none).
- `ob10` stays segmented (demo is segmented): pills 49.6 px high, 4 px padding and gap, 8 % glass, 14 % border; 40 px items (66.6 wide days, 84.2 minutes), selected gradient at weight 500; labels 14/400 at 70 % white; equal to the demo within 0.1 px.
- Locked Next on every step: orange at 0.45 opacity (was a white pill).
- Not changed: "n of N days picked" hint (demo clone puts the count in the title), health background (demo shows a body diagram), doctor switch (demo ob12 has none). Not measured: Myanmar, 320/1440 px, dark theme (onboarding surface is dark in both themes; only light driven).

## Player sync (Ready / Active / Rest / End-workout sheet), file `src/app/ui-sync-player.css`

Presentation only; timers, voice, music, set logging and the 10 s countdown (the app already uses 10 s like the demo) are unchanged. Measured at 390x844 against `view2.html?s=player|active|rest|endq`.

| State | Result |
|---|---|
| Ready (`player`) | Fixed: full-bleed exercise media (69 % height, cover, fade) under a 55 % scrim, white "Ready to go!" 28/500, 140/800 countdown, `n/total` 14, name 20/500 over the media; bottom panel 56/800 target time, name 20/500, 64 px Start with 20 px corners; last 3 s hide everything but the number. Open: the voice/music/full-screen buttons stay visible (needed to enable audio); the demo has none. Panel time shows the set target (timed) or the estimated set length, not the countdown. |
| Active (`active`) | Fixed: media 390x570 cover with 34 % fade, chip 85x28, clock 56/800 left, name 20/500, 358x64 pill bar (20 px corners, ink 8 %) that fills orange as the set runs, 56x56 icon buttons at the same x positions, 40 px glass back/audio buttons with 12 px pitch. Intentional: brand orange fill instead of the demo rust. |
| Rest (`rest`) | Fixed: mint tint page, "Rest" 30/600, 76/700 clock, 128x54 Pause + Skip buttons (Pause really pauses the rest timer), "Next n/total" 15, name 19/500 with dose 15/500, 366x206 card (24 px corners) with a 4 px orange progress line. Open: clock group sits ~10 px higher than the demo in the browser pane (the demo simulates a 44 px status bar). |
| End workout (`endq`) | Fixed: 16 px top corners, centred 20/600 title, 48 px pill reasons. Open: no X close button (Keep going closes it). |
| Done / doneP | Open: the app keeps its two-step summary then feedback flow (and the summary is only reached by completing every set), the demo merges both on one scroll screen. Not restyled to avoid changing the finish/feedback logic. |
