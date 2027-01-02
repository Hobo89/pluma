import { FaqIcon } from "../components/FAQ";
import { LineIcon } from "../components/LineIcon";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { PageContainer } from "../components/PageContainer";
import { PageMeta } from "../components/PageMeta";
import { ReviewCard } from "../components/ReviewCard";
import { useLanguage } from "../context/LanguageContext";
import { countries, reviewsFor, type Country } from "./reviewCountries";
import type { TestimonialRecord } from "../content/testimonials";
import "./reviews.css";

function GuestCard({ item }: { item: TestimonialRecord }) {
  const { language } = useLanguage();
  const [translated, toggle] = useState(false);
  const text = item.translations?.[language];
  const { left, right, top, bottom } = item.face;
  const position = `${50 * (left + right)}% ${50 * (top + bottom)}%`;
  return (
    <div className="guest-card" style={{ "--guest-focus": position } as CSSProperties}>
      <ReviewCard {...item} {...(translated && text ? { quote: text, locale: language, translations: undefined } : {})} />
      {text && (
        <button type="button" onClick={() => toggle(!translated)}>
          {language === "es"
            ? translated ? "Ver original" : "Leer en español"
            : translated ? "Read original" : "Read in English"}
        </button>
      )}
    </div>
  );
}

export function ReviewsPage() {
  const { t, language } = useLanguage();
  const es = language === "es";
  const [selected, select] = useState<Country>("china");
  const flags = useRef<HTMLDivElement>(null);
  const studio = useRef<HTMLDialogElement>(null);
  const guests = reviewsFor(selected);
  const label = (key: Country) => key === "india" ? "India" : t(`testimonials.countries.${key}`);
  const guide = es ? "Elige una bandera para leer las opiniones de ese país." : "Choose a flag to see reviews from that country.";

  useEffect(() => {
    const row = flags.current;
    const active = row?.querySelector("button[aria-pressed=true]");
    if (row && active) {
      row.scrollLeft += active.getBoundingClientRect().left - row.getBoundingClientRect().left
        + (active.clientWidth - row.clientWidth) / 2;
    }
  }, [selected, language]);

  const questions = [
    [t("faq.visit.question"), t("faq.visit.answer")],
    es
      ? ["¿Puedo pedir un cambio de presión?", "Claro. Puedes pedirme menos presión, cambiar de zona o parar en cualquier momento. También te iré preguntando cómo te sientes."]
      : ["Can I ask for a different pressure?", "Of course. You can ask me to go lighter, work on a different area or stop at any point. I’ll check in with you too."],
    [t("faq.location.question"), t("faq.location.answer")],
    es
      ? ["¿Puedo regalar un masaje?", "Sí. En la página de regalos puedes elegir un masaje o un bono de varias sesiones."]
      : ["Can I give someone a massage?", "Yes. Choose a single massage or a pass for several visits on the gifts page."],
  ];

  return (
    <PageContainer wide>
      <PageMeta page="reviews" />
      <div className="guest-reviews">
        <h1 className="psl-page-title">
          {es ? "De todo el mundo" : "From around the world"}<br />
          {es ? "a " : "to "}<span>València.</span>
        </h1>
        <p className="psl-copy">{es
          ? "Personas de 9 países han compartido su experiencia en 6 idiomas."
          : "Guests from 9 countries shared their experiences in 6 languages."}</p>
        <div className="guest-map">
          <svg viewBox="0 0 1000 480" aria-hidden="true">
            {countries.map(([key, , x, y, cx, cy], index) => {
              const route = `M${x} ${y} Q${cx} ${cy} 499 158`;
              return (
                <g key={key} onClick={() => select(key)} opacity={key === selected ? 1 : 0.55}>
                  <mask id={`route-${key}`} maskUnits="userSpaceOnUse" x="0" y="0" width="1000" height="480">
                    <path d={route} fill="none" stroke="white" strokeWidth="9" pathLength="1"
                      strokeDasharray="1 1" style={{ animationDelay: index * 80 + "ms" }} />
                  </mask>
                  <path d={route} mask={`url(#route-${key})`} fill="none" stroke="#923710"
                    strokeWidth="3" strokeLinecap="round" strokeDasharray=".1 7" />
                  <circle cx={x} cy={y} r={key === selected ? 8 : 5} fill={key === selected ? "#ff5e20" : "#903611"} stroke="white" />
                  <circle cx={x} cy={y} r="10" fill="transparent" />
                </g>
              );
            })}
            <circle cx="499" cy="158" r="7" stroke="white" fill="#ff5e20" />
          </svg>
          <button type="button" aria-haspopup="dialog" aria-label={es ? "Conoce el estudio de Stephen" : "Meet Stephen in the studio"}
            onClick={() => studio.current?.showModal()}>
            <img src="/assets/images/stephen.jpg" alt="" />València
          </button>
        </div>
        <dialog ref={studio} aria-labelledby="guest-welcome" className="guest-dialog">
          <button type="button" onClick={() => studio.current?.close()} aria-label={es ? "Cerrar" : "Close"}><LineIcon name="Xmark" size={20} /></button>
          <img src="/assets/images/stephen.jpg" alt={es ? "Stephen dando un masaje" : "Stephen giving a massage"} />
          <h2 id="guest-welcome">{es ? "Te doy la bienvenida a mi estudio." : "Welcome to my studio."}</h2>
          <p>{es ? "Cuéntame qué te vendría bien hoy, aunque solo sea un poco de silencio. Podemos ajustar la presión o hacer una pausa cuando quieras."
            : "Tell me what would feel good today, even if it’s just a little quiet. We can change the pressure or pause at any time."}</p>
          <p>Stephen</p>
        </dialog>
        <p>{guide}</p>
        <div className="guest-flags" ref={flags} role="group" aria-label={guide}>
          {countries.map(([key, flag]) => (
            <button key={key} type="button" aria-pressed={key === selected} aria-controls="guest-stories" onClick={() => select(key)}>
              <span aria-hidden="true">{flag}</span>{label(key)}
            </button>
          ))}
        </div>
        <section id="guest-stories" aria-label={label(selected)} aria-live="polite">
          <div className="guest-wall" key={selected} style={{ maxWidth: Math.min(3, guests.length) * 330 }}>
            {guests.map(item => (
              <GuestCard key={item.id + language} item={item} />
            ))}
          </div>
        </section>
        <section className="guest-split">
          <div>
            <h2>{es ? "Quienes visitan el estudio" : "Studio guests"}</h2>
            <p>{es ? "Mi estudio es un espacio acogedor para la comunidad LGBT. Vengas por lo que vengas, empezaremos hablando de lo que te hace sentir bien."
              : "My studio is LGBT-friendly. Whatever brings you here, we’ll start by talking about what feels right for you."}</p>
          </div>
          <div className="guest-chart">
            <div><strong>67%</strong>{es ? "Mujeres" : "Women"}</div>
            <div className="guest-ring"><img src="/assets/images/pluma-logo-full-white.svg" alt="pluma" /></div>
            <div><strong>33%</strong>{es ? "Hombres" : "Men"}</div>
          </div>
        </section>
        <section className="guest-faq">
          <h2>{es ? "Antes de tu visita" : "Before your visit"}</h2>
          <div>
            {questions.map(([question, answer]) => (
              <details key={question}><summary>{question}<FaqIcon /></summary><p>{answer}</p></details>
            ))}
            <div className="guest-actions">
              <Link className="psl-button" to="/book">{es ? "reservar un masaje" : "book a massage"}</Link>
              <Link className="psl-button psl-button--ghost" to="/member-card">{es ? "hacer un regalo" : "buy a gift"}</Link>
            </div>
          </div>
        </section>
      </div>
    </PageContainer>
  );
}
