import { useEffect } from "react";
import {
  moreAssistantOffer,
  useAccountPlan,
  useBuyCredits,
  useUpgrade,
} from "@scholarkit/account-menu";
import { BUTTON, PRIMARY_BUTTON } from "@scholarkit/editor/components/Dialog";
import { t } from "@scholarkit/i18n";
import { quizNeedsPlan, quizProblem, quizUsedUp } from "@/lib/quiz";
import { quizOffer } from "@/lib/upgrade-offers";

/**
 * Why a quiz couldn't be written, and what helps: a plan, credits, or another try. On Free, the
 * upgrade dialog opens over it; See plans opens it again.
 */
export function QuizFailed({
  error,
  onRetry,
  onClose,
}: {
  error: unknown;
  onRetry: () => void;
  onClose: () => void;
}) {
  const upgrade = useUpgrade();
  const plan = useAccountPlan();
  const buyCredits = useBuyCredits();
  const plans = quizNeedsPlan(error);
  const seePlans = upgrade ? () => upgrade(quizOffer()) : null;
  useEffect(() => {
    if (plans) upgrade?.(quizOffer());
  }, [plans, upgrade]);
  return (
    <>
      <p className="py-4" role="alert">
        {quizProblem(error)}
      </p>
      <div className="flex justify-end gap-2">
        <button type="button" className={BUTTON} onClick={onClose}>
          {t("Close")}
        </button>
        {quizUsedUp(error) && buyCredits ? (
          <>
            {plan === "plus" && upgrade && (
              <button
                type="button"
                className={BUTTON}
                onClick={() => upgrade(moreAssistantOffer())}
              >
                {t("Upgrade to Pro")}
              </button>
            )}
            <button type="button" className={PRIMARY_BUTTON} onClick={buyCredits}>
              {t("Buy credits")}
            </button>
          </>
        ) : plans ? (
          seePlans && (
            <button type="button" className={PRIMARY_BUTTON} onClick={seePlans}>
              {t("See plans")}
            </button>
          )
        ) : (
          <button type="button" className={PRIMARY_BUTTON} onClick={onRetry}>
            {t("Try again")}
          </button>
        )}
      </div>
    </>
  );
}
