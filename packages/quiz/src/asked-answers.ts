import {
  isWorked,
  type AskedAnswer,
  type AskedQuestion,
  type WorkedKind,
} from "@scholarkit/contracts";
import { msg } from "@scholarkit/i18n";
import { NotebookPen, Space, type LucideIcon } from "lucide-react";
import { asShown } from "./answers";
import { KINDS } from "./kinds";
import { parseNumber } from "./numbers";
import { emptyWork, workDraftOf, workOf, type WorkedDraft } from "./worked/answers";

/** The kinds in a teacher's quiz, with exercises: names (translate with `t()`) and icons. */
export const ASKED_KINDS: Record<
  AskedQuestion["kind"] | "exercise",
  { label: string; icon: LucideIcon }
> = {
  choice: KINDS.choice,
  short: KINDS.short,
  blanks: { label: msg("Fill in the blanks"), icon: Space },
  number: KINDS.number,
  equation: KINDS.equation,
  order: KINDS.order,
  match: KINDS.match,
  automaton: KINDS.automaton,
  language: KINDS.language,
  table: KINDS.table,
  proof: KINDS.proof,
  counterexample: KINDS.counterexample,
  symbols: KINDS.symbols,
  reading: KINDS.reading,
  chart: KINDS.chart,
  test: KINDS.test,
  solution: KINDS.solution,
  diagram: KINDS.diagram,
  molecule: KINDS.molecule,
  stereo: KINDS.stereo,
  mechanism: KINDS.mechanism,
  exercise: { label: msg("Exercise"), icon: NotebookPen },
};

/** An answer to a teacher's question as the student is giving it: a number as typed. */
export type AskedDraft =
  | Exclude<AskedAnswer, { kind: "number" | WorkedKind }>
  | WorkedDraft
  | { kind: "number"; text: string };

/** A question's answer before the student has done anything. */
export function emptyAskedDraft(question: AskedQuestion): AskedDraft {
  if (isWorked(question)) return emptyWork(question);
  switch (question.kind) {
    case "choice":
      return { kind: "choice", picked: [] };
    case "short":
      return { kind: "short", text: "" };
    case "blanks":
      return { kind: "blanks", given: question.parts.slice(1).map(() => "") };
    case "number":
      return { kind: "number", text: "" };
    case "equation":
      return { kind: "equation", latex: "" };
    case "order":
      return { kind: "order", order: question.items.map((_, n) => n) };
    case "match":
      return { kind: "match", matched: question.left.map(() => null) };
  }
}

/** An answer given before, to show or change it. */
export const askedDraftOf = (answer: AskedAnswer): AskedDraft =>
  isWorked(answer)
    ? workDraftOf(answer)
    : answer.kind === "number"
      ? { kind: "number", text: String(answer.value) }
      : answer;

/** The answer to send, or null while the draft isn't one yet. */
export function askedAnswerOf(draft: AskedDraft): AskedAnswer | null {
  if (isWorked(draft)) return workOf(draft);
  switch (draft.kind) {
    case "choice":
      return draft.picked.length ? draft : null;
    case "short":
      return draft.text.trim() ? { kind: "short", text: draft.text.trim() } : null;
    case "blanks":
      return draft.given.some((one) => one.trim()) ? draft : null;
    case "number": {
      const value = parseNumber(draft.text);
      return value === null ? null : { kind: "number", value };
    }
    case "equation":
      return draft.latex.trim() ? draft : null;
    case "order":
      return asShown(draft.order) ? null : draft;
    case "match":
      return draft.matched.some((one) => one !== null) ? draft : null;
  }
}

/** The letter of an exercise's part: a, b, c… */
export const partLetter = (n: number) => String.fromCharCode(97 + n);
