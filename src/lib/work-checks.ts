import { useEffect, useMemo, useState } from "react";
import {
  answerProblem,
  isWorked,
  type QuestionCheckResponse,
  type TeacherQuestion,
  type TeacherQuizContent,
} from "@scholarkit/contracts";
import type { WorkChecks } from "./quiz-edit";
import { server } from "./server";

/** How long someone stops writing before the engines look at it. */
const WAIT_MS = 500;

/** A question that is marked by an engine, with the parts before it that it can build on. */
interface ToCheck {
  id: string;
  key: string;
  question: TeacherQuestion;
  before: TeacherQuestion[];
}

/** The kinds that a later part can go on from: from its words, or from its formula. */
const goesOn = ({ kind }: TeacherQuestion) =>
  kind === "automaton" || kind === "language" || kind === "equation";

/** The questions of a quiz that our engines can look at: those with an answer. */
export function toCheck(content: Pick<TeacherQuizContent, "items">): ToCheck[] {
  return content.items
    .flatMap((item) =>
      item.kind === "exercise"
        ? item.parts.map((question, n) => ({
            question,
            before: item.parts.slice(0, n),
          }))
        : [{ question: item, before: [] as TeacherQuestion[] }],
    )
    .flatMap(({ question, before }) => {
      if (!isWorked(question) || answerProblem(question)) return [];
      // What has no say in whether it works doesn't check it again.
      const own = { ...question, hint: "", solution: "", picture: null };
      const words = "follows" in own && own.follows ? before.filter(goesOn) : [];
      return [
        {
          id: question.id,
          key: JSON.stringify([own, words]),
          question: own,
          before: words,
        },
      ];
    });
}

/**
 * What our engines say of each question they mark, by its id, as it is written: whether it works,
 * a right answer and what its versions look like. Undefined while they look.
 */
export function useWorkChecks(
  /** Null: nothing to look at yet. */
  content: Pick<TeacherQuizContent, "items"> | null,
): WorkChecks {
  const [known, setKnown] = useState<ReadonlyMap<string, QuestionCheckResponse>>(
    () => new Map(),
  );
  const all = useMemo(() => (content ? toCheck(content) : []), [content]);
  useEffect(() => {
    const open = all.filter(({ key }) => !known.has(key));
    if (!open.length) return;
    let current = true;
    const timer = setTimeout(async () => {
      const found: Array<[string, QuestionCheckResponse]> = [];
      for (const { key, question, before } of open) {
        // Without an answer the server says what is wrong when the quiz is shared.
        const one = await server.checkQuestion({ question, before }).catch(() => null);
        if (!current) return;
        if (one) found.push([key, one]);
      }
      if (found.length)
        setKnown((now) => {
          // Only what is on the page now is kept.
          const kept = new Set(all.map(({ key }) => key));
          return new Map([...[...now].filter(([key]) => kept.has(key)), ...found]);
        });
    }, WAIT_MS);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [all, known]);
  return useMemo(
    () =>
      new Map(
        all.flatMap(({ id, key }) => {
          const one = known.get(key);
          return one ? [[id, one] as const] : [];
        }),
      ),
    [all, known],
  );
}
