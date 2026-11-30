# Full-page billing entry (2026-11-30)

`/billing` renders the existing FitnessApp authentication and the shared PlansSheet in full-page mode after login. The route remains `/billing` during email authentication; Google success/error callbacks preserve it. Billing bypasses workout onboarding and does not mount the AI-plan overlay. MyID auto-login and telephone verification are deferred; no pretend integration or real payment added.

Owner correction: the home badge and every locked-feature action navigate to `/billing`; there is only one full-page billing presentation. The old sheet is no longer mounted. Feature entry uses a validated `feature` query value to retain comparison emphasis. The existing owner-scoped demo-purchase endpoint remains shared. Subscription and top-up have separate selection states and confirmation buttons. Each confirmation buys exactly one item: users may buy either alone or buy both sequentially. No combined payment/atomic basket is implied. Closing the success celebration returns to the selections so the other purchase remains available. Existing server idempotency, hidden-package checks and demo switch remain authoritative; no server billing/schema change.

PASS local TypeScript and browser12 layouts:320/390/1280 ? en/my-MM ? light/dark; no horizontal overflow/page errors. Anonymous route shows existing auth; local account login returns to full-page billing. Independent selections and both confirmation panels PASS. Screenshots `output/playwright/billing-route/`. Google provider login/MyID/real payments/physical devices/production NOT TESTED. No deployment in this change.

Actual local demo writes also PASS: credit-only purchase then subscription; home-sheet credit purchase and return to retained selections after celebration. No real money.

Follow-up PASS: home badge navigates to `/billing`, no sheet content mounted, independent package/top-up choices and both confirmation panels,12 layouts,0 page errors. TypeScript checked. The staged older snapshot was not built or activated; correction remains local pending deployment.

## Production release

Owner requested complete deployment after correcting all entries to full page. Release `20261130T035636Z` deployed2026-11-30, replacing `20261128T113621Z`. PASS server optimized build/TypeScript,160 tests/43 files, locales, healthy web/scheduler; production read-only browser anonymous auth, signed-in `/billing`,12 responsive language/theme layouts, independent subscription/top-up selections and confirmations, home badge navigation with no sheet,0 page errors. Screenshots reviewed in `output/playwright/billing-release/`; no production purchases or test records created. Database backup and preservation receipts in workspace `evidence/billing-release-{before,live,deployment}.json`. No real payments or MyID/SMS integration.

## Toggle and total follow-up (local2026-11-30)

Credit selection toggles off on a second tap; subscription can also be cleared to allow a credit-only selection. Selection buttons use aria-pressed (toggle semantics). Sticky total sums selected subscription and top-up; mixed currencies are displayed separately, never added across currencies. Per-item purchase confirmations stay separate. Successful demo purchase clears that item from the selection/total. PASS TypeScript, locales, browser toggles and totals for subscription/both/none/credit-only,12 responsive language/theme cases,0 page errors. Screenshots `output/playwright/billing-total/`. Changes not deployed.

## Public price view (auto-login fallback) — 2026-11-30, LOCAL
When no session can be resolved (MyID auto-login not connected yet, or it fails), `/billing` shows prices instead of a bare sign-in screen.
- `GET /api/billing/catalog` (no auth): free/demo/costs settings, prize summary and the active packages with effective (inherited) features, read from the CMS. No user lookup, no wallet, credits, history or account fields.
- The UI is the same `PlansSheet` in public mode with a short note and a Sign in button. Choosing a package or credits, then Continue, opens sign-in on `/billing`. The choice is kept in `sessionStorage` and restored after login. If the catalogue fails to load, the page shows an error and a Retry button.
- Hook point for MyID/SMS later: any adapter that creates the Better Auth session; `PublicBilling.signedIn` then reloads into the signed-in billing page.
- PASS: TypeScript, 162 tests / 45 files (`tests/public-billing.test.ts`: CMS price edits reach the public view), locales; browser `scripts/qa/public-billing-review.cjs` 12 layouts (320/390/1280 × en/my-MM × light/dark), failed-session fallback, no account data in the public payload, selection kept through login, retry. Screenshots `output/playwright/public-billing/`. Not deployed.

## One-button checkout (owner request, 2026-11-30, LOCAL)
- The bottom bar has ONE button with ONE price: a package alone shows the package price ("Choose Weekly · 1,200 Ks"); credits alone show the credit price; a package plus credits shows the single total ("Pay 1,549 Ks") with a small "Weekly + 200 credits" line. The separate "Total selected" row and the second credits button are gone; nothing selected = disabled "Choose a package or credits".
- The Mytel confirmation lists each item (name, code, credits, price) and one total. Confirm buys every item; each is its own demo purchase with its own request id (`<id>-<packageId>`), so a retry never applies an item twice.
- PASS TypeScript, 162 tests/45 files, locales; local browser (disposable account on the scratch DB, port 3210): all four selection states, confirm with 2 items/1,549 Ks, wallet +700 package +200 top-up credits, en/my-MM light/dark, no overflow/page errors. Screenshots `output/playwright/one-button-checkout/`. Not deployed.
