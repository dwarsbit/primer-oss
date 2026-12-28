import {
  questionProblem,
  quizBlanks,
  teacherQuestion,
  type TeacherQuestion,
} from "@scholarkit/contracts";
import { t } from "@scholarkit/i18n";
import { itemTitle, newId } from "../quiz-edit";

/** A picture that comes with a question, before it is uploaded to the quiz. */
export interface FoundPicture {
  file: File;
  alt: string;
}

/** A question found somewhere or drafted, to check before it goes in a quiz. */
export interface FoundQuestion {
  /** Unique in what was found. */
  key: string;
  question: TeacherQuestion;
  /** Where it is: a page of notes, a category, a reading with its page. */
  where: string;
  /** The passage a drafted question rests on. */
  quote?: string;
  /** What is different from where it came from. */
  note?: string;
  picture?: FoundPicture;
}

/** What an import found, and what it had to leave out. */
export interface Found {
  questions: FoundQuestion[];
  left: Array<{ title: string; why: string }>;
}

/** What a kind of question asks and what is right. */
type Fields = TeacherQuestion extends infer Q
  ? Q extends TeacherQuestion
    ? Partial<Q> & Pick<Q, "kind">
    : never
  : never;

export type Read = {
  fields: Fields;
  note?: string;
  picture?: FoundPicture;
};

/** Why a question can't come along. */
export class Unread extends Error {}

/** Gathers what an import finds, in order. */
export function collector(): Found & {
  add(title: string, where: string, read: () => Read): void;
} {
  const found: Found = { questions: [], left: [] };
  return {
    ...found,
    add(title, where, read) {
      const leave = (why: string) =>
        found.left.push({ title: title.trim() || t("A question without text"), why });
      try {
        const { fields, note, picture } = read();
        const parsed = teacherQuestion.safeParse({ ...fields, id: newId() });
        if (!parsed.success) return leave(t("It's too long, or has too many answers."));
        const problem = questionProblem(parsed.data);
        // Nothing to ask is nothing to import; a missing answer can still be written.
        if (problem && !itemTitle(parsed.data)) return leave(t("It has no text."));
        found.questions.push({
          key: `${found.questions.length}`,
          question: parsed.data,
          where,
          ...(note ? { note } : {}),
          ...(picture ? { picture } : {}),
        });
      } catch (error) {
        if (!(error instanceof Unread)) throw error;
        leave(error.message);
      }
    },
  };
}

/** A gap for a blanks text that takes any of these answers, or null when it can't hold them. */
export function gapFor(answers: string[]): string | null {
  const kept = [...new Set(answers.map((one) => one.trim()).filter(Boolean))];
  if (!kept.length || kept.some((one) => /[{}|]/.test(one))) return null;
  return `{{${kept.join("|")}}}`;
}

/**
 * An answer to type that is checked word for word, as Moodle's short answer: a gap after the
 * question, or in its text with `after`. An answer a gap can't hold becomes one to compare with.
 */
export function typed(
  prompt: string,
  answers: string[],
  after: string | null = null,
): Fields {
  const gap = gapFor(answers);
  if (!gap)
    return { kind: "short", prompt: gapless(prompt, after), answer: answers[0] };
  return after === null
    ? { kind: "blanks", prompt, text: gap }
    : { kind: "blanks", text: around(prompt, gap, after) };
}

/** A sentence with something missing, as words around a line. */
export const gapless = (before: string, after: string | null) =>
  after === null ? before : around(before, "_____", after);

const around = (before: string, gap: string, after: string) =>
  `${before} ${gap}${/^[.,;:!?)]/.test(after) ? "" : " "}${after}`.trim();

/** A number as an import writes it, or null. */
export function numberOf(text: string): number | null {
  const value = Number(text.trim().replace(/^([+-]?\d+),(\d+)$/, "$1.$2"));
  return text.trim() && Number.isFinite(value) ? value : null;
}

/** Without the noise of adding up decimals: 0.30000000000000004 is 0.3. */
export const tidy = (value: number) => Number(value.toPrecision(12));

/** What is right in a question, in one line; the steps of an order apart. */
export function rightAnswer(question: TeacherQuestion): string {
  switch (question.kind) {
    case "choice":
      return question.choices
        .filter((choice) => choice.right)
        .map((choice) => choice.text)
        .join("; ");
    case "short":
      return question.answer || question.points.join("; ");
    case "blanks":
      return quizBlanks(question.text)
        .gaps.map((answers) => answers.join(" / "))
        .join("; ");
    case "number": {
      if (question.value === null) return "";
      const within = question.tolerance ? ` ± ${question.tolerance}` : "";
      return `${question.value}${within}${question.unit ? ` ${question.unit}` : ""}`;
    }
    case "equation":
      return question.latex ? `$${question.latex}$` : "";
    case "order":
      return question.items.join(" → ");
    case "match":
      return question.pairs.map((pair) => `${pair.left} → ${pair.right}`).join("; ");
    case "automaton":
    case "language":
      return question.language.as === "automaton" ? "" : question.language.text;
    case "symbols":
      return question.formula;
    case "solution":
      return question.answer ? "$" + question.answer + "$" : "";
    case "diagram":
      return "";
    // Our engines work these out: the question holds no answer.
    case "table":
    case "proof":
    case "counterexample":
    case "reading":
    case "chart":
    case "test":
    case "molecule":
    case "stereo":
    case "mechanism":
      return "";
  }
}
