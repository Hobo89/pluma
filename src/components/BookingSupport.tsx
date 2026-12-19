import { useState } from "react";
import { Link } from "react-router-dom";
import { sessionRates } from "../config/pricing";
import { nativeBookingEnabled } from "../config/nativeBooking";
import { studioMapEmbedUrl } from "../config/site";
import { useLanguage } from "../context/LanguageContext";
import { formatPrice } from "../lib/money";

export function BookingIntro() {
  const { t } = useLanguage();

  return (
    <div className="psl-booking-intro">
      <p className="psl-copy psl-copy--small psl-booking-dialog__note">
        {t("booking.intro")}
      </p>
      <p className="psl-copy psl-copy--small psl-booking-dialog__access">
        {t("booking.access")}
      </p>
    </div>
  );
}

export function BookingPriceNote() {
  const { t, language } = useLanguage();
  const prices = sessionRates
    .map(
      (rate) =>
        `${t("pricing.durationMinutes", { minutes: rate.minutes })} ${formatPrice(rate.cents, language)}`,
    )
    .join(" · ");

  return (
    <p className="psl-copy psl-copy--small psl-booking-price-note">
      {prices}. {t("booking.payAtStudio")} {t("booking.bonoRestriction")}
    </p>
  );
}

export function BookingAftercare() {
  const { t, language } = useLanguage();
  const [mapOpen, setMapOpen] = useState(false);

  return (
    <div className="psl-booking-aftercare">
      <p className="psl-copy psl-copy--small psl-booking-dialog__note">
        {t(nativeBookingEnabled ? "booking.nativeConfirmation" : "booking.confirmation")}
      </p>
      <details className="psl-booking-dialog__info">
        <summary className="psl-textlink">{t("booking.phoneDisclosure")}</summary>
        <p className="psl-copy psl-copy--small psl-booking-dialog__note">
          {t("booking.phonePurpose")}
        </p>
      </details>
      <p className="psl-copy psl-copy--small psl-booking-dialog__note">
        {t("booking.wallet")}
      </p>
      <Link to="/member-card" className="psl-textlink">
        {t("booking.walletLink")}
      </Link>
      <details
        className="psl-booking-dialog__map-disclosure"
        open={mapOpen}
        onToggle={(event) => {
          setMapOpen(event.currentTarget.open);
        }}
      >
        <summary className="psl-textlink">{t("booking.mapAction")}</summary>
        {mapOpen ? (
          <div className="psl-booking-dialog__map">
            <iframe
              title={t("booking.mapTitle")}
              src={studioMapEmbedUrl(language)}
              width="100%"
              height="240"
              loading="lazy"
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen
            />
          </div>
        ) : null}
      </details>
    </div>
  );
}
