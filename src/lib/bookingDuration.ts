const BOOKABLE_MINUTES = [60, 90, 120] as const;

export type ConfirmedDuration = (typeof BOOKABLE_MINUTES)[number];

/** Infer a confirmed session length from Cal.com start and end timestamps. */
export function durationFromRange(
  startTime?: string,
  endTime?: string,
): ConfirmedDuration | undefined {
  if (!startTime || !endTime) return undefined;
  const start = Date.parse(startTime);
  const end = Date.parse(endTime);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) {
    return undefined;
  }
  const minutes = Math.round((end - start) / 60000);
  return BOOKABLE_MINUTES.find((duration) => duration === minutes);
}
