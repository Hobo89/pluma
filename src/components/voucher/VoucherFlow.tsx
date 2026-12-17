import { useEffect, useId, useRef, useState, type ReactNode, type RefObject } from "react";
import { Link } from "react-router-dom";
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
const FEATHER = "/pluma-hero/assets/feather-nav.svg";

type Kind = "gift" | "self";
type Step = 0 | 1 | 2 | 3 | 4 | 5;

type Path = { count: number; minutes: number; design: number };

type FormState = {
  words: string;
  color0: string;
  color1: string;
  custom0: string;
  custom1: string;
  first: string;
  last: string;
  email: string;
  phone: string;
  emailLanguage: "English" | "Español";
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
  phone: "",
  emailLanguage: "English",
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
  const whoLabel = useId();

  const [kind, setKind] = useState<Kind>("gift");
  const [giftPath, setGiftPath] = useState<Path>({ count: 1, minutes: 60, design: 0 });
  const [selfPath, setSelfPath] = useState<Path>({ count: 5, minutes: 60, design: 2 });
  const [step, setStep] = useState<Step>(0);
  const [returnToReview, setReturnToReview] = useState(false);
  const [playing, setPlaying] = useState(!reduce.current);
  const [error, setError] = useState("");
  const [form, setForm] = useState<FormState>(() => ({
    ...EMPTY,
    emailLanguage: language === "es" ? "Español" : "English",
  }));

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
    const behavior = reduce.current ? "auto" : "smooth";
    window.scrollTo({ top: 0, left: 0, behavior });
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

  if (step === 5) {
    return (
      <div className={`vflow${gift ? "" : " is-personal"}`}>
        <div className="vflow-form">
          <div className="vflow-sent">
            <img src={FEATHER} width={1253} height={132} alt="" />
            <h2>{t("Email ready to send", "Correo listo para enviar")}</h2>
            <p>{summaryLine(kind, path, price, language)}</p>
            <strong>{t("No payment has been taken", "No se ha cobrado nada")}</strong>
            <p>
              {t(
                "Send the email that just opened. I’ll reply within one business day to confirm payment and delivery.",
                "Envía el correo que se acaba de abrir. Te responderé en un día laborable para confirmar el pago y la entrega.",
              )}
            </p>
            <p>
              {t("For changes, email", "Para cambios, escribe a")}{" "}
              <a href="mailto:stephen@pluma.life">stephen@pluma.life</a>.
            </p>
            <button className="vflow-cta" type="button" onClick={() => openStep(0)}>
              {t("Back to vouchers", "Volver a los bonos")}
            </button>
          </div>
        </div>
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
            <h1 id="voucher-heading">{gift ? t("Give a massage", "Regala un masaje") : t("Time for you", "Tiempo para ti")}</h1>
            {gift ? (
              <p>{t("From €45 at my home studio in Valencia.", "Desde 45 € en mi estudio en Valencia.")}</p>
            ) : (
              <>
                <p>
                  {t(
                    "Save 10% on five sessions, or 15% on ten.",
                    "Ahorra un 10 % en cinco sesiones, o un 15 % en diez.",
                  )}
                </p>
                <p>{t("My home studio in Valencia.", "Mi estudio en Valencia.")}</p>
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
                    {value} min
                  </label>
                ))}
              </div>
            </fieldset>
            {price ? (
              <p className="vflow-total" aria-live="polite">
                <span>
                  {path.count} × {path.minutes} min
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
                : `${gift ? t("Personalise their card", "Personalizar la tarjeta") : t("Personalise my pass", "Personalizar mi bono")} →`}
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

  const mail = mailto(kind, path, price, form, language);

  return (
    <div className={`vflow${gift ? "" : " is-personal"}`}>
      <div className="vflow-flow">
        <aside className="vflow-side">
          <img src={cardSrc(path.design)} alt={DESIGNS[path.design]} />
          <span>{gift ? t("Gift voucher", "Bono regalo") : t("My pass", "Mi bono")}</span>
          {price ? <span>{formatPrice(price.cents, language)}</span> : null}
        </aside>
        <form
          className="vflow-form"
          onSubmit={(event) => {
            event.preventDefault();
            if (step === 4) {
              window.location.href = mail;
              setStep(5);
              return;
            }
            advance();
          }}
        >
          <div className="vflow-top">
            <button className="vflow-back" type="button" onClick={retreat}>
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
              t={t}
            />
          ) : null}
          <p className="vflow-error" role="alert">
            {error}
          </p>
          {step === 4 ? (
            <a className="vflow-cta" href={mail} onClick={() => setStep(5)}>
              {gift ? t("Request a gift voucher", "Solicitar un bono regalo") : t("Request my pass", "Solicitar mi bono")}
            </a>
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
        <Field label={t("Your first name", "Tu nombre")}>
          <input autoComplete="given-name" value={form.first} maxLength={80} onChange={(event) => onChange({ first: event.target.value })} />
        </Field>
        <Field label={t("Your last name", "Tus apellidos")}>
          <input autoComplete="family-name" value={form.last} maxLength={80} onChange={(event) => onChange({ last: event.target.value })} />
        </Field>
      </div>
      <Field label={t("Your email", "Tu correo electrónico")}>
        <input type="email" autoComplete="email" value={form.email} maxLength={254} onChange={(event) => onChange({ email: event.target.value })} />
      </Field>
      <Field label={`${t("Your phone", "Tu teléfono")} (${t("optional", "opcional")})`}>
        <input type="tel" autoComplete="tel" value={form.phone} maxLength={32} onChange={(event) => onChange({ phone: event.target.value })} />
      </Field>
      <Field label={t("Voucher email language", "Idioma del correo del bono")}>
        <select
          value={form.emailLanguage}
          onChange={(event) => onChange({ emailLanguage: event.target.value as FormState["emailLanguage"] })}
        >
          <option value="English">English</option>
          <option value="Español">Español</option>
        </select>
      </Field>
      <p className="vflow-hint">
        {gift
          ? t("Choose their preferred language for delivery.", "Elige el idioma de quien recibe el regalo.")
          : t("I’ll email your pass after payment and review.", "Te enviaré el bono tras el pago y la revisión.")}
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
        <input type="date" value={form.date} onChange={(event) => onChange({ date: event.target.value })} />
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
  t,
}: {
  language: Language;
  kind: Kind;
  path: Path;
  price: { cents: number; saved: number };
  form: FormState;
  onEdit: (step: Step) => void;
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
      <Group title={kind === "gift" ? t("Gift voucher", "Bono regalo") : t("My pass", "Mi bono")} onEdit={() => onEdit(0)} editLabel={t("Edit", "Editar")}>
        {summaryLine(kind, path, price, language)}
        {price.saved > 0 ? `\n${t("You save", "Ahorras")} ${formatPrice(price.saved, language)}` : ""}
      </Group>
      <Group title={t("Design", "Diseño")} onEdit={() => onEdit(1)} editLabel={t("Edit", "Editar")}>
        {[DESIGNS[path.design], form.words.trim(), colors.join(", ")].filter(Boolean).join("\n")}
      </Group>
      <Group title={t("Your details", "Tus datos")} onEdit={() => onEdit(2)} editLabel={t("Edit", "Editar")}>
        {[`${form.first} ${form.last}`.trim(), form.email.trim(), form.phone.trim(), form.emailLanguage].filter(Boolean).join("\n")}
      </Group>
      {kind === "gift" ? (
        <Group title={t("Gift delivery", "Entrega del regalo")} onEdit={() => onEdit(3)} editLabel={t("Edit", "Editar")}>
          {[
            `${form.recipient} ${form.surname}`.trim(),
            form.recipientPhone.trim(),
            `${destination}${form.destination === "direct" && form.recipientEmail ? ` · ${form.recipientEmail.trim()}` : ""}`,
            `${t("Group gift", "Regalo en grupo")} · ${form.multiple === "Yes" ? t("Yes", "Sí") : "No"}`,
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
}: {
  title: string;
  children: string;
  onEdit: () => void;
  editLabel: string;
}) {
  return (
    <section className="vflow-group">
      <div className="vflow-group-head">
        <h2>{title}</h2>
        <button className="vflow-edit" type="button" onClick={onEdit} aria-label={`${editLabel} ${title}`}>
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
  const name = kind === "gift" ? tx(language, "Gift voucher", "Bono regalo") : tx(language, "Pass", "Bono");
  return `${name} · ${path.count} × ${path.minutes} min · ${formatPrice(price.cents, language)}`;
}

function validate(
  step: Step,
  form: FormState,
  gift: boolean,
  t: (en: string, es: string) => string,
) {
  const emailOk = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
  if (step === 1) {
    if (!form.words.trim()) return t("Add a word or two for the card.", "Añade una o dos palabras para la tarjeta.");
    if (form.color0 === "custom" && !form.custom0.trim()) return t("Add the first custom colour.", "Añade el primer color.");
    if (form.color1 === "custom" && !form.custom1.trim()) return t("Add the second custom colour.", "Añade el segundo color.");
    const a = resolvedColor(form, 0).toLowerCase();
    const b = resolvedColor(form, 1).toLowerCase();
    if (a && b && a === b) return t("Choose two different colours.", "Elige dos colores distintos.");
  }
  if (step === 2) {
    if (!form.first.trim() || !form.last.trim()) return t("Add your first and last name.", "Añade tu nombre y tus apellidos.");
    if (!emailOk(form.email.trim())) return t("Add a valid email address.", "Añade un correo válido.");
  }
  if (step === 3 && gift) {
    if (!form.recipient.trim()) return t("Add the recipient’s first name.", "Añade el nombre de quien recibe el regalo.");
    if (form.destination === "direct" && !emailOk(form.recipientEmail.trim())) {
      return t("Add the recipient’s email.", "Añade el correo de quien recibe el regalo.");
    }
    if (!form.gifters.trim()) return t("Add who the gift is from.", "Añade de parte de quién es el regalo.");
    if (form.multiple === "Yes" && form.include === "Yes" && !form.cc.trim()) {
      return t("Add the emails to copy, or choose not to copy them.", "Añade los correos para copia, o elige no ponerlos.");
    }
  }
  return "";
}

function mailto(
  kind: Kind,
  path: Path,
  price: { cents: number; saved: number } | null,
  form: FormState,
  language: Language,
) {
  const lines = [
    summaryLine(kind, path, price, language),
    `${tx(language, "Design", "Diseño")}: ${DESIGNS[path.design]}`,
    `${tx(language, "Words", "Palabras")}: ${form.words.trim()}`,
    `${tx(language, "Colours", "Colores")}: ${[resolvedColor(form, 0), resolvedColor(form, 1)].filter(Boolean).join(", ")}`,
    `${tx(language, "From", "De")}: ${form.first.trim()} ${form.last.trim()}`,
    `${tx(language, "Email", "Correo")}: ${form.email.trim()}`,
    form.phone.trim() ? `${tx(language, "Phone", "Teléfono")}: ${form.phone.trim()}` : "",
    `${tx(language, "Voucher email language", "Idioma del correo del bono")}: ${form.emailLanguage}`,
  ];
  if (kind === "gift") {
    lines.push(
      `${tx(language, "Recipient", "Quien recibe")}: ${form.recipient.trim()} ${form.surname.trim()}`.trim(),
      `${tx(language, "Delivery", "Entrega")}: ${form.destination === "direct" ? form.recipientEmail.trim() : form.email.trim()}`,
      `${tx(language, "From", "De")}: ${form.gifters.trim()}`,
      form.message.trim() ? `${tx(language, "Message", "Mensaje")}: ${form.message.trim()}` : "",
      form.date ? `${tx(language, "Preferred date", "Fecha preferida")}: ${form.date}` : "",
    );
  }
  const body = lines.filter(Boolean).join("\n");
  const subject = tx(language, "Massage voucher request", "Solicitud de bono de masaje");
  return `mailto:stephen@pluma.life?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
