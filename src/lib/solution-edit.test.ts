import { describe, expect, it } from "vitest";
import type { TeacherQuestion } from "@scholarkit/contracts";
import { newQuestion } from "./quiz-edit";
import {
  hasNumbers,
  isSystem,
  keepsNumbers,
  lettersIn,
  startFrom,
  taskKey,
  tasksFor,
} from "./solution-edit";

type Solution = Extract<TeacherQuestion, { kind: "solution" }>;
const solution = (own: Partial<Solution> = {}): Solution => ({
  ...(newQuestion("solution") as Solution),
  ...own,
});
const keys = (from: string) => tasksFor(from).map(taskKey);

describe("what a teacher can ask about a formula", () => {
  it("solves an equation for any letter in it, x first", () => {
    expect(keys("2x + 5 = 13")).toEqual(["solve:x"]);
    expect(lettersIn("a x^2 + b_1 = \\theta")).toEqual(["x", "a", "b_1", "\\theta"]);
    expect(keys("T = 2\\pi\\sqrt{\\frac{l}{g}}")).toEqual([
      "solve:T",
      "solve:l",
      "solve:g",
    ]);
  });

  it("solves a system for everything in it", () => {
    const system = "\\begin{cases}2x+y=7\\\\x-y=2\\end{cases}";
    expect(isSystem(system)).toBe(true);
    expect(isSystem("x^2 = 4")).toBe(false);
    expect(keys(system)).toEqual(["solve:"]);
  });

  it("works out, rewrites or differentiates a formula without an equals sign", () => {
    expect(keys("x^2+3x")).toContain("factor:");
    expect(keys("f(x) = x^2 e^x")).toEqual(["derive:", "integrate:"]);
  });

  it("goes along with another formula as far as that fits", () => {
    expect(startFrom(solution(), "3t = 9").name).toBe("t");
    expect(startFrom(solution({ goal: "derive", name: "" }), "x^3").goal).toBe(
      "derive",
    );
  });

  it("makes the numbers of other students again for another formula", () => {
    const before = solution({ from: "2x=4", versions: { from: "2x=4", to: ["3x=6"] } });
    const after = startFrom(before, "5x=10");
    expect(hasNumbers(after)).toBe(true);
    expect(after.versions).toEqual({ from: "5x=10", to: [] });
    expect(startFrom(solution(), "5x=10").versions.to).toEqual([]);
    expect(hasNumbers(startFrom(solution(), "5x=10"))).toBe(false);
  });

  it("sees a formula in the text that keeps its numbers", () => {
    expect(keepsNumbers("Solve $2x + 5 = 13$.", "2x+5=13")).toBe(false);
    expect(keepsNumbers("Solve $2x = 8$ step by step.", "2x+5=13")).toBe(true);
    expect(keepsNumbers("Solve for $x$.", "2x+5=13")).toBe(false);
  });
});
