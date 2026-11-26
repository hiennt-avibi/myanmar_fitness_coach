# Feedback issues 1 to 3

Implemented on `ui-v2-mytel-review`; `main` was not merged or pushed.

- Today opens the active workout for a resume message, Water for a water reminder, and Coach for other messages. Removed the conflicting accessible label.
- Coach notes compare trimmed input with the saved values. Empty unchanged notes cannot be submitted. Only changed fields are sent; explicitly clearing a saved field still deletes that field. Failed requests retain the unsaved input.
- Profile displays Lose weight from `weightGoal`, preserves it on ordinary saves, and updates both goal fields when changing the selection. Nutrition guidance receives the weight goal. New Myanmar text remains provisional.

Verification: 135 tests in 36 files passed locally on a disposable SQLite database, including the added weight-loss nutrition regression. MY/EN locale contracts passed. Docker production build/TypeScript, 134 existing tests and locales passed on the server. The added regression test was run locally after the release archive was created.

Browser verification: Chrome headless, 390 by 844, disposable local account/database. PASS: Lose weight display and preservation after save; water reminder navigation; matching accessible text; empty notes disabled; one edited field sends one request; explicit clearing sends one delete request; active-session reminder opens workout mode. Water and active-session responses were controlled fixtures for navigation checks. The plan-generation overlay was suppressed for these focused checks; no production user account was used. Run `node scripts/qa/feedback-three.cjs <installed-playwright-core-path> [chrome-path]` against the dedicated local server at port 3220.

Release `20261126T102831Z`, source archive SHA-256 `18d5be6cf0386096ffa6d1ee04eca39c53e2c3d4b262d6d24483c351962b0b31`. Build and activation receipts PASS; previous release `20261126T081513Z`. Both Fitness services healthy. Existing runtime environment retained; single SQLite writer and pre-start backup retained. No database migration was added for these fixes.

Not tested: physical devices, paid model inference, native-speaker review of the new Myanmar translation.
