/**
 * What the quiz editor does to a quiz's questions: every change gives new content, so React and
 * the saver see it. A question is found by its id, wherever it is: on the page or in an exercise.
 */

import {
  quizProblems,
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

/** An empty question, with the first rows to fill in. */
export function newQuestion(kind: TeacherQuestionKind): TeacherQuestion {
  const base = { id: newId(), prompt: "", picture: null, hint: "", solution: "" };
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

/** A copy with ids of its own. */
export const copyItem = <T extends TeacherQuizItem>(item: T): T =>
  item.kind === "exercise"
    ? {
        ...item,
        id: newId(),
        parts: item.parts.map((part) => ({ ...part, id: newId() })),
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

/** Why a quiz can't be shared yet, or null when it can. */
export function quizWaiting(content: TeacherQuizContent): string | null {
  if (!content.items.length) return t("Add a question first.");
  const unfinished = quizProblems(content).length;
  return unfinished
    ? tn(
        unfinished,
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
  }
}
