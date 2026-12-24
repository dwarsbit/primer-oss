import type { ReactNode } from "react";
import type { QuizMasterQuestion } from "@scholarkit/contracts";
import {
  Beside,
  EarlierWork,
  Hint,
  isLarge,
  partLetter,
  Problem,
  promptOf,
  QuestionKind,
  QuestionPrompt,
  type Draft,
  type ProblemPart,
} from "@scholarkit/quiz";
import { isWorked } from "@scholarkit/contracts";
import { followed } from "@/lib/quiz-master";

/** The letter of the part a question builds on, among the parts of its problem. */
export const earlierLetter = (
  question: QuizMasterQuestion,
  parts: readonly QuizMasterQuestion[],
): string | undefined => {
  const at = parts.findIndex(({ id }) => id === followed(question));
  return at < 0 ? undefined : partLetter(at);
};

/**
 * A question of the quiz master or a drill on the page, with its answer and marks as `children`.
 * A part of a problem stands beside what the problem is about, and a question that takes a large
 * sheet, such as an automaton, has it beside its words.
 */
export function MasterQuestion({
  question,
  about,
  parts,
  markOf,
  onAt,
  earlier,
  hint,
  children,
}: {
  question: QuizMasterQuestion;
  /** The topic, in a quiz over several. */
  about?: string;
  /** Every part of its problem; none for a question on its own. */
  parts: readonly QuizMasterQuestion[];
  /** How a part went so far. */
  markOf?: (part: QuizMasterQuestion) => ProblemPart["mark"];
  /** Goes to another part, where they can be done in any order. */
  onAt?: (part: QuizMasterQuestion) => void;
  /** What the student has in the part this one builds on. */
  earlier?: Draft;
  /** Whether its hint shows. */
  hint?: boolean;
  children: ReactNode;
}) {
  const { problem } = question;
  const letter = earlierLetter(question, parts);
  const given = (
    <>
      <QuestionPrompt question={question} bare={problem !== null} />
      {letter && earlier && isWorked(earlier) && (
        <EarlierWork draft={earlier} letter={letter} />
      )}
      {hint && question.hint && <Hint hint={question.hint} />}
    </>
  );
  return (
    <>
      <QuestionKind question={question} about={about} />
      {problem ? (
        <Beside
          side={
            <Problem
              title={problem.title}
              text={problem.text}
              parts={parts.map((part) => ({
                id: part.id,
                prompt: promptOf(part),
                mark: markOf?.(part),
              }))}
              at={parts.findIndex(({ id }) => id === question.id)}
              onAt={onAt && ((at) => onAt(parts[at]))}
            />
          }
        >
          {given}
          {children}
        </Beside>
      ) : isLarge(question) ? (
        <Beside side={given}>{children}</Beside>
      ) : (
        <>
          {given}
          {children}
        </>
      )}
    </>
  );
}
