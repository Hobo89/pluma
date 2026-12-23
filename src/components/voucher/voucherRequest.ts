import type { Language } from "../../i18n/translations";

// Public endpoint and site key. All credentials and order writes live server-side.
const endpoint = "https://pluma-vouchers.pluma-life.workers.dev/api/vouchers";
const sitekey = "0x4AAAAAAG0oNL_WIXcCMQB3";
const referencePattern = /^PL-[A-F0-9]{20}$/;

export type VoucherRequest = {
  kind: "gift" | "self";
  count: number;
  minutes: number;
  cents: number;
  lang: Language;
  first: string;
  last: string;
  email: string;
  phone: string;
  language: "English" | "Español" | "Français";
  buyerLanguage: "en" | "es" | "fr";
  similarServiceEmail?: { notice: "pluma-similar-services-v1"; objected: boolean };
  words: string;
  colors: string[];
  design: string;
  recipient?: string;
  surname?: string;
  destination?: "buyer" | "direct";
  recipientEmail?: string;
  recipientPhone?: string;
  message?: string;
  gifters?: string;
  multiple?: "No" | "Yes";
  include?: "No" | "Yes";
  cc?: string;
  date?: string;
};

type FailureCode = "invalid" | "challenge" | "offline" | "retry" | "checking" | "changed";
export type VoucherResponse =
  | { ok: true; reference: string; buyerConfirmation?: "sent" | "queued" }
  | { ok: false; code: FailureCode; reference?: string; certainty: "not-created" | "not-attempted" | "unknown" };

export async function sendVoucherRequest(order: VoucherRequest, key: string, token: string): Promise<VoucherResponse> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 45000);
  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Idempotency-Key": key },
      body: JSON.stringify({ order, token }),
      credentials: "omit",
      signal: controller.signal,
    });
    const data = await response.json();
    const reference = typeof data.reference === "string" && referencePattern.test(data.reference) ? data.reference : undefined;
    if (response.ok && reference && ["sent", "queued"].includes(data.notification)) {
      const buyerConfirmation = data.buyerConfirmation === "sent" || data.buyerConfirmation === "queued" ? data.buyerConfirmation : undefined;
      return { ok: true, reference, buyerConfirmation };
    }
    if (data.editable === true && ["invalid", "retry"].includes(data.code)) {
      return { ok: false, code: data.code, reference, certainty: "not-created" };
    }
    if (["invalid", "challenge", "offline"].includes(data.code)) {
      return { ok: false, code: data.code, reference, certainty: "not-attempted" };
    }
    return { ok: false, code: data.code === "changed" ? "changed" : "checking", reference, certainty: "unknown" };
  } catch {
    return { ok: false, code: "checking", certainty: "unknown" };
  } finally {
    window.clearTimeout(timeout);
  }
}

type Turnstile = {
  render: (container: HTMLElement, options: {
    sitekey: string;
    action: string;
    language: Language;
    theme: "light";
    appearance: "interaction-only";
    size: "normal" | "compact";
    callback: (token: string) => void;
    "error-callback": () => void;
    "expired-callback": () => void;
    "timeout-callback": () => void;
  }) => string | undefined;
  remove: (widget: string) => void;
};

let scriptPromise: Promise<Turnstile> | undefined;
type TurnstileWindow = Window & {
  turnstile?: Turnstile;
  plumaVoucherTurnstileReady?: () => void;
};

export function loadVoucherChallenge(): Promise<Turnstile> {
  if (scriptPromise) return scriptPromise;
  scriptPromise = new Promise<Turnstile>((resolve, reject) => {
    const host = window as TurnstileWindow;
    const script = document.createElement("script");
    const cleanup = () => {
      window.clearTimeout(timeout);
      if (host.plumaVoucherTurnstileReady === ready) delete host.plumaVoucherTurnstileReady;
    };
    const failure = () => {
      cleanup();
      script.remove();
      reject(new Error("Verification unavailable"));
    };
    const ready = () => {
      const api = host.turnstile;
      if (!api) return failure();
      cleanup();
      resolve(api);
    };
    const timeout = window.setTimeout(failure, 12000);
    // The documented onload callback is compatible with async script loading.
    host.plumaVoucherTurnstileReady = ready;
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=plumaVoucherTurnstileReady";
    script.async = true;
    script.onerror = failure;
    document.head.append(script);
  }).catch((error) => {
    scriptPromise = undefined;
    throw error;
  });
  return scriptPromise;
}

export async function voucherChallenge(container: HTMLElement, language: Language): Promise<string> {
  const api = await loadVoucherChallenge();
  if (!container.isConnected) throw new Error("Verification cancelled");
  let widget: string | undefined;
  let timeout = 0;
  try {
    return await new Promise<string>((resolve, reject) => {
      const failure = () => reject(new Error("Verification unavailable"));
      timeout = window.setTimeout(failure, 120000);
      widget = api.render(container, {
        sitekey,
        action: "voucher_request",
        language,
        theme: "light",
        appearance: "interaction-only",
        size: container.clientWidth < 300 ? "compact" : "normal",
        callback: (token) => container.isConnected ? resolve(token) : failure(),
        "error-callback": failure,
        "expired-callback": failure,
        "timeout-callback": failure,
      });
      if (!widget) failure();
    });
  } finally {
    window.clearTimeout(timeout);
    if (widget) api.remove(widget);
  }
}
