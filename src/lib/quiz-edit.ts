/**
 * What the quiz editor does to a quiz's questions: every change gives new content, so React and
 * the saver see it. A question is found by its id, wherever it is: on the page or in an exercise.
 */

import {
  chartLook,
  testLook,
  drawnMolecule,
  quizProblems,
  type QuestionCheckResponse,
  type QuizProblem,
  type TeacherExercise,
  type TeacherQuestion,
  type TeacherQuestionKind,
  type TeacherQuizContent,
  type TeacherQuizItem,
} from "@scholarkit/contracts";
import { t, tn } from "@scholarkit/i18n";

const ID_LETTERS = "abcdefghijklmnopqrstuvwxyz0123456789";

/** An id for a new question: it stays with the question, as totals follow it. */
export const newId = () =>
  Array.from(
    crypto.getRandomValues(new Uint8Array(12)),
    (byte) => ID_LETTERS[byte % ID_LETTERS.length],
  ).join("");

/** The answer to a question about words, before it is written. */
const NO_CHART = { columns: [], look: chartLook.parse({}) };
const NOTHING_DRAWN = drawnMolecule.parse({});
const EMPTY_WORDS = {
  language: { as: "expression" as const, text: "" },
  shown: "no" as const,
  accepts: [],
  rejects: [],
  follows: null,
};

/** An empty question, with the first rows to fill in. */
export function newQuestion(kind: TeacherQuestionKind): TeacherQuestion {
  const base = { id: newId(), prompt: "", picture: null, hint: "", solution: "" };
  const worked = { ...base, versions: { from: "", to: [] } };
  const choice = { text: "", right: false, note: "" };
  switch (kind) {
    case "choice":
      return { ...base, kind, choices: [choice, choice] };
    case "short":
      return { ...base, kind, answer: "", points: [] };
    case "blanks":
      return { ...base, kind, text: "" };
    case "number":
      return { ...base, kind, value: null, unit: "", tolerance: 0 };
    case "equation":
      return { ...base, kind, latex: "" };
    case "order":
      return { ...base, kind, items: ["", ""] };
    case "match":
      return {
        ...base,
        kind,
        pairs: [
          { left: "", right: "" },
          { left: "", right: "" },
        ],
      };
    case "automaton":
      return { ...worked, ...EMPTY_WORDS, kind, deterministic: false, fewest: false };
    case "language":
      return { ...worked, ...EMPTY_WORDS, kind, form: "expression", least: 0 };
    case "table":
      return {
        ...worked,
        kind,
        mode: "formula",
        premises: [],
        conclusion: "",
        between: true,
      };
    case "proof":
      return { ...worked, kind, premises: ["", ""], conclusion: "", off: [] };
    case "counterexample":
      return { ...worked, kind, premises: ["", ""], conclusion: "" };
    case "symbols":
      return { ...worked, kind, letters: [{ letter: "", means: "" }], formula: "" };
    case "reading":
      return { ...worked, ...NO_CHART, kind, ask: "value", what: "value", of: "" };
    case "chart":
      return { ...worked, ...NO_CHART, kind, told: false };
    case "test":
      return { ...worked, kind, columns: [], look: testLook.parse({}), told: false };
    case "solution":
      return {
        ...worked,
        kind,
        goal: "solve",
        from: "",
        name: "x",
        answer: "",
        way: [],
        steps: true,
        follows: null,
        uses: "",
      };
    case "diagram":
      return {
        ...worked,
        kind,
        boxes: [],
        arrows: [],
        pick: false,
        extraBoxes: [],
        extraWords: [],
        wordsCount: true,
        wayCounts: true,
      };
    case "molecule":
      return {
        ...worked,
        kind,
        given: NOTHING_DRAWN,
        drawing: NOTHING_DRAWN,
        sides: true,
        told: false,
      };
    case "stereo":
      return { ...worked, kind, drawing: NOTHING_DRAWN, letters: false };
    case "mechanism":
      return { ...worked, kind, drawing: NOTHING_DRAWN };
  }
}

