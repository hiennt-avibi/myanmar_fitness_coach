# My Fitness brand marks

Source JPGs supplied by the product owner (white backgrounds, not for production UI):

- `docs/brand/source/54-mark.jpg` — M + dumbbell mark
- `docs/brand/source/53-lockup.jpg` — mark + wordmark; only the **MY FITNESS** lettering is used
- `docs/brand/source/55-sidebar-current.png` — previous sidebar lockup (placement reference)

Traced (dev-only, `scripts/brand/trace-logo.cjs` + `npx sharp` / `npx potrace`, not in package.json) to transparent SVGs:

- `public/brand/my-fitness-mark.svg` — single orange fill, tight viewBox, ratio 1.19:1
- `public/brand/my-fitness-wordmark.svg` — MY orange, FITNESS `currentColor`

## Measured pixel colours

Sampled from non-white pixels (median RGB), not guessed.

| Token | Hex | RGB | Sample count |
| --- | --- | --- | --- |
| Orange (mark + MY) | `#F68426` | 246, 132, 38 | 170142 |
| Ink (FITNESS on light) | `#272726` | 39, 39, 38 | 13853 |

Eye-ball check from the brief was orange ≈ #F5862A and ink ≈ #222. Production uses the measured values above. MY and the M mark share the same orange.

## Theme

FITNESS uses `fill="currentColor"`. Light theme sets that colour to the measured ink. Dark theme (`[data-theme=dark]`) and `.brand-lockup.light` (dark public surfaces) set it to `#fff` so the word stays readable. Orange never changes.

The subtitle **MYANMAR FITNESS COACH** is not in these SVGs; the UI keeps the existing `<small>` line.
