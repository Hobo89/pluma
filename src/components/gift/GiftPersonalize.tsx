import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { TALLY_FORM_PUBLISHED, tallyEmbedSrc, tallyPublicSrc } from "../../config/giftCards";
import { useLanguage } from "../../context/LanguageContext";

type TallyWindow = Window & {
  Tally?: { loadEmbeds: () => void };
};

const TALLY_LOADER = "https://tally.so/widgets/embed.js";

export function GiftPersonalize() {
  const { t, language } = useLanguage();
  const frameRef = useRef<HTMLIFrameElement>(null);
  const [formLanguage] = useState(language);
  const embedSrc = tallyEmbedSrc(formLanguage);

  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;

    const tallyWindow = window as TallyWindow;
    if (tallyWindow.Tally) {
      tallyWindow.Tally.loadEmbeds();
      return;
    }

    const script = document.createElement("script");
    script.src = TALLY_LOADER;
    script.async = true;

    function loadForm() {
      tallyWindow.Tally?.loadEmbeds();
      if (frame && !frame.hasAttribute("src")) frame.src = embedSrc;
    }

    script.addEventListener("load", loadForm);
    script.addEventListener("error", loadForm);
    document.body.appendChild(script);

    return () => {
      script.removeEventListener("load", loadForm);
      script.removeEventListener("error", loadForm);
      script.remove();
    };
  }, [embedSrc]);

  return (
    <section
      id="personalize"
      className="psl-gift-personalize"
      aria-labelledby="gift-personalize-heading"
      tabIndex={-1}
    >
      <h2 id="gift-personalize-heading" className="psl-title">
        {t("gift.personalizeTitle")}
      </h2>
      <div className="psl-gift-form">
        {TALLY_FORM_PUBLISHED ? (
          <>
            {formLanguage === "es" && language === "es" && (
              <p className="psl-copy psl-copy--small">{t("gift.formLanguage")}</p>
            )}
            <a
              className="psl-textlink"
              href={tallyPublicSrc(language)}
              target="_blank"
              rel="noopener noreferrer"
            >
              {t(language === formLanguage ? "gift.formOpen" : "gift.formOpenFresh")}
            </a>
            <iframe
              ref={frameRef}
              data-tally-src={embedSrc}
              title={t("gift.formFrameTitle")}
              width="100%"
              height="560"
              loading="lazy"
            />
          </>
        ) : (
          <div className="psl-gift-unpublished">
            <h3>{t("gift.unpublishedTitle")}</h3>
            <p className="psl-copy">{t("gift.unpublishedBody")}</p>
          </div>
        )}
        <p className="psl-copy">{t("gift.payment")}</p>
        <p className="psl-copy psl-copy--small">
          {t("bonos.termsAgree")}{" "}
          <Link to="/condiciones-bonos" className="psl-textlink">
            {t("bonos.termsLink")}
          </Link>
        </p>
      </div>
    </section>
  );
}