export const newExercise = (): TeacherExercise => ({
  id: newId(),
  kind: "exercise",
  title: "",
  text: "",
  picture: null,
  parts: [],
});

/** Changes one question, part or exercise. */
export function changeItem(
  content: TeacherQuizContent,
  id: string,
  change: (item: TeacherQuizItem) => TeacherQuizItem,
): TeacherQuizContent {
  return {
    ...content,
    items: content.items.map((item) => {
      if (item.id === id) return change(item);
      if (item.kind !== "exercise" || !item.parts.some((part) => part.id === id))
        return item;
      return {
        ...item,
        parts: item.parts.map((part) =>
          part.id === id ? (change(part) as TeacherQuestion) : part,
        ),
      };
    }),
  };
}

/** Where a question is: its place, and the exercise it is a part of. */
export type Spot = { exercise: string | null; at: number };

export function spotOf(content: TeacherQuizContent, id: string): Spot | null {
  const at = content.items.findIndex((item) => item.id === id);
  if (at >= 0) return { exercise: null, at };
  for (const item of content.items) {
    if (item.kind !== "exercise") continue;
    const part = item.parts.findIndex((one) => one.id === id);
    if (part >= 0) return { exercise: item.id, at: part };
  }
  return null;
}

/** Puts a question in at a place; past the end, or in an exercise that is gone, it goes last. */
export function insertItem(
  content: TeacherQuizContent,
  item: TeacherQuizItem,
  spot: Spot,
): TeacherQuizContent {
  if (
    spot.exercise !== null &&
    item.kind !== "exercise" &&
    content.items.some((one) => one.id === spot.exercise)
  )
    return changeItem(content, spot.exercise, (one) =>
      one.kind === "exercise"
        ? { ...one, parts: one.parts.toSpliced(spot.at, 0, item) }
        : one,
    );
  const at = spot.exercise === null ? spot.at : content.items.length;
  return { ...content, items: content.items.toSpliced(at, 0, item) };
}

export function removeItem(
  content: TeacherQuizContent,
  id: string,
): TeacherQuizContent {
  return {
    ...content,
    items: content.items
      .filter((item) => item.id !== id)
      .map((item) =>
        item.kind === "exercise" && item.parts.some((part) => part.id === id)
          ? { ...item, parts: item.parts.filter((part) => part.id !== id) }
          : item,
      ),
  };
}

/** Moves a question among the ones it stands with. */
export function moveItem(
  content: TeacherQuizContent,
  exercise: string | null,
  from: number,
  to: number,
): TeacherQuizContent {
  const moved = <T>(items: T[]) =>
    items.toSpliced(from, 1).toSpliced(to, 0, items[from]!);
  return exercise === null
    ? { ...content, items: moved(content.items) }
    : changeItem(content, exercise, (item) =>
        item.kind === "exercise" ? { ...item, parts: moved(item.parts) } : item,
      );
}

/** Copies of an exercise's parts. One that builds on another builds on its copy. */
function ownParts(parts: TeacherQuestion[]): TeacherQuestion[] {
  const ids = new Map(parts.map(({ id }) => [id, newId()]));
  return parts.map((part) => ({
    ...part,
    id: ids.get(part.id)!,
    ...("follows" in part && part.follows
      ? { follows: ids.get(part.follows) ?? null }
      : {}),
  }));
}

/** A copy with ids of its own. */
export const copyItem = <T extends TeacherQuizItem>(item: T): T =>
  item.kind === "exercise"
    ? {
        ...item,
        id: newId(),
        parts: ownParts(item.parts),
      }
    : { ...item, id: newId() };

/** What to call a question where there is no room for it: its first line. */
export function itemTitle(item: TeacherQuizItem): string {
  const text =
    item.kind === "exercise"
      ? item.title.trim() || item.text
      : item.prompt.trim() ||
        (item.kind === "blanks" ? item.text.replace(/\{\{[^{}]*\}\}/g, "___") : "");
  return text.trim().split("\n")[0]!;
}

/** What our engines say of the questions they mark, by the question's id. */
export type WorkChecks = ReadonlyMap<string, QuestionCheckResponse>;

