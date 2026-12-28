import { testimonials } from "../content/testimonials.ts";

// Origin and quadratic control point in the Natural Earth map's 1000 × 480 viewBox.
export const countries = [
  ["argentina", "🇦🇷", 334, 389, 361, 177],
  ["belgium", "🇧🇪", 511, 123, 500, 127],
  ["china", "🇨🇳", 773, 172, 615, 56],
  ["croatia", "🇭🇷", 540, 141, 514, 133],
  ["france", "🇫🇷", 505, 138, 499, 140],
  ["india", "🇮🇳", 707, 212, 584, 104],
  ["morocco", "🇲🇦", 482, 184, 486, 160],
  ["spain", "🇪🇸", 485, 156, 490, 152],
  ["unitedStates", "🇺🇸", 242, 163, 314, 58],
] as const;

export type Country = typeof countries[number][0];

export function reviewsFor(country: Country) {
  return testimonials.filter(({ countriesKey: key }) =>
    key === country ||
    (key === "catalonia" && country === "spain") ||
    (key === "unitedStatesIndia" && (country === "unitedStates" || country === "india"))
  );
}
