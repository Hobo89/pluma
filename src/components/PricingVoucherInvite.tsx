import { Link } from "react-router-dom";
import { useLanguage } from "../context/LanguageContext";
import { useScrollFill } from "../lib/useScrollFill";
import { BrandMarkedHeading } from "./BrandMarkedHeading";

/** Same illustrated voucher artwork as the Gifts & Passes page. */
const inviteCards = [
  {
    id: "fiery",
    src: "/vouchers/card4.webp",
    width: 960,
    height: 612,
    from: "left",
  },
  {
    id: "fire",
    src: "/vouchers/card0.webp",
    width: 960,
    height: 610,
    from: "right",
  },
  {
    id: "flower",
    src: "/vouchers/card3.webp",
    width: 960,
    height: 610,
    from: "left",
  },
  {
    id: "palm",
    src: "/vouchers/card1.webp",
    width: 960,
    height: 610,
    from: "right",
  },
] as const;

export function PricingVoucherInvite() {
  const { t } = useLanguage();
  const ref = useScrollFill<HTMLElement>({
    property: "--psl-scatter",
    start: 1.05,
    end: 0.42,
  });

  return (
    <section
      ref={ref}
      className="psl-pricing-section psl-pricing-invite"
      aria-labelledby="pricing-voucher-heading"
    >
      <div className="psl-pricing-invite__stage" aria-hidden="true">
        {inviteCards.map((card) => (
          <img
            key={card.id}
            src={card.src}
            alt=""
            width={card.width}
            height={card.height}
            decoding="async"
            draggable={false}
            className={`psl-pricing-invite__card psl-pricing-invite__card--${card.id} psl-pricing-invite__card--${card.from}`}
          />
        ))}
      </div>
      <div className="psl-pricing-invite__copy">
        <BrandMarkedHeading
          id="pricing-voucher-heading"
          className="psl-title psl-pricing-invite__title"
          text={t("pricing.inviteTitle")}
          word={t("pricing.inviteHighlight")}
        />
        <p className="psl-copy psl-pricing-invite__support">
          {t("pricing.inviteSupport")}
        </p>
        <Link to="/member-card" className="psl-button">
          {t("pricing.inviteCta")}
        </Link>
      </div>
    </section>
  );
}
