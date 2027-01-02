import { LineIcon } from "./LineIcon";
import { useEffect, useMemo, useRef, useState, type FocusEvent, type FormEvent } from "react";
import { rateFor, sessionRates, type PricingDuration } from "../config/pricing";
import { useLanguage } from "../context/LanguageContext";
import { track } from "../lib/analytics";
import { bookingLocales, bookingTimezone, groupBookingSlots, madridDay, shiftMonth } from "../lib/bookingCalendar";
import { mailto } from "../lib/contact";
import { formatPrice } from "../lib/money";
import { checkPublicBooking, clearPendingBooking, fetchBookingSlots, getManagementLink, readPendingBooking, rememberPendingBooking, submitPublicBooking, type BookingReceipt, type BookingSubmission, type PendingBooking } from "../lib/nativeBookingApi";
import { BookingCalendarPicker, type BookingAvailability } from "./BookingCalendarPicker";
import { ActionButton, Check, ChoiceGroup, Field } from "../design-system/controls";
import "./NativeBooking.css";

type Details = { name: string; email: string; phone: string; notes: string; useBono: boolean };
type Phase = "choose" | "details" | "checking" | "confirmed";
const initialDetails: Details = { name: "", email: "", phone: "", notes: "", useBono: false };
const inputErrors = new Set(["name", "email", "phone", "notes", "duration", "language", "start", "request"]);

