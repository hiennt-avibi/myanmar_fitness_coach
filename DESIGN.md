# Mingalar Fit design system (MASTER)

Version 2 (2026-11-26). The source of truth for every screen. Page files in `design-system/pages/` only record
where a screen differs from this file; when a page file exists, it wins for that screen.
Basis: Material 3 (navigation, components, states) and Apple HIG (touch, hierarchy, clarity), with a SaaS-style
card and data presentation (Untitled UI as a reference for cards, metrics and forms). Built with shadcn/ui + Tailwind
(`src/components/ui/*`); tokens in `src/app/ds.css` (loaded last; overrides older files). Older CSS files
(`polish.css`, `solaris.css`, `gloss.css`, `luxe.css`, `fx.css` ...) are legacy: when a screen is touched, move it
onto these tokens and delete what it no longer uses.

Implementation references: [Android touch target guidance](https://developer.android.com/guide/topics/ui/accessibility/apps)
and [Apple navigation and search](https://developer.apple.com/design/human-interface-guidelines/navigation-and-search).
Native platform dp/pt recommendations inform the web layout; browser review uses CSS pixels and does not certify
native-device accessibility. The project's `mobile-ui-standards` guide is supplementary; this newer four-tab
system and `--ds-*` token set take precedence over its earlier five-tab/legacy-token notes.

## 1. Product and principles

Mingalar Fit is a home and gym workout guide for Myanmar (MyID audience), Myanmar Unicode first, English second,
used mostly on mid-range Android phones on mobile data.

1. **Find a workout in two taps.** Today shows the next step; Workouts shows every category with a plain name.
2. **Name things by body part and outcome**, not by system terms: "Legs · Glutes", not "Lower split".
3. **One primary action per screen.** Everything else is secondary or tertiary.
4. **Calm surfaces, real photos.** Colour is for actions and data; photos carry energy. No decorative gradients.
5. **Burmese fits first.** Every layout is checked with Burmese text (longer, taller) before English.
6. **Honest states.** Loading, empty, error and "not available yet" are always designed, never blank.

## 2. Colour tokens

Contrast measured (WCAG 2.2). Text needs >= 4.5:1, large text and icons >= 3:1.

| Token | Light | Dark | Use |
|---|---|---|---|
| `--ds-bg` | #F6F7F9 | #0E1013 | page background |
| `--ds-surface` | #FFFFFF | #171A1F | cards, sheets, nav |
| `--ds-surface-2` | #F0F2F5 | #20242A | inputs, unselected chips, segmented track |
| `--ds-line` | #E4E6EA | #2C3138 | 1px borders, dividers |
| `--ds-ink` | #1C1F24 (16.5:1) | #F2F3F5 (16.6:1) | primary text |
| `--ds-muted` | #5F6B7A (5.4:1) | #9AA3B2 (7.3:1) | secondary text, captions |
| `--ds-primary` | #C2410C (5.2:1 with white) | #FF8A3D (7.9:1 on bg) | primary buttons, selected state, links |
| `--ds-on-primary` | #FFFFFF | #1C1F24 | text/icons on primary |
| `--ds-primary-soft` | #FFF1E8 | #3A2416 | selected chip fill, active nav indicator |
| `--ds-success` | #0F766E | #2DD4BF | done, progress, streak kept |
| `--ds-water` | #0369A1 | #38BDF8 | water data only |
| `--ds-warning-soft` | #FFF7E0 | #3A3015 | one caution note per screen |
| `--ds-danger` | #B91C1C | #F87171 | destructive actions, errors |

Rules: the primary colour is saffron (Myanmar robes, not a generic SaaS blue/purple). **No purple, no
gradient fills on cards, buttons or selections.** The only gradient allowed is a dark scrim on photos so white
text stays readable (`linear-gradient(to top, rgb(0 0 0 / .72), transparent 60%)`). Status colours always come
with an icon and a label. Charts follow the `dataviz` skill.

## 3. Typography

Families: **SUSE** 600/700 (Latin headings, numbers), **Open Sans** 400/600 (Latin body), **Noto Sans Myanmar**
400/700 (all Burmese text). All self-hosted (OFL-1.1). No other families.

| Role | Size / line height (Latin) | Burmese line height | Weight |
|---|---|---|---|
| Display (hero numbers) | 32 / 40 | 1.6 | 700 |
| Title L (screen title) | 24 / 32 | 1.7 (size 22) | 700 |
| Title M (section) | 19 / 26 | 1.7 (size 18) | 700 |
| Title S (card title) | 17 / 24 | 1.7 (size 16) | 600 |
| Body | 16 / 24 | 1.8 | 400 |
| Body S (secondary) | 14 / 20 | 1.75 | 400 |
| Label (buttons, chips, tabs) | 15 / 20; tab label 12 / 16 | 1.6 | 600 |
| Caption | 13 / 18 | 1.7 | 400 |

Seven sizes only: 32, 24, 19, 17, 16, 14, 13 (+12 for tab labels). Sentence case everywhere; no all-caps labels.
Numbers use tabular figures. Keep Burmese syllables intact (`word-break: keep-all` is not used; let the browser
wrap at spaces and allow `overflow-wrap: anywhere` only inside chips).

## 4. Spacing, layout, shape, elevation

- 4 pt grid: 4, 8, 12, 16, 20, 24, 32, 40, 48. Screen side gutter 16 (phone), 24 (tablet), content max width
  720 in the single-column app area on desktop.
- Vertical rhythm: 24 between sections, 12 between a section title and its content, 8–12 inside cards.
- Radius: 8 (small chips, tags), 12 (inputs, list rows, buttons), 16 (cards), 24 (hero cards, bottom sheets),
  999 (pills, segmented control, FAB).
- Elevation: cards are flat with a 1px `--ds-line` border. Shadows only on things that float: bottom nav,
  sticky start bar, sheets, FAB, toasts (`0 4px 16px rgb(16 24 40 / .08)`).

## 5. Touch, motion, accessibility

- Touch targets >= 48x48 (Material); list rows >= 56 high; spacing between targets >= 8.
- Focus: visible 2px `--ds-primary` outline with 2px offset on every interactive element.
- Motion: 150 ms (press, toggle), 250 ms (cards, tabs), 350 ms (screens, sheets); Material standard easing
  `cubic-bezier(.2,0,0,1)`. Motion only answers a user action; no looping decoration. `prefers-reduced-motion`
  removes all of it.
- Signature motion (v2.1, `src/app/ds.css` "signature motion"), the only allowed set:
  1. One staggered entrance per screen (blocks rise 10 px and fade in, 50 ms apart, once).
  2. Stat cards: a progress ring draws in (900 ms) and the number counts up (`useCountUp`, 650 ms).
  3. Answer to a tap: press scale .96–.98; water +250 makes the drop bounce; a lit streak ignites once.
  4. Category cards: the photo zooms 6% on hover/focus; a round play button on the card.
  5. Bottom nav: M3 pill indicator grows behind the active icon; the icon turns two-tone and pops once.
- Icons: Lucide outline; active or meaningful icons are two-tone (`fill` = the icon colour at 18–25%), set inside
  a tinted circle or ring. Never multicolour, never emoji.
- Icons: Lucide, 24 px in content, 22 px in nav, stroke 2. No emoji as icons.
- Images: always `alt` (decorative = empty), aspect ratio fixed to avoid layout jumps, WebP, lazy below the fold.
- Every screen works at 320, 390 and 1440 px, light and dark, Myanmar and English, with no horizontal scroll.

## 6. Navigation (information architecture)

Bottom navigation bar (Material 3), 4 destinations, icon + label always visible, active item = primary icon,
`--ds-primary-soft` pill indicator and bold label. On desktop the same 4 items sit in the left sidebar.

| Tab | Burmese | Contains |
|---|---|---|
| Today | ယနေ့ | next plan workout, today's numbers (water, streak, week), a few picks for you |
| Workouts | လေ့ကျင့်ခန်း | all categories by body area and level, quick workouts, exercise library, tools |
| Progress | တိုးတက်မှု | streak, XP, achievements, charts and history |
| Me | ကျွန်ုပ် | profile, body and goals, inbox, settings |

Top app bar: brand at the start; at the end only notifications, language and the avatar. Inner screens use a
back arrow at the start and the screen title. The AI coach opens from Today (not from a floating button on
every screen).

## 7. Workout categories and labels

One fixed taxonomy, same names on Today, Workouts and in the intro. Titles name the muscles worked.

| Body area | Categories (gym) | Categories (home) |
|---|---|---|
| Full body | Full body | Full body |
| Upper body | Chest · Shoulders · Triceps, Back · Lats · Biceps, Chest, Back · Lats, Shoulders, Arms | Chest · Shoulders · Core |
| Lower body | Legs · Glutes | Legs · Glutes |
| Core | Abs · Core | Abs · Core |
| Cardio | Cardio | Cardio |

Levels: Beginner / Intermediate / Advanced (`အစပြု`, `အလယ်အလတ်`, `အဆင့်မြင့်`), shown as filter chips; the
chosen level sets the starting intensity (Light / Medium / Hard) of a free workout. Equipment is always named
on the card when a workout needs it. Glossary of fixed labels lives in `src/locales/*` and must stay consistent.

## 8. Components

Use shadcn/ui primitives; style them only through tokens.

- **Button**: primary (filled `--ds-primary`, 48 high, radius 12, label 15/600), secondary (outline
  `--ds-line`, ink text), tertiary (text only, primary colour). One primary button per screen area.
- **Segmented control** (Home / Gym, length, intensity): track `--ds-surface-2`, radius 999, selected segment
  = surface with shadow-1 and ink text; 44 high. Never a filled gradient.
- **Filter chip**: 48 high, radius 999, border `--ds-line`; selected = `--ds-primary-soft` fill, primary text,
  check icon optional. Chip rows scroll horizontally with 16 px edge padding, never wrap into 3+ lines.
- **Category card**: photo, scrim, title (Title S, white) and meta (duration, equipment) at the bottom start;
  aspect 4:3 in a 2-column grid, 16:9 in a horizontal rail; radius 16.
- **Plan card (hero)**: photo, scrim, small overline (program · week), title (Title L), meta row, progress bar
  (`--ds-success` on white 30%), and a primary "Start" button inside the card.
- **Stat card**: surface card, icon 20 in a 36 circle tinted with the data colour at 12%, number (Display or
  Title L), caption label. Three in a row at most.
- **List row**: 56+ high, leading icon 24 in a 40 tinted square (radius 12), title (Title S), supporting text
  (Body S muted), trailing chevron. Group rows in one card with dividers.
- **Note (callout)**: `--ds-warning-soft` fill, 14/20 text, leading icon; **at most one per screen**; more
  advice goes behind an info button or into the detail screen. The bee mascot appears in onboarding, empty
  states and celebrations only, not in routine notes.
- **Sheet / dialog**: bottom sheet on phone (radius 24 top), dialog on desktop; drag handle; primary action at
  the bottom.
- **States**: skeletons that match the final layout for loading; empty state = short line + one action;
  errors say what happened and how to fix it; "not available yet" names what is missing.

## 9. Content and voice

Plain, active, short. Buttons say what happens ("Start workout", "Change moves"). Same action, same word in every
place. Myanmar first; keep well-known English fitness terms in brackets where helpful. Burmese strings stay
provisional until a fluent reviewer approves them. No medical claims, no diagnosis, no body-shaming language.

## 10. Quality checklist (before any UI change is done)

1. Uses only `--ds-*` tokens, the seven type sizes and the spacing scale.
2. One primary action, at most one note, no gradients except photo scrims, no purple.
3. Screenshots at 390 and 1440, light and dark, Myanmar and English (Playwright), compared with this file.
4. No horizontal overflow, no clipped Burmese, targets >= 48, focus visible, reduced motion respected.
5. Real data only; empty/loading/error states present.
6. Update the page file in `design-system/pages/` when a screen intentionally differs.

## 11. Beginner experience and restrained motion (2026-11-26)

Workouts leads with a short explanation and a Full body suggestion for beginners. Individual exercise search
and advanced workout tools sit in separate, labelled disclosures. They remain available without crowding the
first decision. PT selection is not part of the current user flow: all published videos use one shared inventory.

Keep the existing web motion tokens: press 150 ms, content 250 ms, sheet 350 ms, `--ds-ease`.
Reveal content with an 8 px rise/fade; stagger only the first few sections by 40 ms. Hover-capable devices may
lift a category by 2 px or zoom a CMS preview by 2.5%; touch uses a short 0.98 press response. Tab icons do not
bounce. No autoplay previews, looping ornament, confetti on routine actions or delays before controls work.
All motion is disabled under reduced motion. Floating dialogs use the existing sheet treatment on phones.

References: [Apple motion](https://developer.apple.com/design/human-interface-guidelines/motion) supports
purposeful, brief feedback and optional motion. [Material motion](https://m3.material.io/styles/motion) now
describes expressive and standard physics schemes; this web implementation deliberately retains the established
duration/easing tokens and a restrained feel, rather than claiming to implement the native physics system.
