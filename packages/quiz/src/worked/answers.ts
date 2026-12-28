import {
  chartLook,
  drawnMolecule,
  isWorked,
  testLook,
  WORKED_MOST,
  type AskedWork,
  type ChartKind,
  type ChartLook,
  type DrawnAutomaton,
  type TestLook,
  type TestSort,
  type WorkedAnswer,
} from "@scholarkit/contracts";
import { parseNumber } from "../numbers";

/**
 * The work a student is doing. An expression, a grammar or a sentence that can't be read yet is
 * `unread`: the engine that tells loads with the field, so the field says so.
 */
export type WorkedDraft =
  | Exclude<
      WorkedAnswer,
      { kind: "language" | "symbols" | "reading" | "chart" | "test" }
    >
  | { kind: "language"; text: string; unread?: boolean }
  | { kind: "symbols"; text: string; unread?: boolean }
  | { kind: "reading"; text: string; name: string | null }
  | { kind: "chart"; look: ChartDraft }
  | { kind: "test"; look: TestDraft };

/** A chart in the making: no kind is chosen for the student. */
export type ChartDraft = Omit<ChartLook, "kind"> & { kind: ChartKind | null };
/** A test in the making: what it finds out and who was measured are the student's to choose. */
export type TestDraft = Omit<TestLook, "sort" | "same"> & {
  sort: TestSort | null;
  same: boolean | null;
};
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
    case "reading":
      return { kind: "reading", text: "", name: null };
    case "chart":
      return { kind: "chart", look: { ...chartLook.parse({}), kind: null } };
    case "test":
      return { kind: "test", look: { ...testLook.parse({}), sort: null, same: null } };
    case "solution":
      return { kind: "solution", lines: [""] };
    case "diagram":
      return {
        kind: "diagram",
        boxes: question.boxes.flatMap(({ id, at }) =>
          at ? [{ id, x: at.x, y: at.y }] : [],
        ),
        arrows: [],
      };
    case "molecule":
      return { kind: "molecule", drawing: drawnMolecule.parse({}) };
    case "stereo":
      return { kind: "stereo", centers: [] };
    case "mechanism":
      return { kind: "mechanism", curves: [] };
  }
}

/** Work that was sent, to show it again. */
export const workDraftOf = (answer: WorkedAnswer): WorkedDraft =>
  answer.kind === "reading"
    ? { ...answer, text: answer.value === null ? "" : String(answer.value) }
    : answer;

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
    case "reading": {
      const value = parseNumber(draft.text);
      return value === null && draft.name === null
        ? null
        : { kind: "reading", value, name: draft.name };
    }
    case "chart": {
      const { kind, x, y } = draft.look;
      return kind === null || (x === null && y === null)
        ? null
        : { kind: "chart", look: { ...draft.look, kind } };
    }
    case "test": {
      const { sort, first, second, same } = draft.look;
      const people = sort === "groups" || sort === "moments";
      return sort === null ||
        first === null ||
        second === null ||
        (people && same === null)
        ? null
        : {
            kind: "test",
            look: { ...draft.look, sort, same: people && same === true },
          };
    }
    case "solution": {
      const written = draft.lines.findLastIndex((line) => line.trim());
      return written < 0
        ? null
        : { kind: "solution", lines: draft.lines.slice(0, written + 1) };
    }
    case "diagram":
      return draft.arrows.length ? draft : null;
    case "molecule":
      return draft.drawing.atoms.length ? draft : null;
    case "stereo":
      return draft.centers.length ? draft : null;
    case "mechanism":
      return draft.curves.length ? draft : null;
  }
}

/** Whether the work needs a large sheet, beside the question where there is room. */
export const isLarge = ({ kind }: { kind: string }): boolean =>
  kind === "automaton" ||
  kind === "table" ||
  kind === "proof" ||
  kind === "counterexample" ||
  kind === "reading" ||
  kind === "chart" ||
  kind === "test" ||
  kind === "solution" ||
  kind === "diagram" ||
  kind === "molecule" ||
  kind === "stereo" ||
  kind === "mechanism";

/**
 * Whether a card can hold a question and its answer: words to remember, rather than a drawing or
 * a proof to make again, and nothing drawn in what it asks.
 */
export function fitsCard(question: AskedWork | { kind: string }): boolean {
  if (!isWorked(question)) return question.kind !== "label";
  if (question.kind === "language")
    return !question.follows && question.given?.as !== "drawing";
  if (question.kind === "solution") return !question.follows;
  return question.kind === "table" || question.kind === "symbols";
}
