# Mobile header/profile fit ? 2026-12-02

Reported header overflow with long package name/credit balance and a cropped avatar. Existing header laid out independent intrinsic-width controls. Profile heading also inherited an oversized32px presentation.

`mobile-fit.css` fits five header actions into one grid below768px, removes the mobile brand duplicate, keeps44px minimum actions and52px language control, and lets only the package label truncate. Below361px, credit uses compact notation; full numeric balance remains in the button accessible name/title. No root overflow masking. Profile title24px (Myanmar22px),20px card padding, nonshrinking identity/logout icons and wrapping name/email. Form controls remain16px to avoid input-focus zoom on iOS.

PASS TypeScript and40 browser checks:320/360/390/430/1280 ? English/Myanmar ? light/dark ?5620/99999999 balances, browser-only long name/package overrides. No real user records changed. Assertions: no horizontal overflow, every visible header control>=44px, all within viewport, credit visibly fits, mobile title<=24px and inputs>=16px. Screenshots reviewed `output/playwright/mobile-fit/`. Physical iOS/MyID NOT TESTED.
