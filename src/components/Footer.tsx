import { Link, NavLink, useLocation } from "react-router-dom";
import { site } from "../config/site";
import { useLanguage } from "../context/LanguageContext";
import { BookingAction } from "./BookingAction";
import { RetreatProposalAction } from "./RetreatProposalAction";
import { retreatsReady } from "../config/readiness";
import { Logo } from "./Logo";

const legalLinks = [
  { to: "/aviso-legal", key: "legal.notice" },
  { to: "/privacidad", key: "legal.privacy" },
  { to: "/cookies", key: "legal.cookies" },
  { to: "/condiciones-reserva", key: "legal.terms" },
  { to: "/condiciones-bonos", key: "legal.bonoTerms" },
  { to: "/condiciones-retiro", key: "legal.retreatTerms" },
] as const;

export function Footer() {
  const year = new Date().getFullYear();
  const { t, language } = useLanguage();
  const location = useLocation();
  const onRetreats = location.pathname.replace(/\/+$/, "") === "/retreats";

  return (
    <footer className="psl-footer psl-container psl-container--wide">
      <div className="psl-footer__top">
        <div className="psl-stack">
          <NavLink to="/" className="psl-footer__brand" aria-label="pluma home">
            <Logo
              variant="fullWhite"
              className="psl-footer__brand-logo"
              alt=""
            />
          </NavLink>
          <p className="psl-copy" style={{ color: "rgb(255 255 255 / 75%)" }}>
            {t("footer.tagline")}
          </p>
          <h2>{t("footer.contactTitle")}</h2>
          <ul className="psl-stack" style={{ gap: "var(--psl-space-2)" }}>
            <li>
              <a href={`mailto:${site.email}`}>{site.email}</a>
            </li>
            {site.phone && (
              <li>
                <a href={`tel:${site.phone.replace(/\s/g, "")}`}>{site.phone}</a>
              </li>
            )}
            <li>
              <a href={site.mapsUrl} target="_blank" rel="noopener noreferrer">
                {t("footer.address")}
              </a>
            </li>
          </ul>
        </div>

        <div className="psl-footer__navs">
          <nav
            className="psl-footer__links"
            aria-label={
              language === "es" ? "Navegación del pie de página" : "Footer navigation"
            }
          >
            <Link className="psl-footer__about" to="/about">{t("nav.about")}</Link>
            <Link to="/reviews">{t("nav.reviews")}</Link>
            {retreatsReady ? (
              <Link to="/retreats">{t("nav.events")}</Link>
            ) : null}
            <Link to="/pricing">{t("nav.pricing")}</Link>
            <Link to="/member-card">{t("nav.bonos")}</Link>
            {onRetreats ? (
              <RetreatProposalAction className="psl-footer__book" />
            ) : (
              <BookingAction
                label={t("nav.book")}
                placement="footer_nav"
                className="psl-footer__book"
              />
            )}
          </nav>
          <nav
            className="psl-footer__links psl-footer__links--legal"
            aria-label={t("footer.legalTitle")}
          >
            {legalLinks
              .filter(({ to }) => retreatsReady || to !== "/condiciones-retiro")
              .map(({ to, key }) => (
                <Link key={to} to={to}>
                  {t(key)}
                </Link>
              ))}
            <a className="psl-footer__email-preferences" href={`${site.clientUpdatesUrl}?lang=${language}`}>
              {t("legal.emailPreferences")}
            </a>
          </nav>
        </div>
      </div>

      <div className="psl-footer__utility">
        <span>
          &copy; {year} {site.businessName}. {t("footer.rights")}
        </span>
        <span>
          {t("footer.owner")}: {site.ownerName}
        </span>
      </div>

      <div className="psl-footer__wordmark" aria-hidden="true">
        pluma
      </div>
    </footer>
  );
}
