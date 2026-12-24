import { describe, expect, it } from "vitest";
import { pathOf, sideOf, viewOf, type View } from "./views";

describe("views", () => {
  it("read back the addresses they make", () => {
    const views: View[] = [
      { kind: "today" },
      { kind: "exams" },
      { kind: "drills", drill: null, level: 1 },
      { kind: "drills", drill: "proofs", level: 3 },
      { kind: "review", deck: null },
      { kind: "review", deck: "AbC_12" },
      { kind: "cards", deck: null },
      { kind: "cards", deck: "AbC_12" },
      { kind: "course", course: "Year 2/Statistics & R.md" },
      {
        kind: "practice",
        course: "Year 2/Statistics & R.md",
        topic: "Linear models 2",
        style: "exam",
      },
      { kind: "quizzes" },
      { kind: "quiz", quiz: "AbC_12", page: "write" },
      { kind: "quiz", quiz: "AbC_12", page: "try" },
      { kind: "quiz", quiz: "AbC_12", page: "results", share: null },
      { kind: "quiz", quiz: "AbC_12", page: "results", share: "s-1" },
      { kind: "quiz", quiz: "A", page: "results", share: null, by: "student" },
      {
        kind: "quiz",
        quiz: "A",
        page: "results",
        share: "s-1",
        by: "student",
        student: "p_2",
      },
      { kind: "class", class: "AbC_12" },
      { kind: "class", class: "AbC_12", page: "students" },
      { kind: "assignments" },
      { kind: "assignment", assignment: "AbC_12", page: "write" },
      { kind: "assignment", assignment: "AbC_12", page: "try" },
      { kind: "to-grade" },
      { kind: "grading", share: "s-1", student: null },
      { kind: "grading", share: "s-1", student: "p_2" },
      { kind: "keep", attempt: "x_-9" },
    ];
    for (const view of views) {
      const [path, search = ""] = pathOf(view).split("?");
      expect(viewOf(path!, search)).toEqual(view);
    }
  });

  it("are on the side they belong to", () => {
    expect(sideOf(viewOf("/quizzes/abc/try"))).toBe("create");
    expect(sideOf(viewOf("/classes/abc"))).toBe("create");
    expect(sideOf(viewOf("/to-grade/abc"))).toBe("create");
    expect(sideOf(viewOf("/cards"))).toBe("practice");
    expect(sideOf(viewOf("/keep", "try=abc"))).toBe("practice");
  });

  it("take Today for an address they don't know, and practice for a style they don't", () => {
    expect(viewOf("/somewhere")).toEqual({ kind: "today" });
    expect(viewOf("/practice", "course=a.md&topic=b&style=loud")).toEqual({
      kind: "practice",
      course: "a.md",
      topic: "b",
      style: "practice",
    });
  });
});
