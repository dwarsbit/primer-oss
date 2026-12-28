import {
  isWorked,
  type QuizMasterAnswer,
  type QuizMasterQuestion,
  type WorkedKind,
} from "@scholarkit/contracts";
import { parseNumber } from "./numbers";
import type { Stroke } from "./sketch";
import { emptyWork, workDraftOf, workOf, type WorkedDraft } from "./worked/answers";

/** An answer as the student is giving it: the answer's shape, number as typed. */
export type Draft =
  | Exclude<QuizMasterAnswer, { kind: "number" | "sketch" | WorkedKind }>
  | WorkedDraft
  | { kind: "number"; text: string }
  /** The strokes, kept to draw on, and the picture of the canvas made after each one. */
  | { kind: "sketch"; strokes: Stroke[]; png: string };

/** A question's answer before the student has done anything. */
export function emptyDraft(question: QuizMasterQuestion): Draft {
  if (isWorked(question)) return emptyWork(question);
  switch (question.kind) {
    case "choice":
      return { kind: "choice", picked: [] };
    case "number":
      return { kind: "number", text: "" };
    case "equation":
      return { kind: "equation", latex: "" };
    case "sketch":
      return { kind: "sketch", strokes: [], png: "" };
    case "label":
      return {
        kind: "label",
        placed: Array.from({ length: question.gaps }, () => null),
      };
    case "order":
      return { kind: "order", order: question.items.map((_, n) => n) };
    case "match":
      return { kind: "match", matched: question.left.map(() => null) };
    case "short":
      return { kind: "short", text: "" };
  }
}

/**
 * Whether steps still stand as they were shown. They never come in the right order, so that is a
 * question nobody answered yet.
 */
export const asShown = (order: number[]): boolean => order.every((one, n) => one === n);

/** The answer to send, or null while the draft isn't one yet. */
export function answerOf(draft: Draft): QuizMasterAnswer | null {
  if (isWorked(draft)) return workOf(draft);
  switch (draft.kind) {
    case "choice":
      return draft.picked.length ? draft : null;
    case "number": {
      const value = parseNumber(draft.text);
      return value === null ? null : { kind: "number", value };
    }
    case "equation":
      return draft.latex.trim() ? draft : null;
    case "sketch":
      return draft.png && draft.strokes.length
        ? { kind: "sketch", png: draft.png }
        : null;
    case "label":
      return draft.placed.some((one) => one !== null) ? draft : null;
    case "order":
      return asShown(draft.order) ? null : draft;
    case "match":
      return draft.matched.some((one) => one !== null) ? draft : null;
    case "short":
      return draft.text.trim() ? { kind: "short", text: draft.text.trim() } : null;
  }
}

/** An answer given before, to show it as it was. A sketch is kept as its picture only. */
export const draftOf = (answer: QuizMasterAnswer): Draft =>
  isWorked(answer)
    ? workDraftOf(answer)
    : answer.kind === "number"
      ? { kind: "number", text: String(answer.value) }
      : answer.kind === "sketch"
        ? { kind: "sketch", strokes: [], png: answer.png }
        : answer;

/** Whether nothing is left open: a match or a diagram's labels can be answered in part. */
export function isFilled(draft: Draft): boolean {
  if (draft.kind === "match") return draft.matched.every((one) => one !== null);
  if (draft.kind === "label") return draft.placed.every((one) => one !== null);
  return true;
}
