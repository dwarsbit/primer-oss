import type {
  PrimerCardInput,
  QuizMasterQuestion,
  QuizMasterResult,
} from "@scholarkit/contracts";
import { t } from "@scholarkit/i18n";
import { linkOf } from "./draft";
import { fromLabel, type QuizCandidate } from "./quiz";

/**
 * A practice or rehearsal question as a card: the question on the front, the right answer and
 * why on the back, the passage it rests on as its source. Null for a question a card can't hold:
 * one on a diagram, a graph or a table.
 */
export function masterCard(
  question: QuizMasterQuestion,
  result: QuizMasterResult,
  sources: QuizCandidate[][],
  topic: string | null,
): PrimerCardInput | null {
  if (question.kind === "label" || question.show.length > 0) return null;
  const answer = answerText(question, result);
  if (answer === null) return null;
  const from = result.from;
  const source = from ? sources[from.part]?.[from.source] : undefined;
  return {
    front: question.prompt.slice(0, 4000),
    back: [answer, result.why]
      .filter((part) => part.trim())
      .join("\n\n")
      .slice(0, 8000),
    topic,
    source: {
      kind: "practice",
      label: source && from ? fromLabel(source.title, from.page).slice(0, 300) : "",
      quote: from?.quote.slice(0, 2000) ?? "",
      link: source ? linkOf(source) : null,
    },
  };
}

/** The right answer, in words and LaTeX, as the back of a card holds it. */
export function answerText(
  question: QuizMasterQuestion,
  result: QuizMasterResult,
): string | null {
  const key = result.key;
  switch (key.kind) {
    case "choice":
      return question.kind === "choice"
        ? key.picked.map((n) => question.choices[n] ?? "").join("\n")
        : null;
    case "number":
      return key.tolerance > 0
        ? t("{value} {unit}, give or take {tolerance}", {
            value: key.value,
            unit: key.unit,
            tolerance: key.tolerance,
          }).trim()
        : `${key.value} ${key.unit}`.trim();
    case "equation":
      return "$" + key.latex + "$";
    case "short":
    case "sketch":
      return key.text;
    case "order":
      return question.kind === "order"
        ? key.order
            .map((item, n) => `${n + 1}. ${question.items[item] ?? ""}`)
            .join("\n")
        : null;
    case "match":
      return question.kind === "match"
        ? key.matched
            .map(
              (right, n) =>
                `${question.left[n] ?? ""} → ${question.right[right] ?? ""}`,
            )
            .join("\n")
        : null;
    case "label":
      return null;
  }
}
