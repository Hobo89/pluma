import { useEffect, useId, useRef, useState, type ReactNode, type RefObject } from "react";
import { Link } from "react-router-dom";
import { ActionButton, Check, Field as DetailsField } from "../../design-system/controls";
import {
  rateFor,
  voucherRateFor,
  type PricingDuration,
  type VoucherDuration,
  type VoucherSessions,
} from "../../config/pricing";
import { useLanguage } from "../../context/LanguageContext";
import type { Language } from "../../i18n/translations";
import { formatPercent, formatPrice } from "../../lib/money";
import { loadVoucherChallenge, sendVoucherRequest, voucherChallenge, type VoucherRequest, type VoucherResponse } from "./voucherRequest";

const DESIGNS = [
  "Fire Sea",
  "Palm Fire",
  "Tree Light",
  "Purple Flower",
  "Fiery Hill",
] as const;

const PALETTE = ["Red", "Orange", "Yellow", "Blue", "Purple", "Brown"] as const;
const PALETTE_ES = ["Rojo", "Naranja", "Amarillo", "Azul", "Morado", "Marrón"];

const WATER = "/pluma-hero/assets/hero-water-mobile.mp4";
const WATER_POSTER = "/pluma-hero/assets/hero-water-mobile-poster.jpg";
const TREES = "/pluma-hero/assets/hero-trees-mobile.mp4";
const TREES_POSTER = "/pluma-hero/assets/hero-trees-mobile-poster.jpg";

type Kind = "gift" | "self";
type Step = 0 | 1 | 2 | 3 | 4 | 5;

type Path = { count: number; minutes: number; design: number };
type EmailLanguage = VoucherRequest["language"];
const emailLocale = { English: "en", Español: "es", Français: "fr" } as const;

type FormState = {
  words: string;
  color0: string;
  color1: string;
  custom0: string;
  custom1: string;
  first: string;
  last: string;
  email: string;
  similarServiceObjected: boolean;
  phone: string;
  emailLanguage: EmailLanguage;
  buyerEmailLanguage: EmailLanguage;
  recipient: string;
  surname: string;
  destination: "buyer" | "direct";
  recipientEmail: string;
  recipientPhone: string;
  multiple: "No" | "Yes";
  gifters: string;
  include: "No" | "Yes";
  cc: string;
  message: string;
  date: string;
};

const EMPTY: FormState = {
  words: "",
  color0: "",
  color1: "",
  custom0: "",
  custom1: "",
  first: "",
  last: "",
  email: "",
  similarServiceObjected: false,
  phone: "",
  emailLanguage: "English",
  buyerEmailLanguage: "English",
  recipient: "",
  surname: "",
  destination: "buyer",
  recipientEmail: "",
  recipientPhone: "",
  multiple: "No",
  gifters: "",
  include: "No",
  cc: "",
  message: "",
  date: "",
};

function emptyForm(language: Language): FormState {
  const emailLanguage = language === "es" ? "Español" : "English";
  return { ...EMPTY, emailLanguage, buyerEmailLanguage: emailLanguage };
}

type RequestAttempt = { key: string; order: VoucherRequest; uncertain: boolean; reference?: string };
type Result = Extract<VoucherResponse, { ok: true }> | { ok: false; editable: boolean; invalid: boolean; reference?: string };

function cardSrc(index: number) {
  return `/vouchers/card${index}.webp`;
}

function quote(kind: Kind, count: number, minutes: number) {
  if (kind === "self" && count === 1) return null;
  if (count === 1) {
    if (minutes !== 60 && minutes !== 90 && minutes !== 120) return null;
    const cents = rateFor(minutes as PricingDuration).cents;
    return { cents, saved: 0, discount: 0 };
  }
  if ((count !== 5 && count !== 10) || (minutes !== 60 && minutes !== 90)) return null;
  const rate = voucherRateFor(count as VoucherSessions, minutes as VoucherDuration);
  return {
    cents: rate.totalCents,
    saved: rate.savingCents,
    discount: count === 5 ? 10 : 15,
  };
}

function tx(language: Language, en: string, es: string) {
  return language === "es" ? es : en;
}

function colorLabel(language: Language, value: string) {
  if (value === "custom") return tx(language, "Custom colour", "Otro color");
  const index = PALETTE.indexOf(value as (typeof PALETTE)[number]);
  if (index < 0) return value;
  return language === "es" ? PALETTE_ES[index] : PALETTE[index];
}

function resolvedColor(form: FormState, slot: 0 | 1) {
  const picked = slot === 0 ? form.color0 : form.color1;
  if (!picked) return "";
  if (picked === "custom") return (slot === 0 ? form.custom0 : form.custom1).trim();
  return picked;
}

