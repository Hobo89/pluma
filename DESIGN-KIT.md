# Pluma live design kit

Guidelines for agents building UI that should look like the live site at [pluma.life](https://pluma.life/). Sampled 12 November 2026 from production CSS and the homepage, pricing, and shared chrome.

`pluma-studio-layout/DESIGN-SYSTEM.md` describes an earlier green-and-lime template. Do not use it for new Pluma UI. This file is the live system.

Reuse the existing tokens and classes. Do not invent a parallel palette, type scale, or component set.

## 1. Intent

Quiet, warm, and personal. A home studio, not a clinic and not a wellness brand deck.

The page is a warm ivory field. Headlines are tall, regular-weight Parkinsans in warm ink. UI is Instrument Sans. The only strong color is a burnt-orange action, used on buttons, the current nav item, and small accents. Photography carries the warmth: natural skin, daylight, hands, linen, and the apartment studio. Space separates sections. Cards are soft panels, not shadowed product tiles.

Voice is Stephen speaking in the first person. Short, specific, unhurried. Sentence-case headings. Lowercase buttons.

Light theme only. `html.dark` is inert. Do not ship a dark mode.

## 2. Source of truth

| What | Where |
| --- | --- |
| Color, type, space, radius, motion | `src/styles/tokens.css` (`--psl-*`) |
| Shared layout and components | `src/styles/pluma-studio.css` |
| Live overrides | `src/styles/pluma-studio-overrides.css` |
| Hero and bottom nav | `src/pluma-hero/hero.css` |
| Brush illustrations | `src/styles/pluma-illustrations.css`, `src/components/illustrations/` |
| Gift cards | `src/styles/gift-cards.css` |
| Retreats | `src/styles/events.css` |
| Prices | `src/config/pricing.ts` |

Scope new styles under `.psl` with `psl-*` classes, or under the page scope that already exists (`.psl-gift`, `.psl-events`). Prefer a token over a raw hex.

## 3. Color

Sampled from `:root` on pluma.life. Names still say `lime` and `forest` in the CSS. Their live values are warm, not green.

| Token | Value | Use |
| --- | --- | --- |
| `--psl-canvas`, `--psl-white` | `#FBFAF5` | Page background. Also `theme-color`. |
| `--psl-surface`, `--psl-surface-sage` | `#F4EFE7` | Session cards, illustration panels, image wells |
| `--psl-heading`, `--psl-ink`, `--psl-text`, `--psl-forest`, `--psl-focus` | `#2B2823` | Headings, body, footer fill, focus |
| `--psl-muted` | `#595650` | Supporting copy, idle nav links |
| `--psl-line` | `#D8CEC0` | Hairlines. Session-card border is `#D8D0C5`. |
| `--psl-action` | `#E55800` | Primary button fill, recommendation badge stroke |
| `--psl-action-hover` | `#D14F00` | Primary hover fill |
| `--psl-action-active` | `#B84400` | Primary pressed fill |
| `--psl-action-text` | `#FFFFFF` | Text on primary buttons |
| `--psl-brand-warm` | `#FF6F0C` | Wordmark and active-link gradient, shine accent |
| `--psl-brand-gold` | `#F39F28` | Same gradient, far stop |
| `--psl-action-secondary-border` | `#B8AFA3` | Ghost button border |
| `--psl-action-secondary-hover` | `#F4EFE7` | Ghost hover fill |
| `--psl-action-secondary-active` | `#EAE2D6` | Ghost pressed fill |
| `--psl-error` | `#A32A24` | Form errors |
| Testimonial card fill | `#EEE9DD` | Not a token. Use this for review cards. |
| Hero eyebrow | `#978D81` | Only the hero kicker |
| Language chip border | `#E5D9C9` | Nav language control |
| Active language fill | `#F4EDE3` at 67% | `aria-pressed="true"` |
| Footer body | `rgb(255 255 255 / 75%)` on `#2B2823` | Tagline |
| Illustration line | `#092707` | Brush drawings only. Near-black green, not a UI color. |

Brand gradient, used for the current nav label:

```css
linear-gradient(90deg, #e55800 0%, #ff6f0c 38%, #f39f28 100%)
```

Clip it to text. Do not paint large areas with it.

Primary button paint is a 0.5px dual rim, not a flat orange:

- Fill: `--psl-action` (hover and active use their own fills)
- Bottom stroke: transparent to `#D04370`
- Rim: `#FFE875` at -35% to `#C24B00` at 135%
- Clips: `padding-box, border-box, border-box`

Do not recolor the site green, beige-brown, or clinical white. Browns, ochres, and skin tones belong in photographs. Orange is for actions and the current location, not for body text on ivory.

## 4. Type

Loaded from Google Fonts: `Instrument Sans` 400 and 500, `Parkinsans` 300 and 400.

| Role | Family | Weight | Desktop ≥1200 | ≥768 | Phone | Line height | Tracking |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Page title (`.psl-page-title`, `.psl-display`) | Parkinsans | 400 | 56px | 44px | 36px | 60 / 48 / 40 | -0.02em |
| Section title (`.psl-title`) | Parkinsans | 400 | 40px | 32px | 28px | 44 / 36 / 32 | -0.02em |
| Card title | Parkinsans | 400 | 24px | 24px | 22px | 30 / 30 / 28 | -0.02em |
| Editorial quote | Parkinsans | 400 | `clamp(26px, 2.3vw, 40px)` | same | same | 1.15 | -0.02em |
| Hero wordmark | SVG | — | width `clamp(285px, 29vw, 412px)` | same | 278px | — | — |
| Hero eyebrow | Instrument Sans | 400 | `clamp(13px, 1.2vw, 18px)` | same | 13px | 1.3 | 0 |
| Lead | Instrument Sans | 400 | 18px | 18px | 18px | 28px | 0 |
| Body | Instrument Sans | 400 | 16px | 16px | 16px | 25px | 0 |
| Small | Instrument Sans | 400 | 14px | 14px | 14px | 21px | 0 |
| Button | Instrument Sans | 500 | 16px | 16px | 16px | 24px | 0, lowercase |
| Nav link | Instrument Sans | 400 (500 if current) | 14px | 13–14px | drawer 23px | — | 0 |
| Footer / legal label | Instrument Sans | 400 | 12px | 12px | 12px | — | uppercase |
| Eyebrow (`.psl-eyebrow`) | Instrument Sans | 400 | 12px | 12px | 12px | — | uppercase, 0.025em |

Headings are regular, not bold. One `h1` per page. Use `text-wrap: balance` on titles. Do not force line breaks with `<br>` except where the live component already uses a deliberate break (Meet Stephen’s title).

Body measure: about 50ch. Section intros on inner pages are centered and capped near 44–55ch. Feature copy stays near 42ch.

Fallbacks: Parkinsans → Times New Roman, Georgia. Instrument Sans → Arial, Helvetica.

## 5. Space, shape, motion

Spacing scale: 4, 8, 12, 16, 24, 32, 48, 64, 80, 96, 120.

Major section gap (`.psl-section`, `.psl-section--roomy`): 64px below 768px, 96px from 768px. The Meet Stephen block sits closer to the hero: 28–48px, not a full section gap.

| Radius | Value | Use |
| --- | --- | --- |
| `--psl-radius-media` | 34px, 27px below 700px | Photos, footer, booking panel, illustration wells |
| Session card | 32px | Duration cards only |
| Nav bar | 28px desktop, 25px phone | Bottom chrome |
| Testimonial card | 20px | Reviews |
| Language control | 16px | EN / ES |
| `--psl-radius-small` | 8px | Small overlays, fields |
| `--psl-radius-pill` | 999px | Buttons, badges |

Containers:

- Main: `min(67%, 1240px)`, class `.psl-container`
- Wide (footer, closing CTA): `min(73%, 1360px)`, class `.psl-container--wide`
- Below 992px: side gutters 32px (`width: calc(100% - 64px)`)
- Below 768px: side gutters 20px

Motion:

- UI color and opacity: 200ms, `cubic-bezier(.2, .7, .2, 1)`
- Card lift: 600ms, `cubic-bezier(.22, 1, .36, 1)`, translateY(-3px), shadow `0 10px 22px rgb(43 40 35 / 0.07)`
- Hover shine: 1.5px conic rim, white → `#FFE9A8` → `#FF6F0C`, 2.6s linear. Reduced motion replaces it with a solid warm stroke and no travel.
- Scroll breath (`.psl-breath`): one-shot blur and rise, 1s. Reduced motion shows the settled state immediately.
- Testimonial wall: columns drift on a ~48s loop, pause when a card is lit or focused. Reduced motion uses a static layout.
- Illustration trace: per-path, finished drawing if motion is reduced or JS is off.

No drop shadow on the page canvas, footer, or ordinary sections. Shadows are for floating objects: nav, overlapping portrait, map chip, lifted cards, gift-card stack.

## 6. Chrome

### Hero

Full first screen on ivory. Centered column, max about 1200px, side inset 32px.

Order: eyebrow “home massage studio” → wordmark SVG → feather-shaped window of the hero photo → rounded massage photograph.

The photograph is `min(100%, 940px)` wide, up to 1120px from 1600px, aspect about 1920/895, max-height `min(52vh, 540px)`, radius 34px, `object-position: 50% 36%`. On phones it is full width, height `clamp(300px, 43svh, 435px)`, radius 27px, `object-position: 51% 48%`.

The feather under the wordmark is the same photo, masked. Do not replace it with a flat illustration or a drop shadow.

Hero intro may hide the brand and photo until the first frame is ready. Fail open. Do not leave content at opacity 0.

### Bottom navigation

Fixed, centered, portaled to `document.body` so page layers cannot cover it. Class `.ph-nav.ph-nav--site`.

- Bottom: 24px + safe area (16px on phones)
- Width: `min(1080px, 100% - 64px)`, 1280px from 1600px. Phone: `calc(100% - 28px)`, max 470px
- Height: 76px bar, 68px on phones
- Glass: ivory at about 42% plus a -45° white sheen, `blur(48px) saturate(1.15)`, 1px white border at 55%, shadow `0 4px 16px rgb(43 40 35 / 0.1)`, radius 28px
- During the hero intro, drop the blur and use solid `#FBFAF5`
- Contents, desktop: wordmark (90px) · links · EN/ES · `book massage`
- Links: Instrument Sans 14px, `#595650`. Current page: weight 500, brand gradient clipped to the glyphs, no underline
- Language control: joined pair, 1px `#E5D9C9`, radius 16px, 13px. Pressed side `#F4EDE3`
- Phone: hide wordmark and links. Show EN/ES, a full-width book button, and a 48px menu. Drawer links are 23px, centered. Escape closes and returns focus. Close after navigation.
- Pages need bottom padding so the bar does not cover the footer: `76 + 24 + 16` plus safe area, or `68 + 16 + 16` on phones (`.psl--bottom-nav`)

### Footer

Wide ink panel, radius 34px, padding up to 56px, margin 24px from the CTA and from the viewport bottom (before nav clearance).

Left: white logo, tagline at 75% white, “Contact” in Parkinsans 24px, then email and address. Right: uppercase 12px links (About, Reviews, Prices, gifts & passes, Book, then the legal set). Hairline utility row for the legal links.

Do not put a giant faded wordmark under the footer. That belonged to the old template.

## 7. Homepage sequence

Build in this order. Retreats appears only when that feature is on.

1. Hero
2. Meet Stephen (`#stephen`). Copy left, portrait right. A smaller portrait overlaps the photo’s left edge with a 4px white ring. A review card hangs off the bottom of the photo, inset 24px, overlapping by about 2.75rem. Actions: primary `book massage`, ghost `learn more`.
3. Studio (`#studio`). Copy and video swap sides. Portrait video, about 9:16, max width 28rem, radius 34px. A square map chip sits on the bottom-right corner, 3px ivory border, hanging halfway out. Still strip and a short access note sit with the copy. Center the text column.
4. Reviews (`#reviews`). Three-column drifting wall inside the main column, height about `clamp(34rem, 78vh, 46rem)`, ivory fades at top and bottom. Cards are `#EEE9DD`, radius 20px, quote in Instrument Sans, person row with photo and flag.
5. Durations (`#durations`). Centered Parkinsans title, short centered support, three session cards.
6. Techniques. Centered title and support, then four illustration cards in one row.
7. Safety. Short centered statement. No icon grid on the live homepage.
8. FAQ. Centered title, single column of native-feeling rows, hairline `#D8CEC0`, plus that becomes minus.
9. Retreats entry, when enabled. Split feature, photo links through.
10. Booking CTA. Wide rounded video panel, dark green-black scrim, white Parkinsans title, primary button.
11. Footer.

Inner pages (About, Prices, Reviews, gift cards, legal) use `.psl-page`: centered titles, same tokens, same bottom nav and footer. They do not repeat the homepage hero.

## 8. Components

### Primary button (`.psl-button`, `.ph-book`)

Pill. Min height 48px. Padding 12px 24px. White Instrument Sans 500, 16/24, lowercase. Dual-rim paint from the tokens. Hover and active swap the fill only. Focus: 2px `#2B2823`, offset 3px. Disabled: 50% opacity, `not-allowed`.

### Ghost button (`.psl-button--ghost`)

Same size and lowercase label. Transparent fill, 1px `#B8AFA3`, ink text. Hover `#F4EFE7`. Active `#EAE2D6`.

### Text link (`.psl-textlink`)

Inherit color, 1px underline, 4px offset. Use for “Booking terms” and inline references, not for the main booking action.

### Session card

Surface `#F4EFE7`, 1px `#D8D0C5`, radius 32px, padding 24px. Three columns, two under 992px, one under 768px. Gap 16px.

Title is Parkinsans 24/30: `60 minutes / €45`. Description is 16/25 muted, 16px under the title. Ghost button pins to the bottom with 24px above it.

The recommended card (90 minutes) reserves a 31px badge row. Badge: lowercase Instrument Sans 500 14px, transparent, 1px `#E55800`, pill, padding 4px 12px. Copy is “my recommendation”. On phones, hide the empty badge row on the other cards so they do not carry a blank gap.

Hover lifts the card and plays the warm rim. A soft wash may sit behind the content; keep type readable.

### Technique card

Four across on desktop. Panel uses the surface color and media radius. Centered brush drawing, aspect 360/260. Stroke `#092707`. Accent shape at 36% opacity. The drawing traces in when it enters view and is fully drawn with no JS. Click or keyboard flips the card to a short description on the same surface. Reduced motion fades between faces instead of rotating.

Do not redraw, auto-trace, or add detail to these paths.

### Testimonial card

Fill `#EEE9DD`, radius 20px, resting shadow `0 6px 12px rgb(31 44 34 / 0.1)`. Quote first, then the person. Real quote, real name, real photo. No invented star rows or outcome claims. Hover and keyboard light the warm rim and lift 3px.

### FAQ

One column under a centered title. Question is a real button or summary, min height about 60px, small type, ink color. Answer is muted body, no fixed height. Plus / minus indicator.

### Booking CTA

`.psl-cta.psl-cta--video` inside the wide container. Radius 34px, min height about 340px, padding 48px, centered. Scrim is a deep radial veil so the white title holds over bright footage. Title uses the page display size, max about 18ch. One primary button.

### Forms

Visible label, 44px field, 8px radius, ivory field, muted border. Error text uses `--psl-error` (on the footer, `#FFD0C9`). Do not show a success state the service did not return.

## 9. Photography and illustration

Use the studio’s own pictures: natural skin texture, daylight, hands at work, linen, wood, plants, the Old Town apartment. Crop tight when the subject is a person. Leave a quiet area only when type must sit on the image.

- Hero and feature crops are supplied per breakpoint. Do not reuse one `object-position` for desktop and phone.
- Portraits that overlap other objects get a 3–4px ivory or white ring and a soft shadow.
- Decorative crops get empty alt text. Meaningful photos get a short description.
- Hero media loads eagerly. Everything below the fold is lazy, with a blur-up where the component already does that.
- No glossy skin, pink filters, blue clinical stock, marble spas, or generic vector people as the main art.

Illustrations are a second voice: a few tapered brush lines, one soft accent, lots of the panel showing through. They never replace photography in the hero, studio, or reviews.

## 10. Voice

- First person: “I adapt…”, “Welcome to my home studio.”
- Name the place: Valencia Old Town, a walk from the Central Market, home studio, stairs, no lift.
- Duration is the product. A session is 60, 90, or 120 minutes. Technique is optional.
- Buttons are short and lowercase: `book massage`, `book 90 minutes`, `learn more`.
- Headings are sentences, not labels. “Where do you want to start?”
- Prices say the tax is included and the figure is the total.
- No medical claims, no “healing”, no guaranteed outcomes, no invented review counts.

English and Spanish are both first-class. The language control is EN / ES in the nav. Do not add a third language in the chrome.

## 11. Prices

Read `src/config/pricing.ts`. Do not type amounts by hand in a new component.

Live catalogue:

| Session | Price | Notes |
| --- | --- | --- |
| 60 min | €45 | Full body at a steady pace, or a few areas |
| 90 min | €65 | Recommended. Mark with “my recommendation” |
| 120 min | €85 | Unhurried full body and focused work |

Voucher cards apply to 60 and 90 minutes only:

| Card | Discount | 60 min total / each | 90 min total / each | Validity |
| --- | --- | --- | --- | --- |
| 5 sessions | 10% | €202.50 / €40.50 | €292.50 / €58.50 | 3 months from the first session |
| 10 sessions | 15% | €382.50 / €38.25 | €552.50 / €55.25 | 6 months from the first session |

The first session is within 30 days of issue. Amounts are tax-inclusive totals. There is no 30-minute session.

## 12. Pages

| Route | Role |
| --- | --- |
| `/` | Homepage sequence above |
| `/about` | Centered page title, portrait plus Stephen’s copy |
| `/pricing` | Same three session cards, then the voucher invitation |
| `/reviews` | The review set, same cards |
| `/member-card` | Gift card and passes. Scoped to `.psl-gift`. Buttons on this page are not forced to lowercase. |
| `/book` | Booking. Opens from the nav and every primary button. |
| `/retreats` | Only when the feature flag is on. Photo cluster, ivory page, same type. |
| `/aviso-legal`, `/privacidad`, `/cookies`, `/condiciones-reserva`, `/condiciones-bonos` | Legal. Left-aligned reading measure, not a marketing hero. |

## 13. Do not

- Recolor the site to the old forest / lime template (`#082707`, `#1F2C22`, `#D7E58E`).
- Use bold sans display type, purple gradients, glass cards across the page, or a SaaS hero.
- Put orange behind paragraphs or paint the canvas anything but `#FBFAF5`.
- Add a top header. Navigation lives in the bottom bar.
- Invent prices, durations, star ratings, client counts, or medical benefits.
- Replace the wordmark or feather with a typeset “pluma”.
- Redraw the four massage illustrations.
- Hide content until hover, or leave it faded after load.
- Enable dark mode.

## 14. Accessibility

- Text on ivory uses `#2B2823` or `#595650`. Large Parkinsans at 400 still needs to stay near 3:1; body needs 4.5:1. `#595650` on `#FBFAF5` is the muted pair — do not lighten it.
- White button label on `#E55800` is the primary pair. Do not put `#E55800` text on ivory for sentences.
- White type on photos needs the existing scrim. Check the actual frame.
- Focus stays visible on ivory, orange, ink, and photography. Buttons: 2px ink outline, 3px offset. General controls: 3px `--psl-focus` with a 4px ivory ring.
- Targets are at least 44×44, buttons 48px tall.
- Support keyboard, 200% zoom, and 320px width without a horizontal page scroll. The bottom nav is `position: fixed` and must not cause that scroll.
- `prefers-reduced-motion`: no trace, no wall drift, no breath blur, no card travel, no shine spin.

## 15. Check before finishing

- 1440, 1024, 768, and 390 widths.
- Ivory page, ink type, orange only on actions and the current nav item.
- Bottom bar clears the footer and stays tappable.
- Session cards match 60 / 90 / 120, with the badge only on 90.
- New photos use the media radius and a real alt decision.
- Reduced motion and keyboard focus still show every section.
