# CMS languages

Implemented locally 2026-12-02; not deployed. CMS has Myanmar (default), English and the existing Vietnamese interface. The selector is available before and after CMS sign-in. Its preference uses `mingalar-cms-locale`; the app's `mingalar-locale` is unchanged.

`shared/cms-language.tsx` owns the independent CMS context. `shared/cms-copy.ts` resolves source-key copy from `locales/admin-copy.json`, with English fallback. Only interface labels/messages are translated. Editable names, prices, codes, prompt text, model IDs, notes and account data remain verbatim. Interpolation preserves record values; limited nested interface fragments and numeric week placeholders are checked separately. Date/time displays use the selected locale and Asia/Yangon. The CMS shared-modal language has its own storage key.

Coverage: sign-in/header, video library and exercise/trainer editors, Home/Gym availability, packages/features/AI costs/prizes, purchase history/reversal, AI settings, analytics and account/wallet management. Existing layout and design tokens remain; `app/cms-language.css` permits longer labels and fixes month/account-row overflow at 320px.

Verification PASS: TypeScript, app locale contracts, CMS catalog parity/NFC/placeholders/interpolation regression and existing CMS price-save regression (3 tests). Browser PASS126 combinations (7 tabs × 3 languages × 2 themes × 3 widths:320/390/1280), four video/package editor dialogs, login-language changes, saved preference, unchanged app language and in-progress AI prompt. Additional six wallet/reversal/exercise states in English/Myanmar use explicit browser-only wallet/purchase fixtures, plus a mocked rejected AI save; no model calls or CMS record writes. No leftover Vietnamese interface candidates in the main English/Myanmar screens, no page errors. Browser evidence `output/playwright/cms-languages/{results,details}.json` and screenshots.

Deployed with owner authorization in release `20261202T052701Z` (2026-12-02). Optimized build, TypeScript, locales and179 tests/52 files PASS. Live CMS browser PASS7 tabs ×3 languages ×320/1280 widths (42 layouts), no overflow/page errors or record saves; evidence `output/playwright/phone-demo-cms-live/results.json`. Existing126 local language/theme/width cases remain recorded above.

NOT TESTED: fluent Burmese review and physical iOS/Android. Burmese translations remain provisional. Older QA scripts with Vietnamese selectors should select Vietnamese before running.
