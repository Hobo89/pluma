import {
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { Link } from "react-router-dom";
import { Button, FieldError, Input, Label, TextArea, TextField } from "react-aria-components";
import { ActionButton } from "../design-system/controls";
import { BlurUpImage } from "../components/BlurUpImage";
import { PageMeta } from "../components/PageMeta";
import { site } from "../config/site";
import { useLanguage } from "../context/LanguageContext";
import {
  eventEnquiryErrors,
  submitEventEnquiry,
  type EventEnquiryField,
  type EventEnquiryInput,
} from "../lib/eventEnquiry";
import { registerRetreatEnquiryOpener } from "../lib/retreatEnquiryOpen";

const EMPTY: EventEnquiryInput = {
  name: "",
  email: "",
  location: "",
  when: "",
  guests: "",
  gathering: "",
  plans: "",
};

const SOCIALS = [
  {
    href: "https://www.instagram.com/annamichalskaart/",
    labelKey: "events.organiser.instagram",
    Icon: InstagramIcon,
  },
  {
    href: "https://www.facebook.com/annamichalskaartist/",
    labelKey: "events.organiser.facebook",
    Icon: FacebookIcon,
  },
  {
    href: "https://www.michalska.co.uk/",
    labelKey: "events.organiser.website",
    Icon: WebsiteIcon,
  },
] as const;

export function EventsPage() {
  const { t, language } = useLanguage();
  const formId = useId();
  const firstInvalidRef = useRef<EventEnquiryField | undefined>(undefined);
  const restoreFocusRef = useRef<HTMLElement | null>(null);
  const submittingRef = useRef(false);
  const [formOpen, setFormOpen] = useState(false);
  const [values, setValues] = useState<EventEnquiryInput>(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<EventEnquiryField, string>>>(
    {},
  );
  const [draftOpened, setDraftOpened] = useState(false);

  const openForm = (opener?: HTMLElement | null) => {
    restoreFocusRef.current =
      opener ??
      (document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null);
    setFormOpen(true);
  };

  useEffect(() => {
    if (!formOpen) {
      restoreFocusRef.current?.focus();
      restoreFocusRef.current = null;
      return;
    }
    const behavior = window.matchMedia("(prefers-reduced-motion: reduce)")
      .matches
      ? "auto"
      : "smooth";
    document.getElementById(formId)?.scrollIntoView({ behavior, block: "start" });
    document.getElementById("events-name")?.focus({ preventScroll: true });
  }, [formId, formOpen]);

  useEffect(() => {
    if (!firstInvalidRef.current) return;
    document.getElementById(`events-${firstInvalidRef.current}`)?.focus();
    firstInvalidRef.current = undefined;
  }, [errors]);

  const closeForm = () => {
    setFormOpen(false);
    submittingRef.current = false;
    setDraftOpened(false);
  };

  const openFormRef = useRef(openForm);
  openFormRef.current = openForm;

  useEffect(() => {
    registerRetreatEnquiryOpener((opener) => openFormRef.current(opener));
    return () => registerRetreatEnquiryOpener(null);
  }, []);

  const update = (field: EventEnquiryField, value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
    setDraftOpened(false);
    submittingRef.current = false;
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submittingRef.current) return;

    const nextErrors = eventEnquiryErrors(values);
    setErrors(nextErrors);
    const firstInvalid = (
      ["name", "email", "location", "when", "guests"] as const
    ).find((field) => nextErrors[field]);
    if (firstInvalid) {
      firstInvalidRef.current = firstInvalid;
      return;
    }

    submittingRef.current = true;
    const result = submitEventEnquiry(values, language);
    window.location.href = result.mailto;
    setDraftOpened(true);
  };

  return (
    <div className="psl-page psl-container psl-events pluma-system">
      <PageMeta page="events" />

      <section className="psl-events__hero">
        <div className="psl-events__hero-copy">
          <p className="psl-events__region">{t("events.hero.region")}</p>
          <h1 className="psl-display psl-events__title">{t("events.hero.title")}</h1>
          <p className="psl-copy psl-events__lead">{t("events.hero.support")}</p>
          <p className="psl-events__facts">{t("events.hero.facts")}</p>
          <ActionButton
            type="button"
            aria-expanded={formOpen}
            aria-controls={formId}
            onPress={event => openForm(event.target instanceof HTMLElement ? event.target : null)}
          >
            {t("events.request.button")}
          </ActionButton>
        </div>
        <BlurUpImage
          className="psl-events__hero-photo"
          src="/assets/images/events/poolside.jpg"
          alt={t("events.hero.poolAlt")}
          width={788}
          height={1400}
          eager
          sizes="(max-width: 767px) 100vw, 46vw"
        />
      </section>

      <section className="psl-events__planning" aria-labelledby="events-planning">
        <h2 id="events-planning" className="psl-title">
          {t("events.planning.title")}
        </h2>
        <dl className="psl-events__bento">
          <div className="psl-events__plan-card">
            <dt>
              <span className="psl-events__plan-icon" aria-hidden="true">
                <HouseIcon />
              </span>
              <span>{t("events.planning.space.title")}</span>
            </dt>
            <dd>{t("events.planning.space.body")}</dd>
          </div>
          <div className="psl-events__plan-card">
            <dt>
              <span className="psl-events__plan-icon" aria-hidden="true">
                <QuoteIcon />
              </span>
              <span>{t("events.planning.quote.title")}</span>
            </dt>
            <dd>
              {t("events.planning.quote.body")}
              <Link to="/condiciones-retiro" className="psl-textlink psl-events__policy">
                {t("events.planning.policy")}
              </Link>
            </dd>
          </div>
          <div className="psl-events__plan-card psl-events__plan-card--schedule">
            <dt>
              <span className="psl-events__plan-icon" aria-hidden="true">
                <CalendarIcon />
              </span>
              <span>{t("events.planning.schedule.title")}</span>
            </dt>
            <dd>{t("events.planning.schedule.body")}</dd>
          </div>
        </dl>
      </section>

      <section className="psl-events__story" aria-label={t("events.organiser.kind")}>
        <BlurUpImage
          className="psl-events__portrait"
          src="/testimonials/organiser.jpg"
          alt={t("events.organiser.photoAlt")}
          width={1028}
          height={1216}
          sizes="(max-width: 767px) 210px, 260px"
        />
        <div>
          <blockquote className="psl-events__quote">
            {t("events.organiser.quote")}
          </blockquote>
          <p className="psl-events__host-name">{t("events.organiser.name")}</p>
          <p className="psl-events__host-meta">{t("events.organiser.role")}</p>
          <div className="psl-events__socials">
            {SOCIALS.map(({ href, labelKey, Icon }) => (
              <a
                key={href}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={t(labelKey)}
                title={t(labelKey)}
              >
                <Icon />
              </a>
            ))}
          </div>
        </div>
      </section>

      <section className="psl-events__enquire" aria-labelledby="events-enquiry-title">
        <h2 id="events-enquiry-title" className="psl-title">
          {t("events.request.title")}
        </h2>
        <p className="psl-copy">{t("events.request.body")}</p>
        <div hidden={formOpen}>
          <ActionButton
            type="button"
            aria-expanded={formOpen}
            aria-controls={formId}
            onPress={event => openForm(event.target instanceof HTMLElement ? event.target : null)}
          >
            {t("events.request.button")}
          </ActionButton>
        </div>
      </section>

      <section
        id={formId}
        className="psl-events__form"
        aria-labelledby="events-form-title"
        hidden={!formOpen}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.preventDefault();
            closeForm();
          }
        }}
      >
        <div className="psl-events__form-head">
          <div>
            <h2 id="events-form-title">{t("events.form.title")}</h2>
            <p className="psl-copy">{t("events.form.intro")}</p>
          </div>
          <Button
            type="button"
            className="psl-events__close"
            aria-label={t("events.form.close")}
            onPress={closeForm}
          >
            ×
          </Button>
        </div>

        <form noValidate onSubmit={onSubmit}>
          <div className="psl-events__fields">
            {(["name", "email", "location", "when", "guests", "plans"] as const).map(field => {
              const key = field === "location" ? "where" : field;
              const error = errors[field];
              const props = {
                id: `events-${field}`,
                className: "pluma-input",
                placeholder: t(`events.form.${key}Placeholder`),
              };
              return (
                <TextField
                  key={field}
                  className={field === "plans" ? "pluma-field psl-events__field--wide" : "pluma-field"}
                  name={field}
                  type={field === "email" ? "email" : "text"}
                  autoComplete={field === "name" || field === "email" ? field : undefined}
                  inputMode={field === "guests" ? "numeric" : field === "email" ? "email" : undefined}
                  isRequired={field !== "plans"}
                  isInvalid={Boolean(error)}
                  validationBehavior="aria"
                  value={values[field]}
                  onChange={value => update(field, value)}
                >
                  <Label>{t(`events.form.${key}`)}</Label>
                  {field === "plans" ? <TextArea {...props} rows={3} /> : <Input {...props} />}
                  {error && <FieldError className="psl-events__error">{t(error)}</FieldError>}
                </TextField>
              );
            })}
          </div>

          <div className="psl-events__submit">
            <ActionButton type="submit">
              {t("events.form.submit")}
            </ActionButton>
            <p>{t("events.form.deposit")}</p>
          </div>
          <p className="psl-events__preview">
            {t("events.form.emailDraft", { email: site.email })}
          </p>
          <p className="psl-copy psl-copy--small">
            <Link to="/privacidad" className="psl-textlink">
              {t("booking.privacyLink")}
            </Link>
          </p>
          {draftOpened ? (
            <p className="psl-events__preview" role="status">
              {t("events.form.emailOpened", { email: site.email })}
            </p>
          ) : null}
        </form>
      </section>
    </div>
  );
}

function HouseIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M3 10.5 12 3l9 7.5M5 10v10h14V10M10 20v-6h4v6" />
      <path d="M9 10h6" />
    </svg>
  );
}

function QuoteIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M6 3.5h8l4 4V20a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1zM14 3.5V8h4" />
      <path d="M13.5 11.5a3 3 0 1 0 0 5M9 13h3.5M9 15h3.5" />
    </svg>
  );
}

function CalendarIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="3.5" y="5.5" width="17" height="15" rx="2" />
      <path d="M7.5 3.5v4M16.5 3.5v4M3.5 10h17M8 15h3l2 2 3-4" />
    </svg>
  );
}

function InstagramIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.25" cy="6.75" r=".9" fill="currentColor" stroke="none" />
    </svg>
  );
}

function FacebookIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="currentColor"
        stroke="none"
        d="M14.4 22v-9h3l.45-3.5H14.4V7.25c0-1 .28-1.7 1.74-1.7H18V2.42A25 25 0 0 0 15.29 2c-2.7 0-4.55 1.65-4.55 4.68V9.5H7.7V13h3.04v9z"
      />
    </svg>
  );
}

function WebsiteIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <ellipse cx="12" cy="12" rx="4" ry="9" />
      <path d="M3 12h18" />
    </svg>
  );
}
