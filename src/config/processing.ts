/**
 * Record of processing carried out through this website.
 *
 * Built from what the code actually does and what the site actually loads, not
 * from a template. Payment and wallet services are absent because none are
 * connected; they must be added here at the same time as they are integrated.
 *
 * Each field holds a translation key so the table renders in both languages.
 */

export type ProcessingEntry = {
  id: string;
  data: { en: string; es: string };
  purpose: { en: string; es: string };
  basis: { en: string; es: string };
  recipients: { en: string; es: string };
  retention: { en: string; es: string };
  /** True when the entry depends on an owner answer that is still missing. */
  pending?: boolean;
};

export const processingInventory: readonly ProcessingEntry[] = [
  {
    id: "bono-communication-preferences",
    data: {
      en: "Verified email, Wallet delivery preference, communication choices, collection notice and objections",
      es: "Correo verificado, preferencias de entrega en Wallet, preferencias de comunicación, aviso de recogida y oposiciones",
    },
    purpose: {
      en: "Managing optional communications, respecting your choices and verifying similar-service email eligibility",
      es: "Gestionar comunicaciones opcionales, respetar tus preferencias y comprobar la posibilidad de enviar correos sobre servicios similares",
    },
    basis: {
      en: "Consent for optional updates and Wallet alerts. Documented legitimate interests and LSSI Article 21.2 for qualifying existing-customer email offers",
      es: "Consentimiento para novedades y avisos opcionales de Wallet. Interés legítimo documentado y artículo 21.2 de la LSSI para ofertas por correo a clientes que cumplan los requisitos",
    },
    recipients: { en: "pluma and the relevant email, Wallet and hosting providers", es: "pluma y los proveedores de correo, Wallet y alojamiento correspondientes" },
    retention: { en: "For as long as needed to administer preferences, respect objections and demonstrate the basis for communications", es: "Durante el tiempo necesario para gestionar las preferencias, respetar las oposiciones y acreditar la base de las comunicaciones" },
  },
  {
    id: "booking",
    data: {
      en: "Name, email address, selected date, time and session length",
      es: "Nombre, correo electrónico, fecha, hora y duración de la sesión",
    },
    purpose: {
      en: "Arranging, confirming and carrying out your appointment",
      es: "Organizar, confirmar y realizar tu cita",
    },
    basis: {
      en: "Performance of a contract at your request (GDPR Art. 6(1)(b))",
      es: "Ejecución de un contrato a petición tuya (art. 6.1.b RGPD)",
    },
    recipients: {
      en: "Cal.com, which holds availability and the appointment. Booking happens on pluma.life/book. A calendar invitation still arrives from hello@cal.com.",
      es: "Cal.com, que guarda la disponibilidad y la cita. La reserva se hace en pluma.life/book. La invitación de calendario sigue llegando desde hello@cal.com.",
    },
    retention: {
      en: "Pending: the retention period has not been set yet",
      es: "Pendiente: el plazo de conservación todavía no está fijado",
    },
    pending: true,
  },
  {
    id: "enquiry",
    data: {
      en: "Your email address and whatever you write in your message",
      es: "Tu dirección de correo y lo que escribas en el mensaje",
    },
    purpose: {
      en: "Answering an inquiry sent to the studio",
      es: "Responder a una consulta enviada al estudio",
    },
    basis: {
      en: "Steps taken at your request before a contract (GDPR Art. 6(1)(b))",
      es: "Actuaciones precontractuales a petición tuya (art. 6.1.b RGPD)",
    },
    recipients: {
      en: "The email provider that hosts the pluma inbox",
      es: "El proveedor de correo que aloja el buzón de pluma",
    },
    retention: {
      en: "Pending: the retention period has not been set yet",
      es: "Pendiente: el plazo de conservación todavía no está fijado",
    },
    pending: true,
  },
  {
    id: "preferences",
    data: {
      en: "Chosen language",
      es: "Idioma elegido",
    },
    purpose: {
      en: "Remembering the display preference you selected",
      es: "Recordar la preferencia de visualización que elegiste",
    },
    basis: {
      en: "Strictly necessary to provide a feature you asked for; stored in your browser only",
      es: "Estrictamente necesario para una función que has solicitado; se guarda solo en tu navegador",
    },
    recipients: {
      en: "Nobody. The values never leave your device",
      es: "Nadie. Los valores no salen de tu dispositivo",
    },
    retention: {
      en: "Until you clear your browser data for this site",
      es: "Hasta que borres los datos del navegador para este sitio",
    },
  },
  {
    id: "hosting",
    data: {
      en: "IP address, meaning internet protocol address, and browser request details, in standard server logs",
      es: "Dirección IP, es decir, la dirección de protocolo de internet, y datos de la petición, en registros estándar del servidor",
    },
    purpose: {
      en: "Delivering the website and keeping it secure",
      es: "Servir el sitio web y mantenerlo seguro",
    },
    basis: {
      en: "Legitimate interest in operating a working, secure website (GDPR Art. 6(1)(f))",
      es: "Interés legítimo en operar un sitio web seguro y funcional (art. 6.1.f RGPD)",
    },
    recipients: {
      en: "GitHub Pages, which hosts the site",
      es: "GitHub Pages, que aloja el sitio",
    },
    retention: {
      en: "Pending: the host’s log retention has not been confirmed",
      es: "Pendiente: no se ha confirmado la conservación de registros del proveedor",
    },
    pending: true,
  },
  {
    id: "fonts",
    data: {
      en: "IP address, meaning internet protocol address, and browser details, sent when fonts are requested",
      es: "Dirección IP y datos del navegador, al solicitar las tipografías",
    },
    purpose: {
      en: "Loading the display and body typefaces",
      es: "Cargar las tipografías de titulares y texto",
    },
    basis: {
      en: "Legitimate interest in presenting the site as designed (GDPR Art. 6(1)(f))",
      es: "Interés legítimo en presentar el sitio tal como está diseñado (art. 6.1.f RGPD)",
    },
    recipients: {
      en: "Google Fonts (fonts.googleapis.com, fonts.gstatic.com)",
      es: "Google Fonts (fonts.googleapis.com, fonts.gstatic.com)",
    },
    retention: {
      en: "Set by Google. Self-hosting the fonts would remove this entirely",
      es: "Lo determina Google. Alojar las tipografías eliminaría esto por completo",
    },
    pending: true,
  },
];
