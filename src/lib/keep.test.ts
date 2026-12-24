import { describe, expect, it } from "vitest";
import type {
  AskedResult,
  QuizAttempt,
  QuizMasterQuestion,
  QuizMasterResult,
} from "@scholarkit/contracts";
import { masterCard, missedCards } from "./keep";
import type { QuizCandidate } from "./quiz";

const base = {
  id: "q1",
  level: 2,
  part: 0,
  show: [],
  point: "Assumptions",
  hint: null,
  problem: null,
};
const result = (key: QuizMasterResult["key"]): QuizMasterResult => ({
  id: "q1",
  verdict: "wrong",
  points: [],
  note: "",
  why: "Uneven spread breaks the test's standard errors.",
  key,
  from: {
    part: 0,
    source: 0,
    page: 312,
    quote: "The residuals have the same variance.",
  },
  found: null,
});
const reading = {
  kind: "reading",
  key: "r1",
  title: "Field (2018): Discovering statistics",
  binder: { binder: "b1", path: "items/Field 2018.md", item: "Field 2018" },
} as unknown as QuizCandidate;

describe("keep as a card", () => {
  it("puts the right choice and why on the back, the passage as its source", () => {
    const question: QuizMasterQuestion = {
      ...base,
      kind: "choice",
      prompt: "What does homoscedasticity mean?",
      choices: ["Equal variance", "Normal errors"],
      multiple: false,
    };
    const card = masterCard(
      question,
      result({ kind: "choice", picked: [0] }),
      [[reading]],
      "Regression",
    );
    expect(card).toEqual({
      front: "What does homoscedasticity mean?",
      back: "Equal variance\n\nUneven spread breaks the test's standard errors.",
      topic: "Regression",
      source: {
        kind: "practice",
        label: "Field (2018), page 312",
        quote: "The residuals have the same variance.",
        link: { app: "binder", project: "b1", file: "items/Field 2018.md", page: null },
      },
    });
  });

  it("writes an order out and leaves diagrams alone", () => {
    const order: QuizMasterQuestion = {
      ...base,
      kind: "order",
      prompt: "Order the steps.",
      items: ["Fit", "Check", "Report"],
    };
    expect(
      masterCard(order, result({ kind: "order", order: [0, 1, 2] }), [[]], null)?.back,
    ).toMatch(/^1\. Fit\n2\. Check\n3\. Report\n\n/);
    const label: QuizMasterQuestion = {
      ...base,
      kind: "label",
      prompt: "Label it.",
      mermaid: "graph LR; GAP1-->GAP2",
      gaps: 2,
      labels: ["X", "Y"],
    };
    expect(
      masterCard(label, result({ kind: "label", placed: [0, 1] }), [[]], null),
    ).toBeNull();
  });
});

describe("a question marked by an engine", () => {
  const symbols: QuizMasterQuestion = {
    ...base,
    kind: "symbols",
    prompt: "Every student passes.",
    letters: [
      { letter: "S(x)", means: "x is a student" },
      { letter: "P(x)", means: "x passes" },
    ],
  };

  it("fits on a card when its answer is a line to remember", () => {
    const card = masterCard(
      symbols,
      result({ kind: "symbols", text: "∀x(S(x) → P(x))" }),
      [[]],
      null,
    );
    expect(card?.front).toBe(
      "Every student passes.\n\nS(x): x is a student\nP(x): x passes",
    );
    expect(card?.back).toMatch(/^∀x\(S\(x\) → P\(x\)\)/);
  });

  it("stays off cards when it is work to do again", () => {
    const proof: QuizMasterQuestion = {
      ...base,
      kind: "proof",
      prompt: "Prove it.",
      premises: ["P → Q", "P"],
      conclusion: "Q",
      off: [],
    };
    expect(
      masterCard(proof, result({ kind: "proof", lines: [] }), [[]], null),
    ).toBeNull();
  });
});

describe("what a student missed in a teacher's quiz", () => {
  const base = { picture: null, hint: "" };
  const result = (key: AskedResult["key"], over: Partial<AskedResult> = {}) => ({
    verdict: "wrong" as const,
    self: false,
    points: [],
    met: null,
    gaps: [],
    notes: [],
    solution: "",
    found: null,
    key,
    ...over,
  });
  const attempt: QuizAttempt = {
    id: "t1",
    quiz: { id: "q", title: "ANOVA by hand", description: "", by: "Sam Jansen" },
    version: 1,
    reveal: "each",
    due: null,
    finished: true,
    items: [
      {
        ...base,
        id: "a",
        kind: "choice",
        prompt: "Which?",
        choices: ["Linearity", "Equal variance"],
        multiple: false,
      },
      {
        id: "case",
        kind: "exercise",
        title: "",
        text: "Three groups of ten.",
        picture: null,
        parts: [
          { ...base, id: "b", kind: "blanks", prompt: "", parts: ["F is ", "."] },
          { ...base, id: "c", kind: "number", prompt: "How many?", unit: "" },
        ],
      },
      {
        ...base,
        id: "d",
        kind: "short",
        prompt: "What does it show?",
        picture: { id: "0".repeat(32), alt: "" },
      },
    ],
    answers: [
      {
        id: "a",
        answer: { kind: "choice", picked: [0] },
        result: result({ kind: "choice", picked: [1] }, { solution: "It fans out." }),
      },
      {
        id: "b",
        answer: { kind: "blanks", given: ["6"] },
        result: result({ kind: "blanks", answers: [["7", "7.0"]] }),
      },
      {
        id: "c",
        answer: { kind: "number", value: 3 },
        result: result(
          { kind: "number", value: 3, unit: "", tolerance: 0 },
          { verdict: "right" },
        ),
      },
      {
        id: "d",
        answer: { kind: "short", text: "No idea" },
        result: result({ kind: "short", text: "A fan" }),
      },
    ],
  };

  it("becomes cards, without what was right or needs a picture", () => {
    const { cards, left } = missedCards(attempt);
    expect(left).toBe(1);
    expect(cards.map(({ front, back }) => [front, back])).toEqual([
      ["Which?\n\n• Linearity\n• Equal variance", "Equal variance\n\nIt fans out."],
      ["Three groups of ten.\n\nF is ___.", "F is 7."],
    ]);
    expect(cards[0]!.source).toMatchObject({
      label: "ANOVA by hand, a quiz by Sam Jansen",
    });
  });
});
