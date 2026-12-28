import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { useBuyCredits, useUpgrade } from "@scholarkit/account-menu";
import {
  useTasks,
  type Task,
  type TaskEnd,
} from "@scholarkit/editor/components/TaskToasts";
import { t, tn } from "@scholarkit/i18n";
import { draftProblem } from "./draft-questions";
import type { FoundQuestion } from "./import/found";
import { quizNeedsPlan, quizProblem, quizUsedUp } from "./quiz";
import type { FoundCard } from "./sources";
import { draftOffer, draftQuestionsOffer } from "./upgrade-offers";
import type { View } from "./views";

/** Drafts to check, for the quiz or the deck they were written for. */
type Ready =
  | { kind: "questions"; quiz: string; drafts: FoundQuestion[] }
  | { kind: "cards"; deck: string; found: FoundCard[] };

/**
 * Drafts the assistant writes while the person goes on in Primer: a toast says how it goes, and
 * Review opens the drafts on their quiz or deck, from wherever the person is by then.
 */
export function useDraftWork(go: (view: View) => void) {
  const tasks = useTasks();
  const upgrade = useUpgrade();
  const buyCredits = useBuyCredits();
  const [ready, setReady] = useState<Ready | null>(null);
  const { start } = tasks;

  const failed = useCallback(
    (
      error: unknown,
      title: string,
      detail: string,
      offerPlan: () => void,
    ): TaskEnd | null => {
      if (quizNeedsPlan(error) && upgrade) {
        offerPlan();
        return null;
      }
      return {
        title,
        detail,
        ...(quizUsedUp(error) &&
          buyCredits && {
            action: { label: t("Buy credits"), onSelect: buyCredits },
          }),
      };
    },
    [upgrade, buyCredits],
  );
  const working = t("You can keep working. This takes a minute or two.");

  const draftQuestions = useCallback(
    (quiz: { id: string; title: string }, run: () => Promise<FoundQuestion[]>) =>
      start({
        title: quiz.title.trim()
          ? t("Writing questions for “{quiz}”", { quiz: quiz.title.trim() })
          : t("Writing questions for your quiz"),
        detail: working,
        run,
        done: (drafts) =>
          drafts.length
            ? {
                title: tn(
                  drafts.length,
                  "One question to check",
                  "{count} questions to check",
                ),
                detail: t("Only what you keep goes in the quiz."),
                action: {
                  label: t("Review"),
                  onSelect: () => {
                    setReady({ kind: "questions", quiz: quiz.id, drafts });
                    go({ kind: "quiz", quiz: quiz.id, page: "write" });
                  },
                },
              }
            : { title: t("No questions could be drafted from what you picked.") },
        failed: (error) =>
          failed(error, t("Couldn't write the questions"), draftProblem(error), () =>
            upgrade?.(draftQuestionsOffer()),
          ),
      } satisfies Task<FoundQuestion[]>),
    [start, failed, go, upgrade, working],
  );

  const draftCards = useCallback(
    (deck: string, topic: string, run: () => Promise<FoundCard[]>) =>
      start({
        title: t("Writing cards on “{topic}”", { topic }),
        detail: working,
        run,
        done: (found) =>
          found.length
            ? {
                title: tn(found.length, "One card to check", "{count} cards to check"),
                detail: t("Only what you keep goes in the deck."),
                action: {
                  label: t("Review"),
                  onSelect: () => {
                    setReady({ kind: "cards", deck, found });
                    go({ kind: "cards", deck });
                  },
                },
              }
            : { title: t("No cards could be drafted on this topic.") },
        failed: (error) =>
          failed(error, t("Couldn't write the cards"), quizProblem(error), () =>
            upgrade?.(draftOffer()),
          ),
      } satisfies Task<FoundCard[]>),
    [start, failed, go, upgrade, working],
  );

  const work = useMemo(
    () => ({ ready, clear: () => setReady(null), draftQuestions, draftCards }),
    [ready, draftQuestions, draftCards],
  );
  return { tasks, work };
}

export const DraftWork = createContext<ReturnType<typeof useDraftWork>["work"] | null>(
  null,
);

export function useDrafts() {
  const work = useContext(DraftWork);
  if (!work) throw new Error("Drafts are written inside the app");
  return work;
}
