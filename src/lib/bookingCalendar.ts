export const bookingTimezone = "Europe/Madrid";
export const bookingLocales = { en: "en-GB", es: "es-ES" } as const;

export function madridDay(instant: Date | string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: bookingTimezone, year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(new Date(instant));
  const part = (type: string) => parts.find((value) => value.type === type)?.value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}

export function shiftMonth(month: string, offset: number): string {
  const [year, value] = month.split("-").map(Number);
  return new Date(Date.UTC(year, value - 1 + offset, 1)).toISOString().slice(0, 7);
}

export function monthGrid(month: string): Array<string | null> {
  const [year, value] = month.split("-").map(Number);
  const first = new Date(Date.UTC(year, value - 1, 1));
  const leading = (first.getUTCDay() + 6) % 7;
  const days = new Date(Date.UTC(year, value, 0)).getUTCDate();
  return Array.from({ length: Math.ceil((leading + days) / 7) * 7 }, (_, index) => {
    const day = index - leading + 1;
    return day >= 1 && day <= days ? `${month}-${String(day).padStart(2, "0")}` : null;
  });
}

export function groupBookingSlots(times: string[]): Map<string, string[]> {
  const groups = new Map<string, string[]>();
  for (const time of [...new Set(times)].sort()) {
    if (!Number.isFinite(Date.parse(time))) continue;
    const day = madridDay(time);
    groups.set(day, [...(groups.get(day) ?? []), time]);
  }
  return groups;
}
