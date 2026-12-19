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

async function call(action: "slots" | "book" | "status" | "manage" | "manage-slots" | "manage-move" | "manage-cancel" | "manage-link", body: object, signal?: AbortSignal): Promise<unknown> {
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

export type AppointmentView = {
  state: "scheduled" | "cancelled" | "completed" | "no_show" | "checking";
  operation?: "move" | "cancel";
  duration: PricingDuration;
  start: string;
  revision: number;
  payment: string;
  language: "en" | "es" | "both";
  canMove: boolean;
  canCancel: boolean;
  lateBono: boolean;
};

export async function getAppointment(token: string): Promise<AppointmentView> {
  const data = await call("manage", { token });
  if (!data || typeof data !== "object" || !("state" in data) || !("start" in data) || !("revision" in data) || !("duration" in data) || ![60,90,120].includes(Number(data.duration))) throw new Error("appointment");
  return data as AppointmentView;
}

export async function getAppointmentSlots(token: string, month: string, signal: AbortSignal): Promise<string[]> {
  const data = await call("manage-slots", { token, month }, signal);
  if (!data || typeof data !== "object" || !("times" in data) || !Array.isArray(data.times)) throw new Error("unavailable");
  return data.times.filter((v): v is string => typeof v === "string" && Number.isFinite(Date.parse(v)));
}

export async function changeAppointment(token: string, action: "move" | "cancel", revision: number, start?: string): Promise<string> {
  const data = await call(action === "move" ? "manage-move" : "manage-cancel", { token, revision, start, confirm: true });
  if (data && typeof data === "object" && "state" in data && typeof data.state === "string") return data.state;
  if (data && typeof data === "object" && "error" in data && typeof data.error === "string") return data.error;
  return "checking";
}

export async function getManagementLink(id: string): Promise<{url?: string;mailEnabled?:boolean}> {
  const data = await call("manage-link", { id });
  if (!data || typeof data !== "object") return {};
  const mailEnabled="mailEnabled" in data&&data.mailEnabled===true;
  const url="url" in data&&typeof data.url==="string"&&/^https:\/\/pluma\.life\/book\/#manage=[a-f0-9.-]+$/.test(data.url)?data.url:undefined;
  return {url,mailEnabled};
}
