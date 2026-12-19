/** Must stay aligned with `site.email`, the public enquiry inbox. */
export const EVENT_ENQUIRY_INBOX = "hello@pluma.life";

function enquiryMailto(subject: string, body: string): string {
  return `mailto:${EVENT_ENQUIRY_INBOX}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export const EVENT_ENQUIRY_STATUS = "New enquiry" as const;

export type EventEnquiryInput = {
  name: string;
  email: string;
  location: string;
  when: string;
  guests: string;
  gathering: string;
  plans: string;
};

export type EventEnquiryField = keyof EventEnquiryInput;

export type EventEnquiryErrors = Partial<Record<EventEnquiryField, string>>;

export type EventEnquiryRecord = {
  name: string;
  email: string;
  location: string;
  when: string;
  guests: number;
  gathering: string;
  plans: string;
  submittedAt: string;
  status: typeof EVENT_ENQUIRY_STATUS;
};

export type EventEnquirySubmission = {
  delivered: false;
  reason: "email-draft";
  record: EventEnquiryRecord;
  mailto: string;
  inbox: string;
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const ERROR_KEYS: Record<
  Exclude<EventEnquiryField, "gathering" | "plans">,
  string
> = {
  name: "events.form.errors.name",
  email: "events.form.errors.email",
  location: "events.form.errors.location",
  when: "events.form.errors.when",
  guests: "events.form.errors.guests",
};

export function validGuestCount(value: string): boolean {
  const trimmed = value.trim();
  if (!/^\d+$/.test(trimmed)) return false;
  const count = Number(trimmed);
  return Number.isInteger(count) && count >= 3;
}

export function eventEnquiryErrors(input: EventEnquiryInput): EventEnquiryErrors {
  const errors: EventEnquiryErrors = {};
  if (!input.name.trim()) errors.name = ERROR_KEYS.name;
  if (!EMAIL.test(input.email.trim())) errors.email = ERROR_KEYS.email;
  if (!input.location.trim()) errors.location = ERROR_KEYS.location;
  if (!input.when.trim()) errors.when = ERROR_KEYS.when;
  if (!validGuestCount(input.guests)) errors.guests = ERROR_KEYS.guests;
  return errors;
}

export function toEventEnquiryRecord(
  input: EventEnquiryInput,
  submittedAt: string,
): EventEnquiryRecord {
  return {
    name: input.name.trim(),
    email: input.email.trim(),
    location: input.location.trim(),
    when: input.when.trim(),
    guests: Number(input.guests.trim()),
    gathering: input.gathering,
    plans: input.plans.trim(),
    submittedAt,
    status: EVENT_ENQUIRY_STATUS,
  };
}

export function eventEnquiryMailto(
  record: EventEnquiryRecord,
  language: "en" | "es",
): string {
  const subject =
    language === "es"
      ? `Consulta de retiro · ${record.location}`
      : `Retreat enquiry · ${record.location}`;
  const lines =
    language === "es"
      ? [
          "Hola Stephen,",
          "",
          "Me gustaría pedir una propuesta para un retiro o una estancia en villa.",
          "",
          `Nombre: ${record.name}`,
          `Correo: ${record.email}`,
          `Lugar o localidad: ${record.location}`,
          `Fechas: ${record.when}`,
          `Personas: ${record.guests}`,
          `Notas: ${record.plans || "—"}`,
        ]
      : [
          "Hello Stephen,",
          "",
          "I would like to request a proposal for a retreat or villa stay.",
          "",
          `Name: ${record.name}`,
          `Email: ${record.email}`,
          `Venue or town: ${record.location}`,
          `Dates: ${record.when}`,
          `Guests: ${record.guests}`,
          `Notes: ${record.plans || "—"}`,
        ];

  return enquiryMailto(subject, lines.join("\n"));
}

/**
 * Direct form delivery is not configured. The honest path is a labelled
 * email draft to the public enquiry inbox. The visitor still sends it.
 */
export function submitEventEnquiry(
  input: EventEnquiryInput,
  language: "en" | "es" = "en",
  submittedAt: string = new Date().toISOString(),
): EventEnquirySubmission {
  const record = toEventEnquiryRecord(input, submittedAt);
  return {
    delivered: false,
    reason: "email-draft",
    record,
    mailto: eventEnquiryMailto(record, language),
    inbox: EVENT_ENQUIRY_INBOX,
  };
}
