import { nativeBookingEndpoint } from "../config/nativeBooking";
import type { PricingDuration } from "../config/pricing";
import type { Language } from "../i18n/translations";

export type BookingSubmission = {
  id: string;
  duration: PricingDuration;
  start: string;
  name: string;
  email: string;
  phone: string;
  notes: string;
  useBono: boolean;
  language: Language;
};

export type BookingReceipt = Pick<BookingSubmission, "id" | "start" | "duration" | "useBono" | "language">;

export type BookingResult =
  | { state: "confirmed"; start: string; duration: PricingDuration; useBono: boolean }
  | { state: "checking" | "slot_unavailable" | "not_found" }
  | { error: string };

async function call(action: "slots" | "book" | "status", body: object, signal?: AbortSignal): Promise<unknown> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 30000);
  const abort = () => controller.abort();
  signal?.addEventListener("abort", abort, { once: true });
  try {
    if (signal?.aborted) controller.abort();
    const response = await fetch(`${nativeBookingEndpoint}/${action}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: controller.signal,
      credentials: "omit",
    });
    const data: unknown = await response.json();
    if (!data || typeof data !== "object") throw new Error("unavailable");
    if (action === "slots" && !response.ok) throw new Error("unavailable");
    return data;
  } finally {
    window.clearTimeout(timer);
    signal?.removeEventListener("abort", abort);
  }
}

export async function fetchBookingSlots(duration: PricingDuration, month: string, signal: AbortSignal): Promise<string[]> {
  const result = await call("slots", { duration, month }, signal);
  if (!result || typeof result !== "object" || !("times" in result) || !Array.isArray(result.times)) throw new Error("unavailable");
  return result.times.filter((time): time is string => typeof time === "string" && Number.isFinite(Date.parse(time)));
}

function parseBookingResult(result: unknown, input: BookingReceipt): BookingResult {
  if (result && typeof result === "object" && "state" in result) {
    if (result.state === "confirmed" && "start" in result && "duration" in result && "useBono" in result && result.start === input.start && result.duration === input.duration && result.useBono === input.useBono) {
      return { state: "confirmed", start: input.start, duration: input.duration, useBono: input.useBono };
    }
    if (result.state === "checking" || result.state === "slot_unavailable" || result.state === "not_found") return { state: result.state };
  }
  if (result && typeof result === "object" && "error" in result && typeof result.error === "string") return { error: result.error };
  return { state: "checking" };
}

export async function submitPublicBooking(input: BookingSubmission): Promise<BookingResult> {
  return parseBookingResult(await call("book", input), input);
}

export async function checkPublicBooking(input: BookingReceipt): Promise<BookingResult> {
  return parseBookingResult(await call("status", { id: input.id }), input);
}

const pendingKey = "pluma-public-booking-pending";
export type PendingBooking = BookingReceipt & { created: number };

export function readPendingBooking(): PendingBooking | undefined {
  try {
    const stored = JSON.parse(sessionStorage.getItem(pendingKey) || "null");
    if (stored && typeof stored.id === "string" && typeof stored.start === "string" && Number.isFinite(Date.parse(stored.start)) &&
      [60, 90, 120].includes(stored.duration) && typeof stored.useBono === "boolean" && ["en", "es"].includes(stored.language) &&
      typeof stored.created === "number" && Date.now() - stored.created < 86400000) return stored;
    sessionStorage.removeItem(pendingKey);
  } catch { /* Storage is optional. */ }
  return undefined;
}

export function rememberPendingBooking(input: BookingSubmission): PendingBooking {
  const stored = { id: input.id, duration: input.duration, start: input.start, useBono: input.useBono, language: input.language, created: Date.now() };
  try { sessionStorage.setItem(pendingKey, JSON.stringify(stored)); } catch { /* Storage is optional. */ }
  return stored;
}

export function clearPendingBooking(): void {
  try { sessionStorage.removeItem(pendingKey); } catch { /* Storage is optional. */ }
}
