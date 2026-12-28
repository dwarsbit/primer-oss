/** How students did on a quiz, from the server's totals: a row a question, the hardest first. */

import type {
  AskedAnswer,
  QuizQuestionTotals,
  QuizTotalsResponse,
  TeacherExercise,
  TeacherQuestion,
} from "@scholarkit/contracts";
import { isWorked, quizBlanks } from "@scholarkit/contracts";
import { formatNumber, tn } from "@scholarkit/i18n";
import { partLetter, saysWords } from "@scholarkit/quiz";
import { itemTitle } from "./quiz-edit";

export type ResultRow = {
  id: string;
  kind: TeacherQuestion["kind"];
  /** Its number in the quiz: "3", or "4b" in an exercise. */
  number: string;
  title: string;
  answered: number;
  /** Right on the first try, in percent; null while too few students answered. */
  right: number | null;
  /** What went wrong most, in words; empty for nothing to say. */
  wrong: string;
};

export function resultRows({ content, questions }: QuizTotalsResponse): ResultRow[] {
  const row = (
    question: TeacherQuestion,
    number: string,
    exercise: TeacherExercise | null,
  ): ResultRow => {
    const found = questions.find(({ id }) => id === question.id);
    const totals = found?.totals ?? null;
    const marked = totals ? totals.right + totals.partly + totals.wrong : 0;
    return {
      id: question.id,
      kind: question.kind,
      number,
      title: itemTitle(question) || (exercise ? itemTitle(exercise) : ""),
      answered: found?.answered ?? 0,
      right: totals && marked ? Math.round((totals.right / marked) * 100) : null,
      wrong: totals ? wentWrong(question, totals) : "",
    };
  };
  const rows = content.items.flatMap((item, n) =>
    item.kind === "exercise"
      ? item.parts.map((part, at) => row(part, `${n + 1}${partLetter(at)}`, item))
      : [row(item, `${n + 1}`, null)],
  );
  // The sort keeps the quiz's order among questions that went equally well.
  return rows.sort((a, b) => (a.right ?? 101) - (b.right ?? 101));
}

/** The question to go over again: the hardest one, when enough students missed it. */
export const toGoOver = (rows: ResultRow[]) =>
  rows[0] && rows[0].right !== null && rows[0].right < 70 ? rows[0] : null;

const most = (counts: number[]) =>
  counts.reduce((best, count, n) => (count > (counts[best] ?? 0) ? n : best), 0);

/** The place where two lists first differ, or -1. */
const firstOff = <T>(given: T[], same: (value: T, n: number) => boolean) =>
  given.findIndex((value, n) => !same(value, n));

function wentWrong(
  question: TeacherQuestion,
  { picks, missed, common }: NonNullable<QuizQuestionTotals["totals"]>,
): string {
  if (question.kind === "choice") {
    const wrong = picks.map((count, n) => (question.choices[n]?.right ? 0 : count));
    const n = most(wrong);
    return wrong[n]
      ? tn(wrong[n], "One picked “{answer}”", "{count} picked “{answer}”", {
          answer: question.choices[n]?.text ?? "",
        })
      : "";
  }
  if (question.kind === "short") {
    const n = most(missed);
    return missed[n]
      ? tn(missed[n], "One missed “{point}”", "{count} missed “{point}”", {
          point: question.points[n] ?? "",
        })
      : "";
  }
  return common ? commonText(question, common.answer, common.count) : "";
}

function commonText(
  question: TeacherQuestion,
  answer: AskedAnswer,
  count: number,
): string {
  if (question.kind === "number" && answer.kind === "number")
    return tn(count, "One answered {answer}", "{count} answered {answer}", {
      answer:
        `${formatNumber(answer.value, { maximumFractionDigits: 20 })} ${question.unit}`.trim(),
    });
  if (question.kind === "equation" && answer.kind === "equation")
    return tn(count, "One wrote {answer}", "{count} wrote {answer}", {
      answer: `$${answer.latex}$`,
    });
  // Students with versions of their own didn't answer the same question.
  if (isWorked(question) && question.versions.to.length) return "";
  if (
    (question.kind === "language" && answer.kind === "language") ||
    (question.kind === "symbols" && answer.kind === "symbols")
  )
    return tn(count, "One wrote {answer}", "{count} wrote {answer}", {
      answer: answer.text.trim() || "ε",
    });
  if (question.kind === "solution" && answer.kind === "solution") {
    const last = answer.lines.findLast((line) => line.trim());
    return last
      ? tn(count, "One ended at {answer}", "{count} ended at {answer}", {
          answer: "$" + last + "$",
        })
      : "";
  }
  if (question.kind === "reading" && answer.kind === "reading")
    return tn(count, "One answered {answer}", "{count} answered {answer}", {
      answer:
        answer.name ??
        (answer.value === null
          ? ""
          : formatNumber(answer.value, { maximumFractionDigits: 20 })),
    });
  if (question.kind === "table" && answer.kind === "table" && answer.says)
    return tn(count, "One filled in: {answer}", "{count} filled in: {answer}", {
      answer: saysWords(answer.says),
    });
  if (question.kind === "blanks" && answer.kind === "blanks") {
    const { gaps } = quizBlanks(question.text);
    const plain = (text: string) => text.trim().toLowerCase();
    const n = firstOff(answer.given, (text, at) =>
      Boolean(gaps[at]?.some((one) => plain(one) === plain(text))),
    );
    if (n < 0) return "";
    return answer.given[n]
      ? tn(count, "One wrote “{answer}”", "{count} wrote “{answer}”", {
          answer: answer.given[n],
        })
      : tn(count, "One left a blank empty", "{count} left a blank empty");
  }
  if (question.kind === "order" && answer.kind === "order") {
    const n = firstOff(answer.order, (item, at) => item === at);
    if (n < 0) return "";
    return tn(
      count,
      "One put “{item}” in place {place}",
      "{count} put “{item}” in place {place}",
      { item: question.items[answer.order[n]!] ?? "", place: n + 1 },
    );
  }
  if (question.kind === "match" && answer.kind === "match") {
    const n = firstOff(
      answer.matched,
      (right, at) =>
        right !== null && question.pairs[right]?.right === question.pairs[at]?.right,
    );
    const right = n < 0 ? null : answer.matched[n];
    if (n < 0 || right === null || right === undefined) return "";
    return tn(
      count,
      "One matched “{left}” with “{right}”",
      "{count} matched “{left}” with “{right}”",
      {
        left: question.pairs[n]?.left ?? "",
        right: question.pairs[right]?.right ?? "",
      },
    );
  }
  return "";
}
