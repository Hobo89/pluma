import { madridDay } from "../lib/bookingCalendar";
import type { PricingDuration } from "../config/pricing";
import type {
  BookingReceipt,
  BookingResult,
  BookingSubmission,
  PendingBooking,
} from "../lib/nativeBookingApi";

type Scenario = "normal" | "unavailable" | "empty" | "error" | "phone" | "checking";
let scenario: Scenario = "normal";
let pending: PendingBooking | undefined;

export function configureScenario(next: Scenario) {
  scenario = next;
  pending = undefined;
}

export async function fetchBookingSlots(
  duration: PricingDuration,
  month: string,
  signal: AbortSignal,
): Promise<string[]> {
  signal.throwIfAborted();
  await new Promise<void>((resolve, reject) => {
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", cancel);
      resolve();
    }, 350);
    function cancel() {
      clearTimeout(timer);
      reject(signal.reason);
    }
    signal.addEventListener("abort", cancel, { once: true });
  });
  signal.throwIfAborted();
  if (scenario === "error") {
    scenario = "normal";
    throw new Error("Synthetic availability failure");
  }
  if (scenario === "empty") return [];

  const now = Date.now();
  const today = Date.parse(`${madridDay(new Date(now))}T12:00:00Z`);
  const times: string[] = [];
  for (let offset = 0; offset < 30; offset++) {
    const day = new Date(today + offset * 86_400_000).toISOString().slice(0, 10);
    if (!day.startsWith(month)) continue;
    for (const hour of [9, 12, 16, 18]) {
      if (hour === 18 && duration === 120) continue;
      const time = `${day}T${String(hour).padStart(2, "0")}:00:00.000Z`;
      if (Date.parse(time) > now) times.push(time);
    }
  }
  return times;
}

export function readPendingBooking() {
  return pending;
}

export function rememberPendingBooking(input: BookingSubmission): PendingBooking {
  const { id, duration, start, useBono, language } = input;
  pending = { id, duration, start, useBono, language, created: Date.now() };
  return pending;
}

export function clearPendingBooking() {
  pending = undefined;
}

export async function submitPublicBooking(input: BookingSubmission): Promise<BookingResult> {
  const outcome = scenario;
  scenario = "normal";
  await new Promise(resolve => setTimeout(resolve, 600));
  if (outcome === "unavailable") return { state: "slot_unavailable" };
  if (outcome === "phone") return { error: "phone" };
  if (outcome === "checking") return { state: "checking" };
  return checkPublicBooking(input);
}

export async function checkPublicBooking(input: BookingReceipt): Promise<BookingResult> {
  const { start, duration, useBono } = input;
  return { state: "confirmed", start, duration, useBono };
}

export async function getManagementLink() {
  return { mailEnabled: false };
}
