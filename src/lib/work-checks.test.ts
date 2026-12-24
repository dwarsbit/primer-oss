import { describe, expect, it } from "vitest";
import type { TeacherQuestion } from "@scholarkit/contracts";
import { newExercise, newQuestion } from "./quiz-edit";
import { toCheck } from "./work-checks";

const automaton = (more: object = {}) =>
  ({
    ...newQuestion("automaton"),
    prompt: "Draw it.",
    language: { as: "expression", text: "(0|1)*01" },
    ...more,
  }) as TeacherQuestion;
const quiz = (...parts: TeacherQuestion[]) => ({
  items: [{ ...newExercise(), text: "Words.", parts }],
});

describe("what our engines look at while a quiz is written", () => {
  it("leaves out other kinds, and questions without an answer", () => {
    expect(
      toCheck({
        items: [
          newQuestion("choice"),
          newQuestion("proof"),
          newQuestion("automaton"),
          automaton({ id: "a" }),
        ],
      }).map(({ id }) => id),
    ).toEqual(["a"]);
  });

  it("looks again when the answer changes, and not when only the words around it do", () => {
    const key = (question: TeacherQuestion) => toCheck({ items: [question] })[0]!.key;
    const own = { id: "a" };
    expect(key(automaton({ ...own, hint: "Look back." }))).toBe(key(automaton(own)));
    expect(key(automaton({ ...own, fewest: true }))).not.toBe(key(automaton(own)));
  });

  it("sends the parts before one that builds on them", () => {
    const first = automaton({ id: "a" });
    const next = {
      ...newQuestion("language"),
      id: "b",
      prompt: "Write it.",
      follows: "a",
    } as TeacherQuestion;
    const all = toCheck(quiz(newQuestion("choice"), first, next));
    expect(all.map(({ id, before }) => [id, before.map((one) => one.id)])).toEqual([
      ["a", []],
      ["b", ["a"]],
    ]);
    // Another answer to the first part is another question here.
    const changed = toCheck(quiz(automaton({ id: "a", deterministic: true }), next));
    expect(changed[1]!.key).not.toBe(all[1]!.key);
  });
});
