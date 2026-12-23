import {
  teacherQuizContent,
  type AskedAnswer,
  type QuizTotalsResponse,
} from "@scholarkit/contracts";
import { describe, expect, it } from "vitest";
import { resultRows, toGoOver } from "./results";

const content = teacherQuizContent.parse({
  items: [
    {
      id: "a",
      kind: "choice",
      prompt: "Which?",
      choices: [{ text: "Equal variance", right: true }, { text: "Linearity" }],
    },
    {
      id: "case",
      kind: "exercise",
      text: "Three groups",
      parts: [
        { id: "b", kind: "blanks", text: "Data are {{collected}} by {{chance}}." },
        { id: "c", kind: "short", prompt: "Why?", points: ["Pulls the line"] },
      ],
    },
    { id: "d", kind: "order", prompt: "Order", items: ["Fit", "Plot"] },
    {
      id: "e",
      kind: "match",
      prompt: "Match",
      pairs: [
        { left: "QQ", right: "Normality" },
        { left: "Scale", right: "Spread" },
      ],
    },
    { id: "f", kind: "number", prompt: "How many?", value: 3, unit: "cases" },
  ],
});
const totals = (
  id: string,
  right: number,
  more: { picks?: number[]; missed?: number[]; common?: AskedAnswer } = {},
) => ({
  id,
  answered: 10,
  totals: {
    right,
    partly: 0,
    wrong: 10 - right,
    picks: more.picks ?? [],
    missed: more.missed ?? [],
    common: more.common ? { answer: more.common, count: 4 } : null,
  },
});
const response = (questions: QuizTotalsResponse["questions"]): QuizTotalsResponse => ({
  started: 10,
  finished: 8,
  content,
  questions,
});

describe("a quiz's results", () => {
  it("put the hardest question first, and say what went wrong most", () => {
    const rows = resultRows(
      response([
        totals("a", 8, { picks: [8, 2] }),
        totals("b", 6, { common: { kind: "blanks", given: ["Collected", "hand"] } }),
        totals("c", 5, { missed: [3] }),
        totals("d", 4, { common: { kind: "order", order: [1, 0] } }),
        totals("e", 9, { common: { kind: "match", matched: [1, 0] } }),
        totals("f", 9, { common: { kind: "number", value: 2.5 } }),
      ]),
    );
    expect(rows.map(({ number, right, wrong }) => [number, right, wrong])).toEqual([
      ["3", 40, "4 put “Plot” in place 1"],
      ["2b", 50, "3 missed “Pulls the line”"],
      ["2a", 60, "4 wrote “hand”"],
      ["1", 80, "2 picked “Linearity”"],
      ["4", 90, "4 matched “QQ” with “Spread”"],
      ["5", 90, "4 answered 2.5 cases"],
    ]);
    expect(rows[2]!.title).toBe("Data are ___ by ___.");
    expect(toGoOver(rows)?.id).toBe("d");
  });

  it("keep the quiz's order while too few answered, with nothing to go over", () => {
    const rows = resultRows(
      response(content.items.map(({ id }) => ({ id, answered: 2, totals: null }))),
    );
    expect(rows.map(({ number }) => number)).toEqual(["1", "2a", "2b", "3", "4", "5"]);
    expect(rows.every(({ right, wrong }) => right === null && wrong === "")).toBe(true);
    expect(toGoOver(rows)).toBeNull();
  });
});
