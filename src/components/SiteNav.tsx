import {
  forwardRef,
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { createPortal } from "react-dom";
import { Button, ToggleButton } from "react-aria-components";
import "./SiteNav.css";
import { Link, useLocation } from "react-router-dom";
import { useLanguage } from "../context/LanguageContext";
import { BookingAction } from "./BookingAction";
import { RetreatProposalAction } from "./RetreatProposalAction";
import { retreatsReady } from "../config/readiness";

const ASSET_BASE = "/pluma-hero/assets/";

const LINKS = {
  home: "/",
  about: "/about",
  reviews: "/reviews",
  events: "/retreats",
  prices: "/pricing",
  vouchers: "/member-card",
} as const;

type SiteNavProps = {
  /** When true, hero intro may fade this bar in via `[data-ph-hero-navigation]`. */
  heroLinked?: boolean;
};

/** Fixed bottom bar for every route, portaled to `document.body` so page
 * stacking contexts cannot paint over it. */
export const SiteNav = forwardRef<HTMLElement, SiteNavProps>(function SiteNav(
  { heroLinked = false },
  ref,
) {
  const { language, setLanguage, t } = useLanguage();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLElement | null>(null);
  const menuRef = useRef<HTMLButtonElement>(null);
  const firstLinkRef = useRef<HTMLAnchorElement>(null);
  const drawerId = useId();

  useEffect(() => {
    setOpen(false);
  }, [location.pathname, location.hash, location.search]);

  useEffect(() => {
    if (!open) return;
    firstLinkRef.current?.focus({ preventScroll: true });

    const onPointer = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        menuRef.current?.focus({ preventScroll: true });
      }
    };

    document.addEventListener("pointerdown", onPointer, true);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer, true);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const setRefs = (node: HTMLElement | null) => {
    rootRef.current = node;
    if (typeof ref === "function") ref(node);
    else if (ref) ref.current = node;
  };

  const closeMenu = () => setOpen(false);

  const current = (path: string) => {
    const here =
      location.pathname.length > 1
        ? location.pathname.replace(/\/+$/, "")
        : location.pathname;
    return here === path ? ("page" as const) : undefined;
  };

  const onHomeClick = () => {
    closeMenu();
    if (location.pathname !== "/") return;
    const behavior = window.matchMedia("(prefers-reduced-motion: reduce)")
      .matches
      ? "auto"
      : "smooth";
    window.scrollTo({ top: 0, left: 0, behavior });
  };

  const destinations = (
    <>
      <Link
        ref={firstLinkRef}
        to={LINKS.home}
        aria-current={current(LINKS.home)}
        onClick={onHomeClick}
      >
        {t("nav.home")}
      </Link>
      <Link
        to={LINKS.about}
        aria-current={current(LINKS.about)}
        onClick={closeMenu}
      >
        {t("nav.about")}
      </Link>
      <Link
        to={LINKS.reviews}
        aria-current={current(LINKS.reviews)}
        onClick={closeMenu}
      >
        {t("nav.reviews")}
      </Link>
      {retreatsReady ? (
        <Link
          to={LINKS.events}
          aria-current={current(LINKS.events)}
          onClick={closeMenu}
        >
          {t("nav.events")}
        </Link>
      ) : null}
      <Link
        to={LINKS.prices}
        aria-current={current(LINKS.prices)}
        onClick={closeMenu}
      >
        {t("nav.pricing")}
      </Link>
      <Link
        to={LINKS.vouchers}
        aria-current={current(LINKS.vouchers)}
        onClick={closeMenu}
      >
        {t("nav.bonos")}
      </Link>
    </>
  );

  const nav = (
    <>
      <Link
        className="ph-home"
        to={LINKS.home}
        aria-label={t("nav.homeLabel")}
        onClick={onHomeClick}
      >
        <span className="ph-home__mark" aria-hidden="true">
          <img
            className="ph-home__wordmark"
            src={asset("wordmark.svg")}
            width="1015"
            height="350"
            alt=""
          />
          <img
            className="ph-home__feather"
            src={asset("feather-nav.svg")}
            width="1253"
            height="132"
            alt=""
          />
        </span>
      </Link>
      <header
        ref={setRefs}
        className="ph-nav ph-nav--site pluma-system"
        data-ph-nav
        data-ph-hero-navigation={heroLinked ? "" : undefined}
        data-open={open ? "true" : "false"}
        style={
          {
            "--ph-feather": `url("${asset("feather.svg")}")`,
          } as CSSProperties
        }
      >
      <div className="ph-drawer" id={drawerId} hidden={!open}>
        <Link
          className="ph-drawer-logo"
          to={LINKS.home}
          aria-label={t("nav.homeLabel")}
          onClick={closeMenu}
        >
          <img
            src={asset("feather-nav.svg")}
            width="1253"
            height="132"
            alt=""
            aria-hidden="true"
          />
        </Link>
        <nav aria-label={t("nav.navigation")}>{destinations}</nav>
      </div>

      <div className="ph-bar">
        <Link
          className="ph-nav-logo"
          to={LINKS.home}
          aria-label={t("nav.homeLabel")}
          onClick={closeMenu}
        >
          <img
            src={asset("logo-ink.svg")}
            width="1272"
            height="485"
            alt="pluma"
          />
        </Link>
        <nav className="ph-desktop-links" aria-label={t("nav.navigation")}>
          <Link to={LINKS.home} aria-current={current(LINKS.home)} onClick={onHomeClick}>
            {t("nav.home")}
          </Link>
          <Link to={LINKS.about} aria-current={current(LINKS.about)}>
            {t("nav.about")}
          </Link>
          <Link to={LINKS.reviews} aria-current={current(LINKS.reviews)}>
            {t("nav.reviews")}
          </Link>
          {retreatsReady ? (
            <Link to={LINKS.events} aria-current={current(LINKS.events)}>
              {t("nav.events")}
            </Link>
          ) : null}
          <Link to={LINKS.prices} aria-current={current(LINKS.prices)}>
            {t("nav.pricing")}
          </Link>
          <Link to={LINKS.vouchers} aria-current={current(LINKS.vouchers)}>
            {t("nav.bonos")}
          </Link>
        </nav>
        <div
          className="ph-languages"
          role="group"
          aria-label={t("language.label")}
        >
          {(["en", "es"] as const).map((code) => (
            <ToggleButton
              key={code}
              lang={code}
              aria-label={code === "en" ? "EN English" : "ES Español"}
              isSelected={language === code}
              onPress={() => setLanguage(code)}
            >
              {code}
            </ToggleButton>
          ))}
        </div>
        {location.pathname.replace(/\/+$/, "") === "/retreats" ? (
          <RetreatProposalAction className="ph-book" />
        ) : (
          <BookingAction label={t("sticky.label")} placement="header" className="ph-book" />
        )}
        <Button
          ref={menuRef}
          className="ph-menu"
          type="button"
          aria-label={t(open ? "nav.closeMenu" : "nav.openMenu")}
          aria-expanded={open}
          aria-controls={drawerId}
          onPress={() => setOpen((value) => !value)}
        >
          <img
            src={asset(open ? "close.svg" : "menu-01.svg")}
            width="24"
            height="24"
            alt=""
            aria-hidden="true"
          />
        </Button>
      </div>
    </header>
    </>
  );

  return createPortal(nav, document.body);
});

function asset(file: string) {
  return `${ASSET_BASE}${file}`;
}
