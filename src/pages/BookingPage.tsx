import { Link, useLocation, useSearchParams } from "react-router-dom";
import {
  BookingAftercare,
  BookingIntro,
  BookingPriceNote,
} from "../components/BookingSupport";
import { useBookingModal } from "../components/BookingModal";
import { BookingWidget } from "../components/BookingWidget";
import { ManageAppointment } from "../components/ManageAppointment";
import { PageContainer } from "../components/PageContainer";
import { PageMeta } from "../components/PageMeta";
import { parseDuration, sessionRates } from "../config/pricing";
import { useLanguage } from "../context/LanguageContext";

export function BookingPage() {
  const { t } = useLanguage();
  const { isOpen } = useBookingModal();
  const [searchParams] = useSearchParams();
  const { hash } = useLocation();
  if (hash.startsWith("#manage=")) {
    return <PageContainer wide><PageMeta page="book" /><ManageAppointment key={hash} token={hash.slice(8)} /></PageContainer>;
  }

  // Deep links preselect a duration in the shared booking widget.
  const entryDuration = parseDuration(searchParams.get("duration")) ?? undefined;

  return (
    <PageContainer wide>
      <PageMeta page="book" />

      <div className="psl-booking-page">
        <h1 className="psl-page-title">{t("booking.title")}</h1>
        <BookingIntro />
        <BookingPriceNote />

        <div className="psl-booking-embed">
          {isOpen ? null : <BookingWidget duration={entryDuration} />}
        </div>

        <BookingAftercare />

        <details className="psl-booking-more">
          <summary className="psl-textlink">{t("booking.moreInfo")}</summary>
          <div className="psl-booking-more__body">
            {sessionRates.map((rate) => (
              <p key={rate.minutes} className="psl-copy psl-copy--small">
                {t("pricing.durationMinutes", { minutes: rate.minutes })}
                {": "}
                {t(`durations.scope.${rate.minutes}`)}
              </p>
            ))}
            <p className="psl-copy psl-copy--small">{t("booking.timezone")}</p>
            <p className="psl-copy psl-copy--small">{t("durations.principle")}</p>
            <p className="psl-copy psl-copy--small">{t("booking.practicalNote")}</p>
            <p className="psl-copy psl-copy--small">{t("pricing.taxNote")}</p>
            <p className="psl-copy psl-copy--small">{t("booking.privacyNotice")}</p>
            <p className="psl-booking-privacy__links">
              <Link to="/privacidad" className="psl-textlink">
                {t("booking.privacyLink")}
              </Link>
              <Link to="/condiciones-reserva" className="psl-textlink">
                {t("durations.termsLink")}
              </Link>
            </p>
          </div>
        </details>
      </div>
    </PageContainer>
  );
}