export function VoucherFlow() {
  const { language } = useLanguage();
  const reduce = useRef(
    typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const headingRef = useRef<HTMLHeadingElement>(null);
  const giftVideo = useRef<HTMLVideoElement>(null);
  const selfVideo = useRef<HTMLVideoElement>(null);
  const challengeRef = useRef<HTMLDivElement>(null);
  const attemptRef = useRef<RequestAttempt | null>(null);
  const sendingRef = useRef(false);
  const whoLabel = useId();

  const [kind, setKind] = useState<Kind>("gift");
  const [giftPath, setGiftPath] = useState<Path>({ count: 1, minutes: 60, design: 0 });
  const [selfPath, setSelfPath] = useState<Path>({ count: 5, minutes: 60, design: 2 });
  const [step, setStep] = useState<Step>(0);
  const [returnToReview, setReturnToReview] = useState(false);
  const [playing, setPlaying] = useState(!reduce.current);
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [form, setForm] = useState<FormState>(() => emptyForm(language));

  const gift = kind === "gift";
  const path = gift ? giftPath : selfPath;
  const setPath = (next: Path) => (gift ? setGiftPath(next) : setSelfPath(next));
  const price = quote(kind, path.count, path.minutes);
  const sequence: Step[] = gift ? [1, 2, 3, 4] : [1, 2, 4];
  const t = (en: string, es: string) => tx(language, en, es);

  useEffect(() => {
    const video = gift ? giftVideo.current : selfVideo.current;
    if (!video) return;
    if (step !== 0 || !playing) {
      video.pause();
      return;
    }
    video.play().catch(() => setPlaying(false));
  }, [gift, playing, step]);

  useEffect(() => {
    if (step === 0) return;
    headingRef.current?.focus({ preventScroll: true });
    if (step === 5) {
      // The form can be scrolled far down when the response arrives. Present
      // the new screen from its top, including the status and heading.
      window.scrollTo({ top: 0, left: 0, behavior: "instant" });
      const frame = window.requestAnimationFrame(() => window.scrollTo({ top: 0, left: 0, behavior: "instant" }));
      return () => window.cancelAnimationFrame(frame);
    }
    const behavior = reduce.current ? "instant" : "smooth";
    window.scrollTo({ top: 0, left: 0, behavior });
  }, [step, result]);

  useEffect(() => {
    if (step === 4) void loadVoucherChallenge().catch(() => undefined);
  }, [step]);

  const chooseKind = (next: Kind) => {
    setKind(next);
    setError("");
    if (next === "self") {
      setSelfPath((current) =>
        current.count === 1 ? { ...current, count: 5, minutes: current.minutes === 120 ? 60 : current.minutes } : current,
      );
    }
  };

  const chooseCount = (count: number) => {
    const minutes = count > 1 && path.minutes === 120 ? 60 : path.minutes;
    setPath({ ...path, count, minutes });
  };

  const openStep = (next: Step, backToReview = false) => {
    if (sendingRef.current) return;
    setError("");
    setReturnToReview(backToReview);
    setStep(next);
  };

  const advance = () => {
    const problem = validate(step, form, gift, t);
    if (problem) {
      setError(problem);
      return;
    }
    setError("");
    if (returnToReview) {
      setReturnToReview(false);
      setStep(4);
      return;
    }
    const index = sequence.indexOf(step);
    const next = sequence[index + 1];
    if (next) setStep(next);
  };

  const retreat = () => {
    if (sendingRef.current) return;
    setError("");
    if (returnToReview) {
      setReturnToReview(false);
      setStep(4);
      return;
    }
    const index = sequence.indexOf(step);
    setStep(index <= 0 ? 0 : sequence[index - 1]);
  };

  const patch = (partial: Partial<FormState>) => setForm((current) => ({ ...current, ...partial }));

  const submitRequest = async () => {
    if (sendingRef.current || !price) return;
    if (!attemptRef.current) {
      for (const target of sequence) {
        const problem = validate(target, form, gift, t);
        if (problem) {
          setReturnToReview(true);
          setStep(target);
          setError(problem);
          return;
        }
      }
      attemptRef.current = {
        key: crypto.randomUUID(),
        order: requestPayload(kind, path, price.cents, form, language),
        uncertain: false,
      };
    }

    const attempt = attemptRef.current;
    sendingRef.current = true;
    setSending(true);
    try {
      if (!challengeRef.current) throw new Error("Verification unavailable");
      const token = await voucherChallenge(challengeRef.current, language);
      const response = await sendVoucherRequest(attempt.order, attempt.key, token);
      if (response.ok) {
        setResult(response);
        attemptRef.current = null;
        setForm(emptyForm(language));
      } else {
        attempt.uncertain = response.certainty === "unknown" || (attempt.uncertain && response.certainty === "not-attempted");
        attempt.reference = response.reference ?? attempt.reference;
        setResult({ ok: false, editable: !attempt.uncertain, invalid: response.code === "invalid", reference: attempt.reference });
      }
    } catch {
      setResult({ ok: false, editable: !attempt.uncertain, invalid: false, reference: attempt.reference });
    } finally {
      sendingRef.current = false;
      setSending(false);
      setStep(5);
    }
  };

  const reviewAgain = () => {
    attemptRef.current = null;
    setResult(null);
    openStep(4);
  };

  const startAgain = () => {
    attemptRef.current = null;
    setResult(null);
    setForm(emptyForm(language));
    openStep(0);
    window.scrollTo({ top: 0, behavior: reduce.current ? "instant" : "smooth" });
  };

  if (step === 5 && result && price) {
    return (
      <div className={`vflow${gift ? "" : " is-personal"}`}>
        <section className={`vflow-result${result.ok ? "" : " is-error"}`} aria-labelledby="voucher-result-heading" aria-busy={sending}>
          <div className="vflow-result-mark" aria-hidden="true">{result.ok ? "✓" : "!"}</div>
          <h1 id="voucher-result-heading" tabIndex={-1} ref={headingRef}>
            {result.ok
              ? gift ? t("Gift request received", "Solicitud de regalo recibida") : t("Pass request received", "Solicitud de bono recibida")
              : t("I couldn’t confirm your request", "No he podido confirmar tu solicitud")}
          </h1>
          <p className="vflow-result-intro">
            {result.ok
              ? gift
                ? t("Thank you for choosing pluma. I’ll be in touch within one business day to arrange payment and delivery.", "Gracias por elegir pluma. Te escribiré en un día laborable para organizar el pago y la entrega.")
                : t("Thank you for choosing pluma. I’ll be in touch within one business day to arrange payment and confirm your pass.", "Gracias por elegir pluma. Te escribiré en un día laborable para organizar el pago y confirmar tu bono.")
              : result.invalid && result.editable
                ? t("Your details are still here. Please review them and try again.", "Tus datos siguen aquí. Revísalos y vuelve a intentarlo.")
                : t("Your details are still here. Please try again.", "Tus datos siguen aquí. Vuelve a intentarlo.")}
          </p>
          {result.ok && result.buyerConfirmation ? (
            <p className="vflow-result-email">
              {result.buyerConfirmation === "sent"
                ? t("A confirmation email with your reference has been sent.", "Te he enviado un correo de confirmación con tu referencia.")
                : t("A confirmation email with your reference is on its way.", "Recibirás un correo de confirmación con tu referencia.")}
            </p>
          ) : null}
          {result.ok || result.reference ? (
            <div className="vflow-result-summary">
              <img src={cardSrc(path.design)} alt="" />
              <div>
                <strong>{gift ? t("Massage gift", "Regalo de masaje") : t("Massage pass", "Bono de masaje")}</strong>
                <span>{path.count} × {path.minutes} {t("minutes", "minutos")}</span>
                {result.reference ? <small>{t("Reference", "Referencia")} · {result.reference}</small> : null}
              </div>
              <strong className="vflow-result-price">{formatPrice(price.cents, language)}</strong>
            </div>
          ) : null}
          <p className="vflow-result-payment">{t("No payment has been taken.", "Aún no se ha realizado ningún cobro.")}</p>
          {result.ok ? (
            <div className="vflow-result-actions">
              <button className="vflow-cta" type="button" onClick={startAgain}>
                {t("Back to gifts & passes", "Volver a regalos y bonos")}
              </button>
              {gift ? <Link className="vflow-secondary" to="/book">{t("Book a massage for myself", "Reservar un masaje para mí")}</Link> : null}
            </div>
          ) : (
            <>
              <div className="vflow-challenge" ref={challengeRef} />
              <div className="vflow-result-actions">
                <button className="vflow-cta" type="button" onClick={() => void submitRequest()} disabled={sending}>
                  {sending ? t("Sending request…", "Enviando solicitud…") : t("Try again", "Volver a intentar")}
                </button>
                {result.editable ? (
                  <button className="vflow-secondary" type="button" onClick={reviewAgain} disabled={sending}>
                    {t("Review my details", "Revisar mis datos")}
                  </button>
                ) : null}
              </div>
            </>
          )}
          <p className="vflow-result-contact">
            {result.ok ? t("Need to make a change?", "¿Necesitas hacer algún cambio?") : t("Still having trouble?", "¿Sigue fallando?")}{" "}
            <a href="mailto:stephen@pluma.life">{t("Email me", "Escríbeme")}</a>.
          </p>
        </section>
      </div>
    );
  }

  if (step === 0) {
    const counts = gift ? [1, 5, 10] : [5, 10];
    const minutes = path.count === 1 ? [60, 90, 120] : [60, 90];
    return (
      <div className={`vflow${gift ? "" : " is-personal"}`}>
        <section className="vflow-home" aria-labelledby="voucher-heading">
          <Scene
            giftVideo={giftVideo}
            selfVideo={selfVideo}
            playing={playing}
            onToggle={() => setPlaying((value) => !value)}
            pauseLabel={playing ? t("Pause motion", "Pausar el movimiento") : t("Play motion", "Reanudar el movimiento")}
          >
            <div className="vflow-tabs" role="group" aria-labelledby={whoLabel}>
              <span id={whoLabel} className="vflow-sr">
                {t("Who is it for?", "¿Para quién es?")}
              </span>
              <button type="button" aria-pressed={gift} onClick={() => chooseKind("gift")}>
                {t("It’s a gift", "Es un regalo")}
              </button>
              <button type="button" aria-pressed={!gift} onClick={() => chooseKind("self")}>
                {t("For me", "Para mí")}
              </button>
            </div>
          </Scene>
          <div className="vflow-copy" id="voucher-intro">
            <h1 id="voucher-heading">{gift ? t("Request a massage gift", "Solicita un masaje de regalo") : t("Request a session pass", "Solicita un bono")}</h1>
            {gift ? (
              <>
                <p>{t("Request a massage gift or a session pass. No payment now. I’ll email you within one business day.", "Solicita un masaje de regalo o un bono. No hay pago ahora. Te escribiré en un día laborable.")}</p>
                <p>{t("Single sessions from €45. Five- and ten-session passes are available for 60 and 90 minutes.", "Las sesiones sueltas empiezan en 45 €. Hay bonos de cinco y diez sesiones para 60 y 90 minutos.")}</p>
              </>
            ) : (
              <>
                <p>
                  {t(
                    "Request a massage gift or a session pass. No payment now. I’ll email you within one business day.",
                    "Solicita un masaje de regalo o un bono. No hay pago ahora. Te escribiré en un día laborable.",
                  )}
                </p>
                <p>{t("Single sessions from €45. Five- and ten-session passes are available for 60 and 90 minutes.", "Las sesiones sueltas empiezan en 45 €. Hay bonos de cinco y diez sesiones para 60 y 90 minutos.")}</p>
              </>
            )}
          </div>
          <div className="vflow-rates">
            <fieldset>
              <legend>
                {t("Sessions", "Sesiones")}
                {price && price.discount > 0 ? ` · ${formatPercent(price.discount, language)} ${t("off", "de descuento")}` : ""}
              </legend>
              <div className="vflow-choices">
                {counts.map((count) => (
                  <label className="vflow-opt" key={count}>
                    <input
                      type="radio"
                      name="sessions"
                      checked={path.count === count}
                      onChange={() => chooseCount(count)}
                    />
                    {count}
                  </label>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend>{t("Duration", "Duración")}</legend>
              <div className="vflow-choices">
                {minutes.map((value) => (
                  <label className="vflow-opt" key={value}>
                    <input
                      type="radio"
                      name="minutes"
                      checked={path.minutes === value}
                      onChange={() => setPath({ ...path, minutes: value })}
                    />
                    {value} {t("minutes", "minutos")}
                  </label>
                ))}
              </div>
            </fieldset>
            {price ? (
              <p className="vflow-total" aria-live="polite">
                <span>
                  {path.count} × {path.minutes} {t("minutes", "minutos")}
                  {price.saved > 0 ? ` · ${t("You save", "Ahorras")} ${formatPrice(price.saved, language)}` : ""}
                </span>
                <strong>{formatPrice(price.cents, language)}</strong>
              </p>
            ) : null}
            <button
              className="vflow-cta"
              type="button"
              onClick={() => (returnToReview ? openStep(4) : openStep(1))}
            >
              {returnToReview
                ? t("Save changes", "Guardar cambios")
                : `${gift ? t("Personalize their gift", "Personalizar su regalo") : t("Personalize my pass", "Personalizar mi bono")} →`}
            </button>
            <p className="vflow-note">
              {t(
                "No payment now. I’ll email you within one business day.",
                "No pagas ahora. Te escribiré en un día laborable.",
              )}
            </p>
            <p className="vflow-terms">
              {price && price.saved > 0
                ? t(
                    `First visit within 30 days of issue. Valid for ${path.count === 5 ? 3 : 6} months from that visit.`,
                    `Primera visita en los 30 días siguientes a la emisión. Válido durante ${path.count === 5 ? 3 : 6} meses desde esa visita.`,
                  )
                : t(
                    "Stephen will confirm validity before payment.",
                    "Stephen confirmará la validez antes del pago.",
                  )}
            </p>
            <p className="vflow-terms">
              <Link to="/condiciones-bonos">{t("Voucher terms", "Condiciones de los bonos")}</Link>
              {" · "}
              <Link to="/privacidad">{t("Privacy", "Privacidad")}</Link>
            </p>
          </div>
        </section>
      </div>
    );
  }

  const place = sequence.indexOf(step) + 1;
  const heading =
    step === 1
      ? t("Choose a design", "Elige un diseño")
      : step === 2
        ? t("Your details", "Tus datos")
        : step === 3
          ? t("Gift delivery", "Entrega del regalo")
          : t("Review your request", "Revisa tu solicitud");

  return (
    <div className={`vflow${gift ? "" : " is-personal"}`}>
      <div className="vflow-flow">
        <aside className="vflow-side">
          <img src={cardSrc(path.design)} alt={DESIGNS[path.design]} />
          <span>{gift ? t("Gift", "Regalo") : t("My pass", "Mi bono")}</span>
          {price ? <span>{formatPrice(price.cents, language)}</span> : null}
        </aside>
        <form
          className={step === 2 ? "vflow-form pluma-system" : "vflow-form"}
          aria-busy={sending}
          onSubmit={(event) => {
            event.preventDefault();
            if (step === 4) {
              void submitRequest();
              return;
            }
            advance();
          }}
        >
          <div className="vflow-top">
            <button className="vflow-back" type="button" onClick={retreat} disabled={sending}>
              {t("Back", "Atrás")}
            </button>
            <span>
              {place} / {sequence.length}
            </span>
          </div>
          <h2 className="vflow-heading" id="voucher-step" tabIndex={-1} ref={headingRef}>
            {heading}
          </h2>
          {step === 1 ? (
            <DesignStep
              language={language}
              gift={gift}
              path={path}
              form={form}
              onDesign={(design) => setPath({ ...path, design })}
              onChange={patch}
              t={t}
            />
          ) : null}
          {step === 2 ? <DetailsStep form={form} onChange={patch} gift={gift} t={t} /> : null}
          {step === 3 ? <DeliveryStep form={form} onChange={patch} t={t} /> : null}
          {step === 4 && price ? (
            <Review
              language={language}
              kind={kind}
              path={path}
              price={price}
              form={form}
              onEdit={(target) => openStep(target, true)}
              disabled={sending}
              t={t}
            />
          ) : null}
          <p className="vflow-error" role="alert">
            {error}
          </p>
          {step === 4 ? (
            <>
              <div className="vflow-challenge" ref={challengeRef} />
              <button className="vflow-cta" type="submit" disabled={sending}>
                {sending ? t("Sending request…", "Enviando solicitud…") : gift ? t("Send gift request", "Enviar solicitud de regalo") : t("Send pass request", "Enviar solicitud de bono")}
              </button>
            </>
          ) : step === 2 ? (
            <ActionButton type="submit">
              {returnToReview ? t("Save changes", "Guardar cambios") : t("Continue", "Continuar")}
              {returnToReview ? "" : " →"}
            </ActionButton>
          ) : (
            <button className="vflow-cta" type="submit">
              {returnToReview ? t("Save changes", "Guardar cambios") : t("Continue", "Continuar")}
              {returnToReview ? "" : " →"}
            </button>
          )}
        </form>
      </div>
    </div>
  );
}

function Scene({
  giftVideo,
  selfVideo,
  playing,
  onToggle,
  pauseLabel,
  children,
}: {
  giftVideo: RefObject<HTMLVideoElement | null>;
  selfVideo: RefObject<HTMLVideoElement | null>;
  playing: boolean;
  onToggle: () => void;
  pauseLabel: string;
  children?: ReactNode;
}) {
  return (
    <div className="vflow-scene">
      <video className="is-self" ref={selfVideo} muted playsInline loop preload="none" poster={TREES_POSTER} src={TREES} />
      <video className="is-gift" ref={giftVideo} muted playsInline loop preload="none" poster={WATER_POSTER} src={WATER} />
      <div className="vflow-cards is-gift">
        <img className="vflow-card" src={cardSrc(4)} alt="" />
        <img className="vflow-card" src={cardSrc(3)} alt="" />
        <img className="vflow-card" src={cardSrc(0)} alt="" />
      </div>
      <div className="vflow-cards is-self">
        <img className="vflow-card" src={cardSrc(1)} alt="" />
        <img className="vflow-card" src={cardSrc(2)} alt="" />
      </div>
      {children}
      <button className="vflow-pause" type="button" aria-label={pauseLabel} onClick={onToggle}>
        {playing ? (
          <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
            <path d="M4 3h3v10H4zm5 0h3v10H9z" />
          </svg>
        ) : (
          <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
            <path d="M5 3.5v9l8-4.5z" />
          </svg>
        )}
      </button>
    </div>
  );
}

function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="vflow-field">
      {label}
      {children}
    </label>
  );
}

function DesignStep({
  language,
  gift,
  path,
  form,
  onDesign,
  onChange,
  t,
}: {
  language: Language;
  gift: boolean;
  path: Path;
  form: FormState;
  onDesign: (design: number) => void;
  onChange: (partial: Partial<FormState>) => void;
  t: (en: string, es: string) => string;
}) {
  return (
    <>
      <img className="vflow-sample" src={cardSrc(path.design)} alt={DESIGNS[path.design]} />
      <div className="vflow-designs">
        {DESIGNS.map((name, index) => (
          <button key={name} type="button" aria-pressed={path.design === index} aria-label={name} onClick={() => onDesign(index)}>
            <img src={cardSrc(index)} alt="" />
          </button>
        ))}
      </div>
      <p className="vflow-caption" role="status">
        <span>{DESIGNS[path.design]}</span>
        <span>
          {path.design + 1} / {DESIGNS.length}
        </span>
      </p>
      <Field label={gift ? t("What do they love?", "¿Qué le gusta?") : t("What do you love?", "¿Qué te gusta?")}>
        <input value={form.words} maxLength={240} onChange={(event) => onChange({ words: event.target.value })} />
      </Field>
      <p className="vflow-hint">
        {t(
          "Add one or more words, separated by commas. Try sea, citrus, sun.",
          "Escribe una o más palabras separadas por comas. Por ejemplo, mar, azahar, sol.",
        )}
      </p>
      <h3 className="vflow-sub">{t("Colours (optional)", "Colores (opcional)")}</h3>
      <div className="vflow-pair">
        <ColorSelect language={language} label={t("First colour", "Primer color")} value={form.color0} onChange={(color0) => onChange({ color0 })} />
        <ColorSelect language={language} label={t("Second colour", "Segundo color")} value={form.color1} onChange={(color1) => onChange({ color1 })} />
      </div>
      {form.color0 === "custom" ? (
        <Field label={t("Custom colour or hex code", "Color o código hexadecimal")}>
          <input value={form.custom0} maxLength={40} onChange={(event) => onChange({ custom0: event.target.value })} />
        </Field>
      ) : null}
      {form.color1 === "custom" ? (
        <Field label={t("Custom colour or hex code", "Color o código hexadecimal")}>
          <input value={form.custom1} maxLength={40} onChange={(event) => onChange({ custom1: event.target.value })} />
        </Field>
      ) : null}
    </>
  );
}

function ColorSelect({
  language,
  label,
  value,
  onChange,
}: {
  language: Language;
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <Field label={label}>
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">{tx(language, "Choose", "Elige")}</option>
        {PALETTE.map((name) => (
          <option key={name} value={name}>
            {colorLabel(language, name)}
          </option>
        ))}
        <option value="custom">{tx(language, "Custom colour", "Otro color")}</option>
      </select>
    </Field>
  );
}

function EmailLanguageField({ label, value, onChange }: { label: string; value: EmailLanguage; onChange: (value: EmailLanguage) => void }) {
  return (
    <Field label={label}>
      <select value={value} onChange={(event) => onChange(event.target.value as EmailLanguage)}>
        <option value="English">English</option>
        <option value="Español">Español</option>
        <option value="Français">Français</option>
      </select>
    </Field>
  );
}

function DetailsStep({
  form,
  onChange,
  gift,
  t,
}: {
  form: FormState;
  onChange: (partial: Partial<FormState>) => void;
  gift: boolean;
  t: (en: string, es: string) => string;
}) {
  return (
    <>
      <div className="vflow-pair">
        <DetailsField label={t("Your first name", "Tu nombre")} autoComplete="given-name"
          value={form.first} maxLength={80} onChange={first => onChange({ first })} />
        <DetailsField label={t("Your last name", "Tus apellidos")} autoComplete="family-name"
          value={form.last} maxLength={80} onChange={last => onChange({ last })} />
      </div>
      <DetailsField label={t("Your email", "Tu correo electrónico")} type="email" autoComplete="email"
        value={form.email} maxLength={254} onChange={email => onChange({ email })} />
      {!gift && <div className="vflow-hint">
        <p>{t("If you purchase this bono, pluma may email you about similar massage services. You can object now or in any such email.", "Si compras este bono, pluma podrá enviarte correos sobre servicios de masaje similares. Puedes oponerte ahora o en cualquiera de esos correos.")} <Link to="/privacidad" target="_blank" rel="noopener">{t("Privacy information", "Información de privacidad")}</Link></p>
        <Check label={t("Do not send me emails about similar massage services", "No quiero recibir correos sobre servicios de masaje similares")}
          selected={form.similarServiceObjected} onChange={similarServiceObjected => onChange({ similarServiceObjected })} />
      </div>}
      <DetailsField label={`${t("Your phone", "Tu teléfono")} (${t("optional", "opcional")})`}
        type="tel" autoComplete="tel" value={form.phone} maxLength={32} onChange={phone => onChange({ phone })} />
      {gift ? (
        <EmailLanguageField
          label={t("Your confirmation email language", "Idioma de tu correo de confirmación")}
          value={form.buyerEmailLanguage}
          onChange={(buyerEmailLanguage) => onChange({ buyerEmailLanguage })}
        />
      ) : null}
      <EmailLanguageField
        label={gift ? t("Gift delivery email language", "Idioma del correo de entrega del regalo") : t("Email language", "Idioma del correo")}
        value={form.emailLanguage}
        onChange={(emailLanguage) => onChange({ emailLanguage })}
      />
      <p className="vflow-hint">
        {gift
          ? t("Choose their preferred language for delivery.", "Elige el idioma de quien recibe el regalo.")
          : t("I’ll send your confirmation in this language and email your pass after payment and review.", "Te enviaré la confirmación en este idioma y el bono tras el pago y la revisión.")}
      </p>
    </>
  );
}

function DeliveryStep({
  form,
  onChange,
  t,
}: {
  form: FormState;
  onChange: (partial: Partial<FormState>) => void;
  t: (en: string, es: string) => string;
}) {
  return (
    <>
      <div className="vflow-pair">
        <Field label={t("Recipient’s first name", "Nombre de quien recibe el regalo")}>
          <input value={form.recipient} maxLength={80} onChange={(event) => onChange({ recipient: event.target.value })} />
        </Field>
        <Field label={`${t("Recipient’s last name", "Apellidos de quien recibe el regalo")} (${t("optional", "opcional")})`}>
          <input value={form.surname} maxLength={80} onChange={(event) => onChange({ surname: event.target.value })} />
        </Field>
      </div>
      <fieldset>
        <legend>{t("Who gets the email?", "¿Quién recibe el correo?")}</legend>
        <div className="vflow-choices">
          <label className="vflow-opt">
            <input type="radio" name="destination" checked={form.destination === "buyer"} onChange={() => onChange({ destination: "buyer" })} />
            {t("Send it to me", "Enviármelo a mí")}
          </label>
          <label className="vflow-opt">
            <input type="radio" name="destination" checked={form.destination === "direct"} onChange={() => onChange({ destination: "direct" })} />
            {t("Send it to them", "Enviárselo a quien recibe el regalo")}
          </label>
        </div>
      </fieldset>
      {form.destination === "direct" ? (
        <Field label={t("Recipient’s email", "Correo de quien recibe el regalo")}>
          <input type="email" value={form.recipientEmail} maxLength={254} onChange={(event) => onChange({ recipientEmail: event.target.value })} />
        </Field>
      ) : null}
      <Field label={`${t("Recipient’s phone", "Teléfono de quien recibe el regalo")} (${t("optional", "opcional")})`}>
        <input type="tel" value={form.recipientPhone} maxLength={32} onChange={(event) => onChange({ recipientPhone: event.target.value })} />
      </Field>
      <fieldset>
        <legend>{t("Is this a group gift?", "¿Es un regalo en grupo?")}</legend>
        <div className="vflow-choices">
          {(["No", "Yes"] as const).map((value) => (
            <label className="vflow-opt" key={value}>
              <input type="radio" name="multiple" checked={form.multiple === value} onChange={() => onChange({ multiple: value })} />
              {value === "Yes" ? t("Yes", "Sí") : "No"}
            </label>
          ))}
        </div>
      </fieldset>
      <Field label={t("Who’s it from?", "¿De parte de quién?")}>
        <input value={form.gifters} maxLength={240} onChange={(event) => onChange({ gifters: event.target.value })} />
      </Field>
      {form.multiple === "Yes" ? (
        <>
          <fieldset>
            <legend>{t("Copy gifters on the delivery email?", "¿Poner en copia a quienes regalan?")}</legend>
            <div className="vflow-choices">
              {(["No", "Yes"] as const).map((value) => (
                <label className="vflow-opt" key={value}>
                  <input type="radio" name="include" checked={form.include === value} onChange={() => onChange({ include: value })} />
                  {value === "Yes" ? t("Yes", "Sí") : "No"}
                </label>
              ))}
            </div>
          </fieldset>
          {form.include === "Yes" ? (
            <>
              <p className="vflow-hint">
                {t(
                  "Only include people who agree. Everyone can see the addresses and open the gift link. Exclude the delivery address.",
                  "Incluye solo a quienes hayan dado permiso. Todos verán las direcciones y podrán abrir el regalo. Excluye la dirección de entrega.",
                )}
              </p>
              <Field label={t("Gifter emails, separated by commas", "Correos para copia, separados por comas")}>
                <textarea value={form.cc} maxLength={1800} onChange={(event) => onChange({ cc: event.target.value })} />
              </Field>
            </>
          ) : null}
        </>
      ) : null}
      <Field label={`${t("Personal message", "Mensaje personal")} (${t("optional", "opcional")})`}>
        <textarea value={form.message} maxLength={800} onChange={(event) => onChange({ message: event.target.value })} />
      </Field>
      <Field label={`${t("Preferred delivery date", "Fecha de entrega preferida")} (${t("optional", "opcional")})`}>
        <input type="date" min={madridDay()} value={form.date} onChange={(event) => onChange({ date: event.target.value })} />
      </Field>
      <p className="vflow-hint">
        {t(
          "I’ll confirm your preferred date by email, Valencia time. Leave blank for delivery after payment and review.",
          "Te confirmaré la fecha por correo, en horario de Valencia. Sin fecha, se enviará tras el pago y la revisión.",
        )}
      </p>
    </>
  );
}

function Review({
  language,
  kind,
  path,
  price,
  form,
  onEdit,
  disabled,
  t,
}: {
  language: Language;
  kind: Kind;
  path: Path;
  price: { cents: number; saved: number };
  form: FormState;
  onEdit: (step: Step) => void;
  disabled: boolean;
  t: (en: string, es: string) => string;
}) {
  const colors = [resolvedColor(form, 0), resolvedColor(form, 1)].filter(Boolean).map((value) => colorLabel(language, value));
  const destination =
    form.destination === "direct"
      ? t("Send it to them", "Enviárselo a quien recibe el regalo")
      : t("Send it to me", "Enviármelo a mí");
  return (
    <div>
      <img className="vflow-thumb" src={cardSrc(path.design)} alt={DESIGNS[path.design]} />
      <Group title={kind === "gift" ? t("Gift", "Regalo") : t("My pass", "Mi bono")} onEdit={() => onEdit(0)} editLabel={t("Edit", "Editar")} disabled={disabled}>
        {`${summaryLine(kind, path, price, language)}${price.saved > 0 ? `\n${t("You save", "Ahorras")} ${formatPrice(price.saved, language)}` : ""}`}
      </Group>
      <Group title={t("Design", "Diseño")} onEdit={() => onEdit(1)} editLabel={t("Edit", "Editar")} disabled={disabled}>
        {[DESIGNS[path.design], form.words.trim(), colors.join(", ")].filter(Boolean).join("\n")}
      </Group>
      <Group title={t("Your details", "Tus datos")} onEdit={() => onEdit(2)} editLabel={t("Edit", "Editar")} disabled={disabled}>
        {[`${form.first} ${form.last}`.trim(), form.email.trim(), form.phone.trim(), ...(kind === "gift" ? [
          `${t("Confirmation email language", "Idioma de la confirmación")} · ${form.buyerEmailLanguage}`,
          `${t("Gift delivery email language", "Idioma de la entrega del regalo")} · ${form.emailLanguage}`,
        ] : [`${t("Email language", "Idioma del correo")} · ${form.emailLanguage}`])].filter(Boolean).join("\n")}
      </Group>
      {kind === "gift" ? (
        <Group title={t("Gift delivery", "Entrega del regalo")} onEdit={() => onEdit(3)} editLabel={t("Edit", "Editar")} disabled={disabled}>
          {[
            `${form.recipient} ${form.surname}`.trim(),
            form.recipientPhone.trim(),
            `${destination}${form.destination === "direct" && form.recipientEmail ? ` · ${form.recipientEmail.trim()}` : ""}`,
            `${t("Group gift", "Regalo en grupo")} · ${form.multiple === "Yes" ? t("Yes", "Sí") : "No"}`,
            form.multiple === "Yes" && form.include === "Yes" ? `${t("Copy other gifters on the delivery email", "Copiar a otras personas del regalo en el correo de entrega")} · ${form.cc.trim()}` : "",
            form.gifters.trim() ? `${t("From", "De")} ${form.gifters.trim()}` : "",
            form.message.trim() ? `“${form.message.trim()}”` : "",
            form.date ? `${t("Preferred date", "Fecha preferida")} · ${form.date}` : t("After payment and review", "Tras el pago y la revisión"),
          ]
            .filter(Boolean)
            .join("\n")}
        </Group>
      ) : null}
      <p className="vflow-hint">
        <Link to="/privacidad">{t("Privacy", "Privacidad")}</Link>
        {" · "}
        <Link to="/condiciones-bonos">{t("Voucher terms", "Condiciones de los bonos")}</Link>
      </p>
      <p className="vflow-note">
        {t(
          "No payment now. I’ll email you within one business day.",
          "No pagas ahora. Te escribiré en un día laborable.",
        )}
      </p>
    </div>
  );
}

function Group({
  title,
  children,
  onEdit,
  editLabel,
  disabled,
}: {
  title: string;
  children: string;
  onEdit: () => void;
  editLabel: string;
  disabled: boolean;
}) {
  return (
    <section className="vflow-group">
      <div className="vflow-group-head">
        <h2>{title}</h2>
        <button className="vflow-edit" type="button" onClick={onEdit} aria-label={`${editLabel} ${title}`} disabled={disabled}>
          {editLabel}
        </button>
      </div>
      <p>{children}</p>
    </section>
  );
}

function summaryLine(
  kind: Kind,
  path: Path,
  price: { cents: number; saved: number } | null,
  language: Language,
) {
  if (!price) return "";
  const name = kind === "gift" ? tx(language, "Gift", "Regalo") : tx(language, "Pass", "Bono");
  return `${name} · ${path.count} × ${path.minutes} ${language === "es" ? "minutos" : "minutes"} · ${formatPrice(price.cents, language)}`;
}

function validate(
  step: Step,
  form: FormState,
  gift: boolean,
  t: (en: string, es: string) => string,
) {
  const emailOk = (value: string) => /^[^\s@,;:<>"]+@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,63}$/.test(value.trim().toLowerCase());
  const phoneOk = (value: string) => !value.trim() || (/^\+?[\d ().-]+$/.test(value.trim()) && /^\d{7,15}$/.test(value.replace(/\D/g, "")));
  const textOk = (value: string) => !/[<>\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/u.test(value);
  if (step === 1) {
    if (!/\p{L}/u.test(form.words)) return t("Add a word or two for the design.", "Añade una o dos palabras para el diseño.");
    if (!textOk(form.words)) return t("Check the words for your design.", "Revisa las palabras para el diseño.");
    if (form.color0 === "custom" && !form.custom0.trim()) return t("Add the first custom colour.", "Añade el primer color.");
    if (form.color1 === "custom" && !form.custom1.trim()) return t("Add the second custom colour.", "Añade el segundo color.");
    const a = resolvedColor(form, 0).toLowerCase();
    const b = resolvedColor(form, 1).toLowerCase();
    const colorOk = (value: string) => !value || /^(#[\da-f]{3}(?:[\da-f]{3})?|[\p{L}\p{M}][\p{L}\p{M} ’'-]*)$/iu.test(value);
    if (!colorOk(a) || !colorOk(b)) return t("Enter a colour name or a valid hex code.", "Introduce un nombre de color o un código hexadecimal válido.");
    if (a && b && a === b) return t("Choose two different colours.", "Elige dos colores distintos.");
  }
  if (step === 2) {
    if (!form.first.trim() || !form.last.trim()) return t("Add your first and last name.", "Añade tu nombre y tus apellidos.");
    if (!textOk(form.first) || !textOk(form.last)) return t("Check your first and last name.", "Revisa tu nombre y tus apellidos.");
    if (!emailOk(form.email)) return t("Add a valid email address.", "Añade un correo válido.");
    if (!phoneOk(form.phone)) return t("Check your phone number, or leave it blank.", "Revisa tu teléfono o déjalo en blanco.");
  }
  if (step === 3 && gift) {
    if (!form.recipient.trim()) return t("Add the recipient’s first name.", "Añade el nombre de quien recibe el regalo.");
    if (form.destination === "direct" && !emailOk(form.recipientEmail)) {
      return t("Add the recipient’s email.", "Añade el correo de quien recibe el regalo.");
    }
    if (!phoneOk(form.recipientPhone)) return t("Check the recipient’s phone number, or leave it blank.", "Revisa el teléfono de quien recibe el regalo o déjalo en blanco.");
    if (!form.gifters.trim()) return t("Add who the gift is from.", "Añade de parte de quién es el regalo.");
    if (![form.recipient, form.surname, form.gifters, form.message].every(textOk)) {
      return t("Check the recipient and gift details.", "Revisa los datos de quien recibe el regalo y del regalo.");
    }
    if (form.multiple === "Yes" && form.include === "Yes") {
      const addresses = form.cc.split(/[,;]/).map((value) => value.trim().toLowerCase());
      const delivery = (form.destination === "direct" ? form.recipientEmail : form.email).trim().toLowerCase();
      if (addresses.length > 20 || !addresses.every(emailOk) || addresses.includes(delivery)) {
        return t("Add valid emails to copy and exclude the delivery address.", "Añade correos de copia válidos y excluye la dirección de entrega.");
      }
    }
    if (form.date && form.date < madridDay()) return t("Choose today or a future delivery date.", "Elige hoy o una fecha de entrega futura.");
  }
  return "";
}

function madridDay() {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Madrid" }).format(new Date());
}

function requestPayload(
  kind: Kind,
  path: Path,
  cents: number,
  form: FormState,
  language: Language,
): VoucherRequest {
  const order: VoucherRequest = {
    kind, count: path.count, minutes: path.minutes, cents, lang: language,
    design: DESIGNS[path.design],
    words: form.words.trim(),
    colors: [resolvedColor(form, 0), resolvedColor(form, 1)].filter(Boolean),
    first: form.first.trim(),
    last: form.last.trim(),
    email: form.email.trim(),
    phone: form.phone.trim(),
    language: form.emailLanguage,
    buyerLanguage: emailLocale[kind === "gift" ? form.buyerEmailLanguage : form.emailLanguage],
  };
  if (kind === "self") return { ...order, similarServiceEmail: { notice: "pluma-similar-services-v1", objected: form.similarServiceObjected } };
  return {
    ...order,
    recipient: form.recipient.trim(),
    surname: form.surname.trim(),
    destination: form.destination,
    recipientPhone: form.recipientPhone.trim(),
    message: form.message.trim(),
    gifters: form.gifters.trim(),
    multiple: form.multiple,
    date: form.date,
    ...(form.destination === "direct" ? { recipientEmail: form.recipientEmail.trim() } : {}),
    ...(form.multiple === "Yes" ? { include: form.include, ...(form.include === "Yes" ? { cc: form.cc.trim() } : {}) } : {}),
  };
}
