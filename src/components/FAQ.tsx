import { LineIcon } from "./LineIcon";
import { useLanguage } from "../context/LanguageContext";
import { CopyBlocks } from "./CopyBlocks";

const faqIds = ["booking", "length", "location", "visit", "cancel"] as const;

export function FAQ() {
  const { t } = useLanguage();

  return (
    <section
      aria-labelledby="faq-heading"
      className="psl-faq psl-container psl-section"
    >
      <h2 id="faq-heading" className="psl-title">
        {t("faq.title")}
      </h2>
      <div>
        {faqIds.map((id) => (
          <details key={id}>
            <summary>
              {t(`faq.${id}.question`)}
              <FaqIcon />
            </summary>
            <CopyBlocks text={t(`faq.${id}.answer`)} />
          </details>
        ))}
      </div>
    </section>
  );
}

export function FaqIcon() {
  return (
    <span className="psl-faq__icon" aria-hidden="true">
      <LineIcon name="Plus" size={20} />
      <LineIcon name="Minus" size={20} />
    </span>
  );
}
