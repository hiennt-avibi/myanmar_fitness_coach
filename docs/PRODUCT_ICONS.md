# Product icon revision — 2026-11-28

The earlier stroke-only polish was too subtle. This revision introduces original SVG geometry in `src/shared/app-icons.tsx`: home, horizontal dumbbell, progress chart, profile, water, flame, completion calendar, bell and play. Existing semantic imports are replaced throughout 28 customer-facing modules; administrative chrome and conventional utility controls keep Lucide. No typography, surface colours, navigation structure, touch targets or card layout changes.

Icons have a rounded outline and secondary colour plane. Active navigation strengthens the plane. Streak has a separate inner flame, water has a curved reflection, the calendar has an independent completion mark. Existing delegated press feedback drives CSS-only detail response. Reduced motion removes detail transforms/transitions. No extra effect, timer, image, network request, filter or animation dependency was introduced. Source module is approximately3.4KB (source bytes, not a bundle measurement).

Colours inherit currentColor; stat colours use the existing water/primary/success tokens. Ring glyphs are22px in the existing32px icon holder. Icons remain decorative alongside existing button labels; native button focus/labels remain intact.

Local TypeScript PASS. Local browser run was blocked by Next dev/Node memory exhaustion. Server build and production browser follow-up are recorded in CURRENT_STATUS and TESTING_GUIDE after completion. Physical low-end hardware performance is not measured.

Relevant guidance: project mobile-ui-standards. No external icon artwork was copied into these glyphs.

## Completed production verification

Release `20261128T113621Z` deployed to https://fitness.aibinhdan.vn. PASS server build/TypeScript,160 tests/43 files, MY/EN locales and healthy web/scheduler. Existing owned QA session used read-only; no new records or paid AI/TTS. Four390px language/theme layouts and320/390/1280px Myanmar dark checks show no overflow on this QA account. This does not repair or disprove the earlier account-dependent320px header issue. Verified custom stroke/geometry, inner-flame press transform, reduced-motion transition removal, photo response and four-tab navigation, no page errors. Screenshots visually reviewed. Results `output/playwright/icon-release/results.json`; comparison gallery `output/playwright/icon-review/before-after.png`.
