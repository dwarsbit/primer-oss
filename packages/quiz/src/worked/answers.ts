import {
  isWorked,
  WORKED_MOST,
  type AskedWork,
  type DrawnAutomaton,
  type WorkedAnswer,
} from "@scholarkit/contracts";

/**
 * The work a student is doing. An expression, a grammar or a sentence that can't be read yet is
 * `unread`: the engine that tells loads with the field, so the field says so.
 */
export type WorkedDraft =
  | Exclude<WorkedAnswer, { kind: "language" | "symbols" }>
  | { kind: "language"; text: string; unread?: boolean }
  | { kind: "symbols"; text: string; unread?: boolean };
export type DraftOf<Kind extends WorkedDraft["kind"]> = Extract<
  WorkedDraft,
  { kind: Kind }
>;

const NO_STATES: DrawnAutomaton = { states: [], start: null, transitions: [] };

/** The work before the student has done anything. */
export function emptyWork(question: AskedWork): WorkedDraft {
  switch (question.kind) {
    case "automaton":
      return { kind: "automaton", automaton: NO_STATES };
    case "language":
      return { kind: "language", text: "" };
    case "table":
      return {
        kind: "table",
        cells: question.columns.map(() =>
          Array.from({ length: 2 ** question.letters.length }, () => null),
        ),
        says: null,
      };
    case "proof":
      return { kind: "proof", lines: [{ depth: 0, text: "", rule: "", cites: "" }] };
    case "counterexample":
      return {
        kind: "counterexample",
        world: {
          size: question.letters.length ? 1 : 2,
          names: Object.fromEntries(question.names.map((name) => [name, 0])),
          holds: {},
        },
      };
    case "symbols":
      return { kind: "symbols", text: "" };
  }
}

/** The work to send, or null while there is nothing to check yet. */
export function workOf(draft: WorkedDraft): WorkedAnswer | null {
  switch (draft.kind) {
    case "automaton":
      return draft.automaton.states.length ? draft : null;
    case "language":
    case "symbols":
      return draft.unread || !draft.text.trim()
        ? null
        : { kind: draft.kind, text: draft.text };
    case "table":
      return draft.says !== null || draft.cells.flat().some((cell) => cell !== null)
        ? draft
        : null;
    case "proof": {
      // Lines at the end that were never written aren't wrong.
      const written = draft.lines.findLastIndex(
        ({ text, rule, cites }) => text.trim() || rule || cites.trim(),
      );
      return written < 0
        ? null
        : {
            kind: "proof",
            lines: draft.lines.slice(0, Math.min(written + 1, WORKED_MOST.lines)),
          };
    }
    case "counterexample":
      return draft;
  }
}

/** Whether the work needs a large sheet, beside the question where there is room. */
export const isLarge = ({ kind }: { kind: string }): boolean =>
  kind === "automaton" ||
  kind === "table" ||
  kind === "proof" ||
  kind === "counterexample";

/**
 * Whether a card can hold a question and its answer: words to remember, rather than a drawing or
 * a proof to make again, and nothing drawn in what it asks.
 */
export function fitsCard(question: AskedWork | { kind: string }): boolean {
  if (!isWorked(question)) return question.kind !== "label";
  if (question.kind === "language")
    return !question.follows && question.given?.as !== "drawing";
  return question.kind === "table" || question.kind === "symbols";
}