function revealModalField({ target }: FocusEvent<HTMLFormElement>) {
  if (!target.closest("dialog[open]")) return;
  // The dialog scrolls independently. Reveal the visible checkbox label after native focus settles.
  const field = target.closest(".pluma-check") ?? target;
  requestAnimationFrame(() => {
    if (document.activeElement === target) field.scrollIntoView({ block: "nearest", behavior: "instant" });
  });
}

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
  const [availability, setAvailability] = useState<BookingAvailability>({ state: "loading", times: [] });
  const [reload, setReload] = useState(0);
  const [details, setDetails] = useState(initialDetails);
  const [issue, setIssue] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [receipt, setReceipt] = useState<BookingReceipt>();
  const [management, setManagement] = useState<{url?:string;mailEnabled?:boolean}>({});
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

  useEffect(() => {
    if (!receipt || phase !== "confirmed") return;
    let cancelled=false;
    let timer:number|undefined;
    let attempts=0;
    const check=async()=>{
      if(cancelled)return;
      try{const data=await getManagementLink(receipt.id);if(cancelled)return;setManagement(data);if(data.url)return;}catch{/* The confirmation remains valid while the management link is prepared. */}
      if(!cancelled&&++attempts<4)timer=window.setTimeout(()=>void check(),2500);
    };
    void check();
    return()=>{cancelled=true;window.clearTimeout(timer);};
  },[receipt,phase]);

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
    setManagement({});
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

  return (
    <section className="pluma-native-booking pluma-system" aria-label={t("booking.title")}>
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
          <div className="pnb-duration">
            <ChoiceGroup label={copy("duration")} value={String(duration)}
              options={sessionRates.map(rate => ({
                value: String(rate.minutes),
                label: `${rate.minutes} ${copy("minutes")}`,
                detail: formatPrice(rate.cents, language),
              }))}
              onChange={value => {
                const rate = sessionRates.find(item => String(item.minutes) === value);
                if (rate) changeDuration(rate.minutes);
              }} />
          </div>
          {issue && <p className="pnb-error" role="alert">{copy(issue)}</p>}
          <BookingCalendarPicker month={month} currentMonth={currentMonth} lastMonth={lastMonth} availability={availability} groups={groups} day={day} times={times} selectedTime={selectedTime} hour12={hour12} changeMonth={changeMonth} selectDay={(date)=>{setSelectedDay(date);setSelectedTime(undefined);}} selectTime={(time)=>{setSelectedTime(time);setIssue(undefined);}} changeClock={setClock} retry={()=>setReload(value=>value+1)} />
          <div className="pnb-bottom"><p className="pnb-note">{durationSummary}<br />{t("booking.payAtStudio")}</p><ActionButton type="button" className="pnb-primary" isDisabled={!selectedTime || !times.includes(selectedTime) || availability.state !== "success"} onPress={() => { setIssue(undefined); setPhase("details"); }}>{copy("continue")}</ActionButton></div>
        </>
      )}
      {phase === "details" && (
        <>
          <button type="button" className="pnb-back" onClick={() => { setIssue(undefined); setPhase("choose"); }}><LineIcon name="NavArrowLeft" size={18} />{copy("changeTime")}</button>
          <h2 className="pnb-heading" ref={stepHeading} tabIndex={-1}>{copy("detailsTitle")}</h2>
          <div className="pnb-summary"><strong>{durationSummary}</strong><span>{summaryTime}</span><span>{t("booking.payAtStudio")}</span></div>
          <form className="pnb-form" onSubmit={submit} onFocusCapture={revealModalField}>
            <Field label={copy("name")} autoComplete="name" required maxLength={120}
              value={details.name} onChange={value => updateDetails("name", value)} />
            <Field label={copy("email")} type="email" autoComplete="email" required maxLength={254}
              value={details.email} onChange={value => updateDetails("email", value)} />
            <Field label={copy("phone")} type="tel" autoComplete="tel" required maxLength={40}
              value={details.phone} onChange={value => updateDetails("phone", value)}
              hint={`${copy("phoneHint")} ${t("booking.phonePurpose")}`} />
            <Field label={copy("preferences")} rows={3} maxLength={1000}
              value={details.notes} onChange={value => updateDetails("notes", value)}
              hint={t("booking.practicalNote")} />
            {duration !== 120 && <div className="pnb-bono">
              <Check label={copy("useBono")} hint={copy("bonoNote")} selected={details.useBono}
                onChange={value => updateDetails("useBono", value)} />
            </div>}
            <p className="pnb-note">{t("booking.privacyNotice")} <a href="/privacidad" target="_blank" rel="noopener" className="psl-textlink">{t("booking.privacyLink")}</a></p>
            {issue && <p className="pnb-error" role="alert">{copy(issue)}</p>}
            <div className="pnb-bottom"><p className="pnb-note">{details.useBono && duration !== 120 ? copy("bonoPayment") : `${price} · ${t("booking.payAtStudio")}`}</p><ActionButton type="submit" className="pnb-primary">{copy("confirm")}</ActionButton></div>
          </form>
        </>
      )}
      {phase === "checking" && (
        <div className="pnb-result">
          <h2 className="pnb-heading" ref={stepHeading} tabIndex={-1}>{busy ? copy("submitting") : copy("checkingTitle")}</h2>
          <p role="status">{busy ? copy("submittingBody") : copy("checkingBody")}</p>
          <p className="pnb-note">{durationSummary}<br />{summaryTime}</p>
          {issue && <p className="pnb-error" role="alert">{copy(issue)}</p>}
          {!busy && <><ActionButton type="button" className="pnb-primary" onPress={retryChecking}>{copy("checkBooking")}</ActionButton>{issue === "notFound" && <button type="button" className="pnb-secondary" onClick={bookAgain}>{copy("startAgain")}</button>}<a href={emailLink} className="psl-textlink">{copy("contact")}</a></>}
        </div>
      )}
      {phase === "confirmed" && receipt && (
        <div className="pnb-result">
          <div className="pnb-check" aria-hidden="true"><LineIcon name="Check" /></div>
          <h2 className="pnb-heading" ref={stepHeading} tabIndex={-1}>{copy("confirmedTitle")}</h2>
          <div className="pnb-summary"><strong>{receipt.duration} {copy("minutes")} · {formatPrice(rateFor(receipt.duration).cents, language)}</strong><span>{formatDay(madridDay(receipt.start))} · {formatTime(receipt.start)}</span><span>{receipt.useBono ? copy("bonoPayment") : t("booking.payAtStudio")}</span></div>
          <p role="status">{t(management.mailEnabled ? "booking.calendarInvitation" : "booking.confirmation")}</p>
          <p className="pnb-note">{copy(management.mailEnabled?"manageEmailPluma":"manageEmail")}</p>
          {management.url&&<a href={management.url} className="psl-button pnb-primary pnb-manage-link">{copy("manageLink")}</a>}
          <button type="button" className="pnb-secondary" onClick={bookAgain}>{copy("anotherBooking")}</button>
        </div>
      )}
    </section>
  );
}
