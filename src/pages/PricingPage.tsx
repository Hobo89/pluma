import { Link } from "react-router-dom";
import { PageContainer } from "../components/PageContainer";
import { PageMeta } from "../components/PageMeta";
import { PricingVoucherInvite } from "../components/PricingVoucherInvite";
import { SessionCards } from "../components/SessionCards";
import { sessionRates, voucherCards } from "../config/pricing";
import { useLanguage } from "../context/LanguageContext";
import { formatPrice } from "../lib/money";

export function PricingPage() {
  const { t, language } = useLanguage();

  return (
    <PageContainer>
      <PageMeta page="pricing" />

      <section
        className="psl-pricing-section"
        aria-labelledby="pricing-single-heading"
      >
        <div className="psl-section-head psl-section-head--stack">
          <h1 id="pricing-single-heading" className="psl-page-title">
            {t("pricing.singleTitle")}
          </h1>
          <p className="psl-copy">{t("durations.principle")}</p>
        </div>

        <SessionCards placement="pricing" headingIdPrefix="pricing" />

        <div className="psl-legal__table-wrap">
          <h2 className="psl-copy">{t("pricing.sessionTableTitle")}</h2>
          <table className="psl-legal__table">
            <thead>
              <tr>
                <th scope="col">{t("pricing.tableLength")}</th>
                <th scope="col">{t("pricing.tableScope")}</th>
                <th scope="col">{t("pricing.tablePrice")}</th>
              </tr>
            </thead>
            <tbody>
              {sessionRates.map((rate) => (
                <tr key={rate.minutes}>
                  <th scope="row">
                    {t("pricing.durationMinutes", { minutes: rate.minutes })}
                  </th>
                  <td>{t(`durations.scope.${rate.minutes}`)}</td>
                  <td>{formatPrice(rate.cents, language)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="psl-legal__table-wrap">
          <h2 className="psl-copy">{t("pricing.passTableTitle")}</h2>
          <table className="psl-legal__table">
            <thead>
              <tr>
                <th scope="col">{t("pricing.tableSessions")}</th>
                <th scope="col">{t("pricing.tableLength")}</th>
                <th scope="col">{t("pricing.tableTotal")}</th>
                <th scope="col">{t("pricing.tablePerSession")}</th>
              </tr>
            </thead>
            <tbody>
              {voucherCards.flatMap((card) =>
                card.rates.map((rate) => (
                  <tr key={`${card.sessions}-${rate.minutes}`}>
                    <th scope="row">{card.sessions}</th>
                    <td>
                      {t("pricing.durationMinutes", { minutes: rate.minutes })}
                    </td>
                    <td>{formatPrice(rate.totalCents, language)}</td>
                    <td>{formatPrice(rate.perSessionCents, language)}</td>
                  </tr>
                )),
              )}
            </tbody>
          </table>
        </div>

        <p className="psl-copy psl-copy--small psl-pricing-terms">
          {t("pricing.taxNote")}{" "}
          <Link to="/condiciones-reserva" className="psl-textlink">
            {t("durations.termsLink")}
          </Link>
        </p>
      </section>

      <PricingVoucherInvite />
    </PageContainer>
  );
}
