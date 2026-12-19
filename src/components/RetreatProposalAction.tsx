import { useLanguage } from "../context/LanguageContext";
import { openRetreatEnquiry } from "../lib/retreatEnquiryOpen";

type RetreatProposalActionProps = {
  className?: string;
};

/** Contextual retreat CTA. Never opens the studio Cal.com modal. */
export function RetreatProposalAction({
  className = "psl-button",
}: RetreatProposalActionProps) {
  const { t } = useLanguage();

  return (
    <button
      type="button"
      className={className}
      onClick={(event) => {
        openRetreatEnquiry(event.currentTarget);
      }}
    >
      {t("events.request.button")}
    </button>
  );
}
