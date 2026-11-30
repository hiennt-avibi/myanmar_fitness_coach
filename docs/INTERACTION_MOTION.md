# Mobile interaction polish — 2026-11-28

Local only. Existing design system, layout, typography, colours and resting surfaces retained. Shared press feedback uses existing 150 ms press / 250 ms content tokens, with a softer release. Cards receive a faint transient sheen; streak, water and week icons respond individually. Existing Lucide SVGs share a 1.75 optical stroke. Existing workout photos gently scale on touch. No new image assets, animation library, continuous shimmer or per-frame JavaScript for gestures. Passive delegated pointer listeners do not set React state. This is not a measured low-end-device performance guarantee.

`use-press-feedback.ts` cancels after 8 px movement, pointer cancellation, blur or hidden document. Reduced-motion users receive immediate controls. The stylesheet is scoped to app/auth shells. Water confirms only after successful save. Count-up changes retarget from the displayed value. Shared modal pointer dismissal fades out; keyboard dismissal stays immediate.

Guidance: local mobile-ui-standards and [Emil Kowalski animate](https://github.com/emilkowalski/skills/tree/main/skills/animate). Implementation uses existing product tokens.

PASS: TypeScript and optimized build (existing catalogue-media tracing warnings); 13 Today controls/cards match pre-change geometry, font, colours, borders and padding at 390 px. Browser checks cover press/cancel, delayed successful water save, failed save without celebration, modal dismissal, reduced motion, transient sheen and CDP touch/rail swipe. Screenshot evidence: `output/playwright/ui-effects/`.

Responsive matrix: 390/430 px × English/Myanmar × light/dark passes (8 cases). At 320 px all four cases retain existing header overflow (document width 366 px); disabling the interaction layer produces the same overflow. Layout repair is outside this effects-only change. Physical-device feel, low-end hardware profiling and production NOT TESTED. No deployment.

Final SVG weight/photo zoom rules were source inspected; their additional browser rerun was blocked by local dev API 404 then Node memory exhaustion. Earlier interaction, sheen and touch passes remain valid. No low-end performance or final icon runtime pass is claimed.

## Production follow-up

Owner requested deployment. Release `20261128T112209Z` deployed to https://fitness.aibinhdan.vn on2026-11-28. Server build/TypeScript,43 test files and locales PASS. Signed-in QA browser now verifies final SVG strokes, sheen, photo press/reduced-motion and navigation at390px across English/Myanmar light/dark, no page errors or overflow. Photo test waits for the card to settle after scrolling before pressing (initial QA attempt pressed during scroll). No production code fix was needed. Results/screenshots: `output/playwright/mobile-release/`. Database counts preserved and pre-release backup integrity PASS. Earlier local-only limitations are superseded by this production verification; physical low-end hardware remains NOT TESTED.
