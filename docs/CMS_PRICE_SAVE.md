# CMS package-price save fix ? 2026-11-30

Root cause: billingAdmin returns package rows with derived `inherited` and database metadata (`tier`, timestamps). The editor stored that full read model and posted it to saveBillingPackage, whose strict Zod input intentionally rejects unknown fields. Existing package edits, including valid prices, returned INVALID_INPUT and a generic UI error. New-package payloads did not have those read-only fields.

Fix: shared billingPackageInput explicitly projects editable fields before POST. Server strict validation, CMS authorization and durability remain unchanged. Regression test round-trips billingAdmin -> edit price/credit -> projection -> save -> reload. It first reproduces the Zod rejection for the old raw payload. Test creates and deletes only its own disposable package.

PASS local `npm exec -- vitest run tests/billing-cms-edit.test.ts` and `npx tsc --noEmit` using output/player-modes-unit.db with PERSISTENCE_MODE=test. Production rollout receipts will be recorded in CURRENT_STATUS/TESTING_GUIDE.

## Production

Deployed release20261130T042309Z. Server build/TypeScript,161 tests/44 files and locales PASS; healthy web/scheduler. Browser opened existing top-up edit form and saved the same current price: POST200, derived fields absent, API reload price matches and package count unchanged,0 page errors. No price policy or real payments changed. First QA attempt used a nonexistent explicit submit attribute; corrected harness uses the visible Save button, then passed. Results `output/playwright/cms-price-save/results.json`. Database integrity/counts preserved; workspace evidence/cms-price-{before,deployment}.json. Billing total/toggle also shipped and production read-only review passed12 layouts plus totals and navigation.
