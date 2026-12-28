import type {
  AskedExercise,
  AskedKey,
  AskedQuestion,
  PrimerCardInput,
  QuizAttempt,
  QuizMasterQuestion,
  QuizMasterResult,
} from "@scholarkit/contracts";
import { t } from "@scholarkit/i18n";
import { fitsCard, promptOf, saysWords } from "@scholarkit/quiz";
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
  const front = cardFront(question);
  if (front === null) return null;
  const answer = answerText(question, result.key);
  if (answer === null) return null;
  const from = result.from;
  const source = from ? sources[from.part]?.[from.source] : undefined;
  return {
    front: [question.problem?.text ?? "", front]
      .filter((part) => part.trim())
      .join("\n\n")
      .slice(0, 4000),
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

/**
 * What a question asks, with what it gives in text: an expression, premises, what letters stand
 * for. Null where it gives a drawing, or builds on what the student made in an earlier part.
 */
function cardFront(question: QuizMasterQuestion | AskedQuestion): string | null {
  if (!fitsCard(question)) return null;
  const prompt = promptOf(question);
  switch (question.kind) {
    case "language":
      // One with a drawing doesn't fit on a card.
      return question.given?.as === "text"
        ? [prompt, question.given.text].filter(Boolean).join("\n\n")
        : prompt;
    case "table":
      return [prompt, ...question.formulas].join("\n\n");
    case "solution": {
      // Its text often has the formula already.
      const bare = (text: string) => text.replace(/\s+/g, "");
      return bare(prompt).includes(bare(question.from))
        ? prompt
        : [prompt, inline(question.from)].join("\n\n");
    }
    case "symbols":
      return [
        prompt,
        question.letters.map(({ letter, means }) => `${letter}: ${means}`).join("\n"),
      ]
        .filter(Boolean)
        .join("\n\n");
    default:
      return prompt;
  }
}

const inline = (latex: string) => "$" + latex + "$";

/** The right answer, in words and LaTeX, as the back of a card holds it. */
export function answerText(
  question: QuizMasterQuestion | AskedQuestion,
  key: QuizMasterResult["key"] | Exclude<AskedKey, { kind: "blanks" }>,
): string | null {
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
      return inline(key.latex);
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
    case "language":
    case "symbols":
      return key.text;
    case "table":
      return saysWords(key.says);
    case "solution":
      return (key.way.length > 1 ? key.way : [key.answer]).map(inline).join("\n");
    // Work to do again rather than words to remember.
    case "label":
    case "automaton":
    case "proof":
    case "counterexample":
    case "reading":
    case "chart":
    case "test":
    case "diagram":
    case "molecule":
    case "stereo":
    case "mechanism":
      return null;
  }
}

/**
 * What a student missed in a teacher's quiz as cards, in the quiz's order: the question on the
 * front with what there is to choose from, the right answer and why on the back. `left` counts
 * the ones about a picture, a drawing or a proof, which a card can't hold.
 */
export function missedCards(attempt: QuizAttempt): {
  cards: PrimerCardInput[];
  left: number;
} {
  const cards: PrimerCardInput[] = [];
  let left = 0;
  const label = t("{quiz}, a quiz by {name}", {
    quiz: attempt.quiz.title,
    name: attempt.quiz.by,
  }).slice(0, 300);
  const add = (question: AskedQuestion, exercise: AskedExercise | null) => {
    const result = attempt.answers.find(({ id }) => id === question.id)?.result;
    if (!result || result.verdict === null || result.verdict === "right") return;
    const answer =
      result.key.kind === "blanks"
        ? filledIn(question, result.key.answers)
        : answerText(question, result.key);
    const front = cardFront(question);
    if (question.picture || exercise?.picture || answer === null || front === null) {
      left += 1;
      return;
    }
    cards.push({
      front: [exercise?.text ?? "", front, choicesOf(question)]
        .filter((part) => part.trim())
        .join("\n\n")
        .slice(0, 4000),
      back: [answer, result.solution]
        .filter((part) => part.trim())
        .join("\n\n")
        .slice(0, 8000),
      topic: null,
      source: { kind: "practice", label, quote: "", link: null },
    });
  };
  for (const item of attempt.items)
    if (item.kind === "exercise") item.parts.forEach((part) => add(part, item));
    else add(item, null);
  return { cards, left };
}

/** What a question shows to choose from, a line each; a blanks text with its gaps. */
function choicesOf(question: AskedQuestion): string {
  switch (question.kind) {
    case "choice":
      return question.choices.map((choice) => `• ${choice}`).join("\n");
    case "order":
      return question.items.map((item) => `• ${item}`).join("\n");
    case "match":
      return question.left.map((side) => `• ${side}`).join("\n");
    case "blanks":
      return question.parts.join("___");
    default:
      return "";
  }
}

const filledIn = (question: AskedQuestion, answers: string[][]) =>
  question.kind === "blanks"
    ? question.parts.reduce(
        (text, part, n) => text + (answers[n - 1]?.[0] ?? "") + part,
      )
    : null;
