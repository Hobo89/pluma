import type { PricingDuration } from "./pricing";

/**
 * Cal.com booking links.
 *
 * Public event: https://cal.com/pluma-massage-studio/60m-massage
 * One variable-duration event for 60, 90 and 120 minutes. Duration is
 * preselected with the `duration` query parameter.
 *
 * `VITE_CALCOM_LINK` may be the profile slug or the public event path.
 * `VITE_CALCOM_LINK_60` can override the public event. Older `_90` / `_120`
 * dedicated slugs are ignored because those routes now return 404.
 */

/** Profile slug. Generic booking uses the public event below. */
export const DEFAULT_CAL_LINK = "pluma-massage-studio";

/** Live public event that serves every bookable duration. */
export const DEFAULT_PUBLIC_EVENT = "pluma-massage-studio/60m-massage";

/** Accept a slug or a full cal.com URL; the embed wants the path only. */
function calSlug(value: string | undefined): string {
  if (!value) return "";
  return value
    .trim()
    .replace(/^https?:\/\/(?:www\.)?cal\.com\//i, "")
    .replace(/^\/+|\/+$/g, "");
}

function viteEnv(
  key: "VITE_CALCOM_LINK" | "VITE_CALCOM_LINK_60" | "VITE_PLUMA_FLEX_REGULAR",
): string | undefined {
  try {
    if (key === "VITE_CALCOM_LINK") return import.meta.env.VITE_CALCOM_LINK;
    if (key === "VITE_CALCOM_LINK_60") return import.meta.env.VITE_CALCOM_LINK_60;
    return import.meta.env.VITE_PLUMA_FLEX_REGULAR;
  } catch {
    return undefined;
  }
}

function publicEventLink(): string {
  const from60 = calSlug(viteEnv("VITE_CALCOM_LINK_60"));
  if (from60.includes("/")) return from60;

  const configured = calSlug(viteEnv("VITE_CALCOM_LINK"));
  if (configured.includes("/")) return configured;
  if (configured) return `${configured}/60m-massage`;
  return DEFAULT_PUBLIC_EVENT;
}

export const calLink =
  calSlug(viteEnv("VITE_CALCOM_LINK")) || DEFAULT_CAL_LINK;

export const calPublicEvent = publicEventLink();

/**
 * The live public event accepts `duration`. Kept for any caller that still
 * reads the old flag; routing no longer depends on it.
 */
export const calSupportsDurationParam = true;

export type CalTarget = {
  link: string;
  /** Extra query parameters verified against the live public event. */
  params: Record<string, string>;
  /** True when the requested duration is sent to the provider. */
  durationMatched: boolean;
};

export function calTargetFor(duration?: PricingDuration): CalTarget | null {
  const flexible = calSlug(viteEnv("VITE_PLUMA_FLEX_REGULAR"));
  if (flexible) {
    return {
      link: flexible,
      params: duration ? { duration: String(duration) } : {},
      durationMatched: !!duration,
    };
  }

  if (!calPublicEvent) return null;

  return {
    link: calPublicEvent,
    params: duration ? { duration: String(duration) } : {},
    durationMatched: Boolean(duration),
  };
}

export const calConfigured = calPublicEvent.length > 0;

/** Isolated namespace for the floating popup button (separate from the inline embed). */
export const calFloatingNamespace = "secret";

/**
 * Public URL for the "open the calendar directly" fallback.
 *
 * Duration is preserved. Cal.com currently chooses the booking-page language
 * from the visitor's browser; a documented locale query parameter is not
 * available, so this URL does not claim to force English or Spanish.
 */
export function calDirectUrl(target: CalTarget): string {
  const query = new URLSearchParams(target.params).toString();
  return `https://cal.com/${target.link}${query ? `?${query}` : ""}`;
}
