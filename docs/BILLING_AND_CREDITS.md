# Packages, credits and payment safety

Status (2026-11-28): built and tested locally; no real payment provider is connected. Mytel billing is the planned provider (Mytel proposal, "Business model").

## Model
- **Features (package benefits).** A feature is open to everyone unless the CMS marks it "limited by package". Limited features are available only in packages that tick them.
- **Tier ladder.** A subscription automatically includes Free and every subscription placed before it in the CMS display order, including hidden ones. Each package stores only what it adds.
  - Hiding a cheaper tier never removes features from higher tiers.
  - Deleting a tier first copies its features up to every higher tier.
- **Credits.** Credits are spent only by AI actions. Each action's cost is a CMS setting (0 = free).
  - Spend order: free daily credits (reset each day at Asia/Yangon midnight), then package credits (expire with the package), then top-up credits (never expire).
  - Credits are **held before** the AI call with atomic conditional updates, so parallel requests cannot spend more than the balance.
  - The hold is **refunded** if the action fails (`withCredits` / `reserveCredits` / `refundCredits`), and the ledger shows `refund:<action>`.
  - A balance never goes below zero.
- **Free mode** (default ON): every feature is open and nothing is spent.
- **Demo purchase** (default ON): confirming a package activates it without payment, and the ledger records it as `demo:`.
  - Only active (visible) packages can be bought this way.
  - A purchase rebuilds the AI plan (LLM) when it newly unlocks AI plan updates (Weekly/Monthly); Free and Daily keep the rule-engine plan.
  - There is no free mode (owner 2026-11-30). The `BillingSetting.freeMode` column is ignored and always saved false; the CMS has no switch for it.
  - Turn this OFF when Mytel billing is live.

## Gated features and AI actions
| Key | Meaning | Server enforced |
|---|---|---|
| ai_coach | coach chat | yes (credits + feature) |
| ai_plan | AI weekly plan updates | yes (job skipped) |
| progress_review | AI weekly review | yes |
| progress_charts | detailed charts | yes (`/api/training/progress`) |
| workout_groups | all "Workouts for you" groups (else Full body) | yes |
| workout_options | change moves, Light/Hard (else Medium) | yes |
| custom_workout | build your own workout | client only: the server cannot tell it apart from free workouts, which are open |
| meal_ai | AI meal photo / food by text | yes |
| full_library | Premium exercises (CMS tick per exercise) | yes (plans, AI plan, free workouts, Try, any session) |

Credit actions:
| Action | Default cost |
|---|---|
| ai_coach | 1 |
| ai_plan | 1 |
| progress_review | 1 |
| meal_photo | 1 |
| food_parse | 1 |
| sets_parse | 0 |
| workout_pick | 0 (fresh LLM calls only) |

## Payment safety (for the Mytel integration)
- **Apply each payment once.** Call `activatePackage(userId, packageId, ref)` once per paid transaction, with `ref = "mytel:<transaction id>"`.
  - The ledger `ref` is unique, so retries, duplicate or simultaneous callbacks, and a manual CMS record of the same transaction id are all no-ops (`applied:false`).
- **Switching packages never loses what was paid for.**
  - Remaining package credits carry over.
  - Validity becomes the later end date.
  - The higher tier's features stay.
- **Deleting a package that has active subscribers is refused** (`PACKAGE_IN_USE`). Hide it instead.
- **The Mytel callback endpoint is not built yet.** It needs:
  - Mytel's API documentation;
  - a signed or authenticated callback;
  - a mapping from the MSISDN (MyID) to the account.

  Reconcile daily against Mytel's transaction report, and record any missing transaction in the CMS with its transaction id.

## CMS support tools (Accounts → "Hồ sơ & gói")
- **Profile:** id, email, created, last active, workouts, location / plan week.
- **Purchase history:** each purchase is labelled Mytel / demo / CMS, with the reason.
- **Support trail** (`SupportLog`):
  - purchases;
  - billing refusals (NO_CREDITS / PREMIUM_REQUIRED);
  - AI failures (gateway, AI plan job);
  - unexpected server errors per route.

  Input-validation noise is not logged.
- **Grant a package:** optionally record the Mytel transaction id, which stops a double grant if the callback also arrives. A reason is required, and one request id per form stops double clicks.
- **Add or remove credits and extend days,** with a required reason. Credits go to the never-expiring top-up balance and never below zero. Everything is written to the ledger with the reason.

## Monthly prize (proposal)
- OFF by default.
- Top N paid subscribers by XP in the Yangon month. N is set by the CMS amounts, default 500k / 400k / 300k / 200k / 100k Ks.
- "Paid" means a real `mytel:` payment for a subscription whose period overlaps the month. Demo purchases and CMS gifts never make anyone eligible for cash.
- The basic plan limit (`planMoves`) is also enforced when a plan-day session starts.
- XP sources:
  - completed workouts (one per day);
  - water-goal days;
  - each 7-day streak;
  - a bonus for buying a package of 30 days or more.
- The CMS leaderboard shows emails. The app shows public names only.
- Payouts are manual.

Tests: `tests/billing*.test.ts`, `tests/prize-library.test.ts`.