/**
 * What isn't finished in a quiz: what is missing, and the answers our engines can't mark. A
 * question comes once, with the first thing to do.
 */
export function unfinished(content: TeacherQuizContent, checks: WorkChecks) {
  const missing = quizProblems(content);
  const known = new Set(missing.map(({ id }) => id));
  return [
    ...missing,
    ...[...checks].flatMap(([id, { problem }]) =>
      problem && !known.has(id) ? [{ id, problem }] : [],
    ),
  ];
}

/** Why a quiz can't be shared yet, or null when it can. */
export function quizWaiting(
  content: TeacherQuizContent,
  checks: WorkChecks,
): string | null {
  if (!content.items.length) return t("Add a question first.");
  const open = unfinished(content, checks).length;
  return open
    ? tn(
        open,
        "Finish one question first. It says what it still needs.",
        "Finish {count} questions first. Each says what it still needs.",
      )
    : null;
}

/** What a question still needs, in words. */
export function problemText(
  problem: QuizProblem,
  kind: TeacherQuizItem["kind"] | null,
): string {
  switch (problem) {
    case "no_questions":
      return t("No questions yet");
    case "no_prompt":
      return kind === "blanks" || kind === "exercise"
        ? t("No text yet")
        : t("No question yet");
    case "too_few":
      return kind === "order"
        ? t("Needs two steps or more")
        : kind === "match"
          ? t("Needs two pairs or more")
          : t("Needs two answers or more");
    case "empty_one":
      return kind === "order"
        ? t("A step is empty")
        : kind === "match"
          ? t("A pair isn't complete")
          : t("An answer is empty");
    case "same_twice":
      return kind === "order"
        ? t("Two steps are the same")
        : kind === "match"
          ? t("Two pairs start the same")
          : t("Two answers are the same");
    case "no_right_choice":
      return t("No right answer ticked");
    case "no_answer":
      return t("No answer yet");
    case "no_blanks":
      return t("No blanks yet");
    case "too_many_blanks":
      return t("Too many blanks");
    case "unreadable":
      return kind === "automaton" || kind === "language"
        ? t("We can't read the answer yet")
        : t("We can't read a formula yet");
    case "words_differ":
      return t("A word you tried is the other way now");
    case "nothing_to_find":
      return t("Its answer has no words");
    case "too_large":
      return t("Too large to work out");
    case "not_valid":
      return t("Nothing proves this: it isn't valid");
    case "is_valid":
      return t("It is valid, so there's no counterexample");
    case "letters_differ":
      return t("A letter in the answer isn't explained");
    case "misfit":
      return t("Students can't do this with the formula. Choose something else");
    case "no_solution":
      return t("Nothing solves this, or every number does");
    case "unsolved":
      return t("We can't work this one out. Write the right answer yourself");
    case "answer_differs":
      return t("Your answer isn't what the formula gives");
    case "way_wrong":
      return t("A line of your own way isn't right");
    case "same_boxes":
      return t("Two boxes say the same, or one is empty");
    case "no_word":
      return t("An arrow has no word, and others do");
    case "no_earlier_part":
      return t("The part it builds on is gone or comes later");
    case "versions_same":
      return t("Two versions are the same");
    case "version_wrong":
      return t("One of the versions doesn't work");
    case "no_chart":
      return kind === "reading"
        ? t("No bars, boxes or line to read yet")
        : t("No chart yet");
    case "no_test":
      return t("This test has no answer yet. Check the columns and who was measured.");
    case "not_in_chart":
      return t("Choose what students read");
    case "too_close":
      return t("Two groups are too close to tell apart");
    case "too_many_bonds":
      return t("An atom has more bonds than it can have");
    case "no_centers":
      return t("This molecule has no stereocenters");
    case "no_wedge":
      return t("A stereocenter has no wedge yet, so it isn’t R or S");
    case "no_reaction":
      return t("No reaction arrow with something before and after it yet");
    case "no_arrows":
      return t("No curved arrows yet");
    case "arrows_differ":
      return t("Your curved arrows don’t give what is drawn after the arrow");
  }
}
