import { createContext, useCallback, useContext, useMemo, useState } from "react";
import {
  dismissTask,
  startTask,
  taskResult,
  type TaskInfo,
  type TaskRequest,
} from "@scholarkit/account-menu";
import type {
  QuizDraftsRequest,
  QuizDraftsResponse,
  WaypointQuizResponse,
} from "@scholarkit/contracts";
import { t } from "@scholarkit/i18n";
import { cardsOf, type CardsWork } from "./draft";
import { draftedQuestions } from "./draft-questions";
import type { FoundQuestion } from "./import/found";
import { quizWorkOf, writtenBy } from "./quiz-work";
import type { FoundCard } from "./sources";
import type { View } from "./views";

/** Drafts to check, for the quiz or the deck they were written for, by their task. */
type Ready = { task: string } & (
  | { kind: "questions"; quiz: string; drafts: FoundQuestion[] }
  | { kind: "cards"; deck: string; found: FoundCard[] }
);

/** What the questions' task keeps. */
interface QuestionsWork {
  quiz: string;
  sources: Array<{ title: string }>;
}

/** The task that writes questions for a teacher's quiz, from their notes and readings. */
export const questionsTask = (
  quiz: { id: string; title: string },
  sources: Array<{ title: string }>,
  request: QuizDraftsRequest,
): TaskRequest => ({
  app: "primer",
  kind: "questions",
  name: quiz.title.trim().slice(0, 300),
  place: { path: `quizzes/${quiz.id}` },
  data: {
    quiz: quiz.id,
    sources: sources.map(({ title }) => ({ title })),
  } satisfies QuestionsWork,
  work: { kind: "route", route: "/api/primer/quiz-drafts", body: { ...request } },
});

/**
 * What the background has ready for Primer: a quiz opens on its page, and drafts to check on
 * their quiz or deck, from wherever the person is by then.
 */
export function useDraftWork(
  go: (view: View) => void,
  /** The study plan that is open, and how to open another. */
  degree: string | null,
  onDegree: (id: string) => boolean,
) {
  const [ready, setReady] = useState<Ready | null>(null);

  const open = useCallback(
    async (task: TaskInfo): Promise<boolean> => {
      const result = await taskResult(task.id);
      switch (task.kind) {
        case "practice":
        case "exam":
        case "quick-check": {
          const { course, topic, style } = quizWorkOf(result);
          const { project } = task.place;
          if (project && project !== degree && !onDegree(project))
            throw new Error(t("The study plan this quiz is for is gone."));
          go({ kind: "practice", course, topic, style, quiz: task.id });
          return true;
        }
        case "questions": {
          const { quiz, sources } = result.data as unknown as QuestionsWork;
          const answer = writtenBy<QuizDraftsResponse>(result);
          const drafts = answer ? draftedQuestions(answer, sources) : [];
          if (!drafts.length)
            throw new Error(t("No questions could be drafted from what you picked."));
          setReady({ kind: "questions", task: task.id, quiz, drafts });
          go({ kind: "quiz", quiz, page: "write" });
          return true;
        }
        case "cards": {
          const { deck, topic, sources } = result.data as unknown as CardsWork;
          const answer = writtenBy<WaypointQuizResponse>(result);
          const found = answer ? cardsOf(answer, sources, topic) : [];
          if (!found.length)
            throw new Error(t("No cards could be drafted on this topic."));
          setReady({ kind: "cards", task: task.id, deck, found });
          go({ kind: "cards", deck });
          return true;
        }
        default:
          return false;
      }
    },
    [go, degree, onDegree],
  );

  const work = useMemo(
    () => ({
      ready,
      /** The drafts are looked at. Those that nothing was kept of stay in the list of tasks. */
      clear: () => setReady(null),
      kept: () => {
        if (ready) void dismissTask(ready.task);
      },
      start: (request: TaskRequest) => startTask(request),
    }),
    [ready],
  );
  return { open, work };
}

export const DraftWork = createContext<ReturnType<typeof useDraftWork>["work"] | null>(
  null,
);

export function useDrafts() {
  const work = useContext(DraftWork);
  if (!work) throw new Error("Drafts are written inside the app");
  return work;
}
