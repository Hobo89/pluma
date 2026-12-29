# pluma design system · Booking review

The website team owns this pilot on `codex/issue-59-design-system`. Review the booking page and the booking modal together. Both use `BookingWidget` with `VITE_PLUMA_NATIVE_BOOKING=true`. The current scope covers duration, time, details, session pass, confirmation and recovery.

## Adoption

| Audit family | Source | Use |
| --- | --- | --- |
| BrandTokens, TypographyRoles, LayoutAndMotionTokens | tokens.css | Scope the variables to `.pluma-system`. Use standard spacing for booking. Compact spacing is a catalogue option. |
| ActionButton | controls.tsx, controls.css | Use a primary button for the next step. Use secondary for restart and inverse on dark surfaces. |
| Field | controls.tsx, controls.css | Provide a visible label, native type and maximum length. Use rows for notes. |
| ChoiceControl | controls.tsx, controls.css | Use ChoiceGroup for a single duration and Check for an independent option. |
| PriceAndSessionOption, BookingDetailsAndSummary, StepFlow | ../components/NativeBooking.tsx | Keep pricing, pass eligibility and submission in the booking flow. |
| AppointmentCalendar | ../components/BookingCalendarPicker.tsx | Reuse the existing date and time picker. It also serves appointment management. |

The pilot replaces the booking duration buttons, detail fields, pass checkbox and primary actions. The catalogue shows the same controls with native HTML for vanilla consumers. The calendar exposes a named date group and loading state. The modal scrolls the focused field into view. The remaining audit families await separate review.

Use `--pluma-brand` for brand accents. The primary action uses `--pluma-action` and `--pluma-action-text`. Contrast against paper is 4.57:1 at rest, 5.72:1 on hover and 6.33:1 when pressed. Standard controls target 44px. Reduced motion sets transition duration to zero.

## React and vanilla

React imports the wrappers from `controls.tsx`, which loads the CSS. For example, `<ActionButton type="submit" isDisabled={!selectedTime}>continue</ActionButton>`.

Vanilla interfaces import `controls.css` and use native elements in a `.pluma-system` container. For example, `<button class="pluma-action" type="submit" disabled>continue</button>`. See the native form in `catalogue.tsx` for labels, radio groups and checkbox markup.

## Review locally

Run from the website worktree in the Pluma project. The browser check uses Playwright and axe-core from the Phase 2 pilot or local installation. Set `CHROME_EXECUTABLE` to override the default macOS Chrome path.

```sh
npm ci
npm test
node tests/design-system-review.mjs
node tests/design-system-browser.mjs
```

Open `../../../outputs/pluma-design-system-phase3/index.html`. Use sample contact details. The standalone build substitutes `booking-fixture.ts` for the network adapter and blocks connections and form navigation. Restart clears the in-memory booking. The website build uses the production adapter.

1. Choose a duration and time. Check the price, timezone, language switch and keyboard focus.
2. Enter sample details. Check required fields, pass eligibility and the confirmation summary.
3. Try No times, Load failure and Time taken. Retry the failed load and choose a new slot after a conflict. For Invalid phone, correct the number. For Unconfirmed booking, check the booking status.
4. Compare the React and native forms. Switch spacing and inspect computed values under Tokens.

Run the page and modal checks against the local production build. These checks serve files from dist and intercept all booking requests in offline Chrome.

```sh
VITE_PLUMA_NATIVE_BOOKING=true VITE_PLUMA_FLEX_REGULAR=pluma-massage-studio/60m-massage VITE_CALCOM_LINK=pluma-massage-studio VITE_CALCOM_LINK_60=pluma-massage-studio/60m-massage VITE_READY_RETREATS=true npm run build
node tests/design-system-browser.mjs --site
```

The release baseline is website commit `5247ed261f22e8dae2d767f7d61e5ead12c6d918`. It includes the live voucher controls. The booking and voucher HTML, JavaScript and CSS matched production byte for byte. The combined build adds 0.08 kB JavaScript and 0.01 kB CSS to the Vite gzip estimates.

Run `VOUCHER_BASELINE=../issue-60-voucher-details/dist node tests/voucher-details-browser.mjs` to compare both voucher paths against the live-matched build. Production release requires the main branch Pages workflow and separate approval.
