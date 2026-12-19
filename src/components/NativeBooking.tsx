import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { rateFor, sessionRates, type PricingDuration } from "../config/pricing";
import { useLanguage } from "../context/LanguageContext";
import { track } from "../lib/analytics";
import { bookingLocales, bookingTimezone, groupBookingSlots, madridDay, monthGrid, shiftMonth } from "../lib/bookingCalendar";
import { mailto } from "../lib/contact";
import { formatPrice } from "../lib/money";
import { checkPublicBooking, clearPendingBooking, fetchBookingSlots, readPendingBooking, rememberPendingBooking, submitPublicBooking, type BookingReceipt, type BookingSubmission, type PendingBooking } from "../lib/nativeBookingApi";
import "./NativeBooking.css";

type Details = { name: string; email: string; phone: string; notes: string; useBono: boolean };
type Phase = "choose" | "details" | "checking" | "confirmed";
type Availability = { state: "loading" | "success" | "error"; times: string[] };
const initialDetails: Details = { name: "", email: "", phone: "", notes: "", useBono: false };
const inputErrors = new Set(["name", "email", "phone", "notes", "duration", "language", "start", "request"]);

export function NativeBooking({ duration: entryDuration, onBooked }: { duration?: PricingDuration; onBooked?: () => void }) {
  const { t, language, setLanguage } = useLanguage();
  const copy = (key: string) => t(`booking.native.${key}`);
  const locale = bookingLocales[language];
  const currentMonth = madridDay(new Date()).slice(0, 7);
  const lastMonth = madridDay(new Date(Date.now() + 30 * 86400000)).slice(0, 7);
  const [pending, setPending] = useState<PendingBooking | undefined>(readPendingBooking);
  const [duration, setDuration] = useState<PricingDuration>(pending?.duration ?? entryDuration ?? 60);
  const [month, setMonth] = useState(currentMonth);
  const [selectedDay, setSelectedDay] = useState<string>();
  const [selectedTime, setSelectedTime] = useState<string | undefined>(pending?.start);
  const [clock, setClock] = useState<"12" | "24">();
  const [phase, setPhase] = useState<Phase>(pending ? "checking" : "choose");
  const [availability, setAvailability] = useState<Availability>({ state: "loading", times: [] });
  const [reload, setReload] = useState(0);
  const [details, setDetails] = useState(initialDetails);
  const [issue, setIssue] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [receipt, setReceipt] = useState<BookingReceipt>();
  const pendingRef = useRef<BookingSubmission | null>(null);
  const sendingRef = useRef(false);
  const trackedReady = useRef(false);
  const activeLanguage = useRef(language);
  activeLanguage.current = language;
  const stepHeading = useRef<HTMLHeadingElement>(null);
  const previousPhase = useRef(phase);

  const groups = useMemo(() => groupBookingSlots(availability.times), [availability.times]);
  const day = selectedDay && groups.has(selectedDay) ? selectedDay : groups.keys().next().value as string | undefined;
  const times = day ? groups.get(day) ?? [] : [];
  const hour12 = clock ? clock === "12" : language === "en";
  const price = formatPrice(rateFor(duration).cents, language);

  useEffect(() => {
    if (phase !== "choose") return;
    const controller = new AbortController();
    setAvailability({ state: "loading", times: [] });
    fetchBookingSlots(duration, month, controller.signal).then((slots) => {
      if (controller.signal.aborted) return;
      setAvailability({ state: "success", times: slots });
      if (!trackedReady.current) {
        trackedReady.current = true;
        track({ name: "booking_widget_loaded", language: activeLanguage.current, ...(entryDuration ? { entryDuration } : {}) });
      }
    }).catch(() => {
      if (controller.signal.aborted) return;
      setAvailability({ state: "error", times: [] });
      track({ name: "booking_widget_failed", reason: "embed_error" });
    });
    return () => controller.abort();
  }, [duration, month, reload, phase, entryDuration]);

  useEffect(() => {
    if (previousPhase.current === phase) return;
    previousPhase.current = phase;
    stepHeading.current?.focus();
  }, [phase]);

  function changeDuration(value: PricingDuration) {
    if (value === duration) return;
    setDuration(value);
    setSelectedDay(undefined);
    setSelectedTime(undefined);
    setIssue(undefined);
    if (value === 120) setDetails((current) => ({ ...current, useBono: false }));
  }

  function changeMonth(offset: number) {
    setMonth((value) => shiftMonth(value, offset));
    setSelectedDay(undefined);
    setSelectedTime(undefined);
    setIssue(undefined);
  }

  function formatDay(date: string) {
    return new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${date}T12:00:00Z`));
  }

  function formatTime(instant: string) {
    return new Intl.DateTimeFormat(locale, { hour: "numeric", minute: "2-digit", hour12, timeZone: bookingTimezone }).format(new Date(instant));
  }

  function updateDetails(field: keyof Details, value: string | boolean) {
    setDetails((current) => ({ ...current, [field]: value }));
    setIssue(undefined);
  }

  function bookAgain() {
    pendingRef.current = null;
    clearPendingBooking();
    setPending(undefined);
    setReceipt(undefined);
    setDetails(initialDetails);
    setSelectedTime(undefined);
    setSelectedDay(undefined);
    setIssue(undefined);
    setPhase("choose");
  }

  async function send(input: BookingReceipt, submission?: BookingSubmission) {
    if (sendingRef.current) return;
    sendingRef.current = true;
    setBusy(true);
    setIssue(undefined);
    let next: Awaited<ReturnType<typeof submitPublicBooking>>;
    try { next = submission ? await submitPublicBooking(submission) : await checkPublicBooking(input); }
    catch { next = { state: "checking" }; }
    finally { sendingRef.current = false; setBusy(false); }
    if ("state" in next && next.state === "confirmed") {
      clearPendingBooking();
      setPending(undefined);
      setReceipt(input);
      setPhase("confirmed");
      track({ name: "booking_confirmed", duration: input.duration, language: input.language });
      onBooked?.();
    } else if ("state" in next && next.state === "slot_unavailable") {
      pendingRef.current = null;
      clearPendingBooking();
      setPending(undefined);
      setSelectedTime(undefined);
      setIssue("slotUnavailable");
      setPhase("choose");
    } else if ("error" in next && inputErrors.has(next.error) && submission) {
      pendingRef.current = null;
      clearPendingBooking();
      setPending(undefined);
      setIssue(next.error === "phone" ? "invalidPhone" : next.error === "email" ? "invalidEmail" : "invalidDetails");
      setPhase("details");
    } else {
      setIssue("error" in next && next.error === "rate" ? "rate" : "state" in next && next.state === "not_found" && !pendingRef.current && pending && Date.now() - pending.created > 60000 ? "notFound" : undefined);
      setPhase("checking");
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedTime || sendingRef.current) return;
    const input = pendingRef.current ?? { ...details, id: crypto.randomUUID(), duration, start: selectedTime, language };
    pendingRef.current = input;
    setPending(rememberPendingBooking(input));
    setPhase("checking");
    void send(input, input);
  }

  function retryChecking() {
    if (pendingRef.current) void send(pendingRef.current, pendingRef.current);
    else if (pending) void send(pending);
  }

  const emailLink = mailto(t("booking.enquirySubject"), t("booking.enquiryBody"));
  const durationSummary = `${duration} ${copy("minutes")} · ${price}`;
  const summaryTime = selectedTime ? `${formatDay(madridDay(selectedTime))} · ${formatTime(selectedTime)}` : "";
  const monthLabel = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${month}-01T12:00:00Z`));
  const weekdays = Array.from({ length: 7 }, (_, index) => new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "UTC" }).format(new Date(Date.UTC(2026, 0, 5 + index))));

  return (
    <section className="pluma-native-booking" aria-label={t("booking.title")}>
      <div className="pnb-top">
        <p className="pnb-step">{phase === "choose" ? copy("chooseStep") : phase === "details" ? copy("detailsStep") : copy("confirmationStep")}</p>
        <div className="pnb-language" role="group" aria-label={copy("language")}>
          <button type="button" lang="en" aria-pressed={language === "en"} onClick={() => setLanguage("en")}>EN</button>
          <button type="button" lang="es" aria-pressed={language === "es"} onClick={() => setLanguage("es")}>ES</button>
        </div>
      </div>
      {phase === "choose" && (
        <>
          <h2 className="pnb-heading" tabIndex={-1} ref={stepHeading}>{copy("chooseTitle")}</h2>
          <div className="pnb-duration" role="group" aria-label={copy("duration")}>
            {sessionRates.map((rate) => (
              <button key={rate.minutes} type="button" aria-pressed={duration === rate.minutes} onClick={() => changeDuration(rate.minutes)}>
                <span>{rate.minutes} {copy("minutes")}</span>
                <strong>{formatPrice(rate.cents, language)}</strong>
              </button>
            ))}
          </div>
          {issue && <p className="pnb-error" role="alert">{copy(issue)}</p>}
          <div className="pnb-calendar-layout">
            <div className="pnb-calendar">
              <div className="pnb-month">
                <h3 aria-live="polite">{monthLabel}</h3>
                <div className="pnb-month-nav">
                  <button type="button" aria-label={copy("previousMonth")} disabled={month <= currentMonth} onClick={() => changeMonth(-1)}>‹</button>
                  <button type="button" aria-label={copy("nextMonth")} disabled={month >= lastMonth} onClick={() => changeMonth(1)}>›</button>
                </div>
              </div>
              <div className="pnb-grid" aria-label={copy("calendar")} aria-busy={availability.state === "loading"}>
                {weekdays.map((weekday, index) => <span className="pnb-weekday" key={index}>{weekday}</span>)}
                {monthGrid(month).map((date, index) => date ? (
                  <button type="button" key={date} aria-label={formatDay(date)} aria-pressed={date === day} disabled={availability.state !== "success" || !groups.has(date)}
                    onClick={() => { setSelectedDay(date); setSelectedTime(undefined); }}>
                    {Number(date.slice(-2))}
                  </button>
                ) : <span key={`empty-${index}`} />)}
              </div>
            </div>
            <div className="pnb-availability" aria-live="polite">
              <div className="pnb-time-title">
                <h3>{day && availability.state === "success" ? formatDay(day) : copy("times")}</h3>
                <div className="pnb-clock" role="group" aria-label={copy("timeFormat")}>
                  <button type="button" aria-pressed={hour12} onClick={() => setClock("12")}>12h</button>
                  <button type="button" aria-pressed={!hour12} onClick={() => setClock("24")}>24h</button>
                </div>
              </div>
              <p className="pnb-note">{t("booking.timezone")}</p>
              {availability.state === "loading" && <p className="pnb-status" role="status">{t("booking.loading")}</p>}
              {availability.state === "error" && <div className="pnb-status"><p>{copy("calendarError")}</p><button className="pnb-secondary" type="button" onClick={() => setReload((value) => value + 1)}>{t("booking.retry")}</button><a href={emailLink} className="psl-textlink">{copy("contact")}</a></div>}
              {availability.state === "success" && times.length === 0 && <p className="pnb-status">{copy("noTimes")}</p>}
              {availability.state === "success" && times.length > 0 && (
                <div className="pnb-times" role="group" aria-label={copy("times")}>
                  {times.map((time) => <button key={time} type="button" aria-pressed={selectedTime === time} onClick={() => { setSelectedTime(time); setIssue(undefined); }}>{formatTime(time)}</button>)}
                </div>
              )}
            </div>
          </div>
          <div className="pnb-bottom"><p className="pnb-note">{durationSummary}<br />{t("booking.payAtStudio")}</p><button type="button" className="psl-button pnb-primary" disabled={!selectedTime || !times.includes(selectedTime) || availability.state !== "success"} onClick={() => { setIssue(undefined); setPhase("details"); }}>{copy("continue")}</button></div>
        </>
      )}
      {phase === "details" && (
        <>
          <button type="button" className="pnb-back" onClick={() => { setIssue(undefined); setPhase("choose"); }}>‹ {copy("changeTime")}</button>
          <h2 className="pnb-heading" ref={stepHeading} tabIndex={-1}>{copy("detailsTitle")}</h2>
          <div className="pnb-summary"><strong>{durationSummary}</strong><span>{summaryTime}</span><span>{t("booking.payAtStudio")}</span></div>
          <form className="pnb-form" onSubmit={submit}>
            <label>{copy("name")}<input autoComplete="name" required maxLength={120} value={details.name} onChange={(event) => updateDetails("name", event.target.value)} /></label>
            <label>{copy("email")}<input type="email" autoComplete="email" required maxLength={254} value={details.email} onChange={(event) => updateDetails("email", event.target.value)} /></label>
            <label>{copy("phone")}<input type="tel" autoComplete="tel" required maxLength={40} value={details.phone} onChange={(event) => updateDetails("phone", event.target.value)} /><span className="pnb-note">{copy("phoneHint")} {t("booking.phonePurpose")}</span></label>
            <label>{copy("preferences")}<textarea rows={3} maxLength={1000} value={details.notes} onChange={(event) => updateDetails("notes", event.target.value)} /><span className="pnb-note">{t("booking.practicalNote")}</span></label>
            {duration !== 120 && <label className="pnb-bono"><input type="checkbox" checked={details.useBono} onChange={(event) => updateDetails("useBono", event.target.checked)} /><span>{copy("useBono")}<small>{copy("bonoNote")}</small></span></label>}
            <p className="pnb-note">{t("booking.privacyNotice")} <a href="/privacidad" target="_blank" rel="noopener" className="psl-textlink">{t("booking.privacyLink")}</a></p>
            {issue && <p className="pnb-error" role="alert">{copy(issue)}</p>}
            <div className="pnb-bottom"><p className="pnb-note">{details.useBono && duration !== 120 ? copy("bonoPayment") : `${price} · ${t("booking.payAtStudio")}`}</p><button type="submit" className="psl-button pnb-primary">{copy("confirm")}</button></div>
          </form>
        </>
      )}
      {phase === "checking" && (
        <div className="pnb-result" aria-live="polite">
          <h2 className="pnb-heading" ref={stepHeading} tabIndex={-1}>{busy ? copy("submitting") : copy("checkingTitle")}</h2>
          <p>{busy ? copy("submittingBody") : copy("checkingBody")}</p>
          <p className="pnb-note">{durationSummary}<br />{summaryTime}</p>
          {issue && <p className="pnb-error" role="alert">{copy(issue)}</p>}
          {!busy && <><button type="button" className="psl-button pnb-primary" onClick={retryChecking}>{copy("checkBooking")}</button>{issue === "notFound" && <button type="button" className="pnb-secondary" onClick={bookAgain}>{copy("startAgain")}</button>}<a href={emailLink} className="psl-textlink">{copy("contact")}</a></>}
        </div>
      )}
      {phase === "confirmed" && receipt && (
        <div className="pnb-result" aria-live="polite">
          <div className="pnb-check" aria-hidden="true">✓</div>
          <h2 className="pnb-heading" ref={stepHeading} tabIndex={-1}>{copy("confirmedTitle")}</h2>
          <div className="pnb-summary"><strong>{receipt.duration} {copy("minutes")} · {formatPrice(rateFor(receipt.duration).cents, language)}</strong><span>{formatDay(madridDay(receipt.start))} · {formatTime(receipt.start)}</span><span>{receipt.useBono ? copy("bonoPayment") : t("booking.payAtStudio")}</span></div>
          <p>{t("booking.confirmation")}</p>
          <p className="pnb-note">{copy("manageEmail")}</p>
          <button type="button" className="pnb-secondary" onClick={bookAgain}>{copy("anotherBooking")}</button>
        </div>
      )}
    </section>
  );
}
