import { teacherQuestionKinds, teacherQuizContent } from "@scholarkit/contracts";
import { describe, expect, it } from "vitest";
import {
  changeItem,
  copyItem,
  insertItem,
  itemTitle,
  moveItem,
  newExercise,
  newId,
  newQuestion,
  removeItem,
  spotOf,
} from "./quiz-edit";

const quiz = () => {
  const [a, b, c, d] = [
    newQuestion("choice"),
    newQuestion("short"),
    newQuestion("number"),
    newQuestion("order"),
  ];
  const exercise = { ...newExercise(), parts: [b, c] };
  return {
    a,
    b,
    c,
    d,
    exercise,
    content: { description: "", items: [a, exercise, d] },
  };
};

describe("editing a quiz", () => {
  it("makes questions the server takes", () => {
    const items = [...teacherQuestionKinds.map(newQuestion), newExercise()];
    expect(teacherQuizContent.parse({ items }).items).toEqual(items);
    expect(newId()).toMatch(/^[a-z0-9]{12}$/);
  });

  it("changes, removes and puts back questions, in an exercise too", () => {
    const { content, c, exercise } = quiz();
    const changed = changeItem(
      content,
      c.id,
      (one) => ({ ...one, prompt: "Work out F" }) as typeof one,
    );
    expect(changed.items[1]).toMatchObject({ parts: [{}, { prompt: "Work out F" }] });
    const spot = spotOf(content, c.id)!;
    expect(spot).toEqual({ exercise: exercise.id, at: 1 });
    const without = removeItem(content, c.id);
    expect(spotOf(without, c.id)).toBeNull();
    expect(insertItem(without, c, spot)).toEqual(content);
    // Its exercise went too: it comes back at the end of the page.
    const alone = insertItem(removeItem(content, exercise.id), c, spot);
    expect(spotOf(alone, c.id)).toEqual({ exercise: null, at: 2 });
  });

  it("moves questions among the ones they stand with", () => {
    const { content, a, b, c, d, exercise } = quiz();
    expect(moveItem(content, null, 0, 2).items.map((one) => one.id)).toEqual([
      exercise.id,
      d.id,
      a.id,
    ]);
    expect(moveItem(content, exercise.id, 1, 0).items[1]).toMatchObject({
      parts: [{ id: c.id }, { id: b.id }],
    });
  });

  it("copies a question with ids of its own", () => {
    const { exercise } = quiz();
    const copy = copyItem(exercise);
    expect(
      new Set([copy, ...copy.parts, exercise, ...exercise.parts].map((o) => o.id)).size,
    ).toBe(6);
  });

  it("names a question by its first line, blanks left open", () => {
    const blanks = {
      ...newQuestion("blanks"),
      text: "The data were {{collected|gathered}}.",
    };
    expect(itemTitle(blanks)).toBe("The data were ___.");
    expect(itemTitle({ ...newExercise(), text: "Three methods.\nTen each." })).toBe(
      "Three methods.",
    );
  });
});
