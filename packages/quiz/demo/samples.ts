// A quiz of every kind, as the quiz master's API sends it, with the marks it would give.

import type {
  AskedItem,
  AskedQuestion,
  AskedResult,
  DrawnAutomaton,
  QuizMasterQuestion,
  QuizMasterResult,
  QuizShow,
} from "@scholarkit/contracts";

const base = {
  level: 1,
  part: 0,
  show: [] as QuizShow[],
  hint: null as string | null,
  problem: null,
};

const ends01: DrawnAutomaton = {
  states: [
    { id: "s0", name: "q0", x: 0, y: 0, accept: false },
    { id: "s1", name: "q1", x: 140, y: 0, accept: false },
    { id: "s2", name: "q2", x: 280, y: 0, accept: true },
  ],
  start: "s0",
  transitions: [
    { from: "s0", to: "s1", read: "0" },
    { from: "s0", to: "s0", read: "1" },
    { from: "s1", to: "s1", read: "0" },
    { from: "s1", to: "s2", read: "1" },
    { from: "s2", to: "s1", read: "0" },
    { from: "s2", to: "s0", read: "1" },
  ],
};

const asked = { picture: null, hint: "", solution: "" };
/** A problem in parts, as a teacher's quiz has it. */
export const PROBLEM: AskedItem[] = [
  {
    id: "e1",
    kind: "exercise",
    title: "A turnstile",
    text: "A turnstile reads coins (c) and pushes (p). It opens for one push after each coin. A day is in order when every push came right after a coin.",
    picture: null,
    parts: [
      {
        ...asked,
        id: "a",
        kind: "automaton",
        prompt: "Draw an automaton that accepts the days in order.",
        symbols: ["c", "p"],
        given: null,
        deterministic: true,
        fewest: false,
        follows: null,
      },
      {
        ...asked,
        id: "b",
        kind: "language",
        prompt: "Write a regular expression for your automaton.",
        hint: "Start with what can come before the first coin.",
        symbols: ["c", "p"],
        given: null,
        form: "expression",
        least: 0,
        follows: "a",
      },
      {
        ...asked,
        id: "c",
        kind: "short",
        prompt: "Why can’t the turnstile count its coins?",
      },
    ],
  },
];

export const SAMPLES: Array<{
  question: QuizMasterQuestion;
  result: Omit<QuizMasterResult, "id" | "found"> &
    Partial<Pick<QuizMasterResult, "found">>;
  topic: string;
}> = [
  {
    topic: "Regression assumptions",
    question: {
      ...base,
      id: "q1",
      kind: "choice",
      prompt:
        "A funnel shape in the residuals against the fitted values points to which problem?",
      point: "Equal variance",
      hint: "Look at how the spread changes as the fitted values grow.",
      choices: [
        "Unequal variance of the residuals",
        "Residuals that aren't normal",
        "Errors that aren't independent",
        "A relation that isn't linear",
      ],
      multiple: false,
    },
    result: {
      verdict: "right",
      points: [{ point: "Equal variance", met: true }],
      note: "",
      why: "A funnel means the spread of the residuals grows with the fitted values: heteroscedasticity.",
      key: { kind: "choice", picked: [0] },
      from: {
        part: 0,
        source: 1,
        page: 312,
        quote:
          "If the spread of the residuals gets wider as the predicted values get bigger, the variance is not equal",
      },
    },
  },
  {
    topic: "Kinematics",
    question: {
      ...base,
      id: "q2",
      kind: "number",
      prompt:
        "A stone falls from rest for 2 s. How fast is it going then? Take $g = 9.81$ m/s².",
      point: "Speed under constant acceleration",
      hint: "Speed is acceleration times time when you start from rest.",
      unit: "m/s",
    },
    result: {
      verdict: "wrong",
      points: [{ point: "Speed under constant acceleration", met: false }],
      note: "",
      why: "From rest, $v = g t = 9.81 \\times 2$.",
      key: { kind: "number", value: 19.62, unit: "m/s", tolerance: 0.05 },
      from: null,
    },
  },
  {
    topic: "Linear models",
    question: {
      ...base,
      id: "q3",
      kind: "equation",
      level: 2,
      prompt:
        "Write the model for the score $y$ with hours $x$ as the predictor, an intercept $b_0$ and slope $b_1$.",
      point: "The linear model",
      hint: "One predictor: an intercept, a slope and an error.",
      show: [{ kind: "equation", latex: "\\hat{y} = b_0 + b_1 x" }],
    },
    result: {
      verdict: "right",
      points: [{ point: "The linear model", met: true }],
      note: "",
      why: "Each score is the line's prediction plus an error.",
      key: { kind: "equation", latex: "y=b_0+b_1x+\\varepsilon" },
      from: null,
    },
  },
  {
    topic: "Regression assumptions",
    question: {
      ...base,
      id: "q4",
      kind: "sketch",
      level: 2,
      prompt:
        "Sketch the residuals against the fitted values you'd expect when the variance of the residuals isn't equal.",
      point: "Equal variance",
      canvas: { kind: "axes", x: "Fitted values", y: "Residuals" },
    },
    result: {
      verdict: "right",
      points: [
        { point: "Points centred on zero", met: true },
        { point: "Spread grows with the fitted values", met: true },
      ],
      note: "Your points spread further from zero as the fitted values grow: the fan shape of unequal variance.",
      why: "",
      key: {
        kind: "sketch",
        text: "A fan: points around zero, spreading out to the right.",
      },
      from: null,
    },
  },
  {
    topic: "t-tests",
    question: {
      ...base,
      id: "q5",
      kind: "label",
      level: 3,
      prompt:
        "Finish the diagram: which test do you use to compare the means of two groups? Drag a test into each gap.",
      point: "Choosing a t-test",
      mermaid:
        "flowchart LR\n  A[Two groups] --> B{The same people twice?}\n  B -- Yes --> C[GAP1]\n  B -- No --> D{Equal variances?}\n  D -- Yes --> E[GAP2]\n  D -- No --> F[GAP3]",
      gaps: 3,
      labels: ["Welch's t-test", "Paired t-test", "Mann–Whitney U", "Student's t-test"],
    },
    result: {
      verdict: "partly",
      points: [{ point: "Choosing a t-test", met: false }],
      note: "",
      why: "Paired data take the paired test; unequal variances take Welch's.",
      key: { kind: "label", placed: [1, 3, 0] },
      from: null,
    },
  },
  {
    topic: "Regression assumptions",
    question: {
      ...base,
      id: "q6",
      kind: "order",
      prompt: "Put the steps of checking a linear model in order.",
      point: "Order of checks",
      items: [
        "Plot the residuals against the fitted values",
        "Fit the model",
        "Report the model",
        "Look for outliers and influential cases",
      ],
    },
    result: {
      verdict: "partly",
      points: [{ point: "Order of checks", met: false }],
      note: "",
      why: "Fit, then look at outliers, then the residuals, then report.",
      key: { kind: "order", order: [1, 3, 0, 2] },
      from: null,
    },
  },
  {
    topic: "Research designs",
    question: {
      ...base,
      id: "q7",
      kind: "match",
      prompt: "Match each design to the threat it is most open to.",
      point: "Threats to validity",
      left: [
        "Pretest and posttest, one group",
        "Two groups, not random",
        "Survey at one moment",
      ],
      right: ["Selection", "Maturation", "Reverse causation"],
    },
    result: {
      verdict: "right",
      points: [{ point: "Threats to validity", met: true }],
      note: "",
      why: "",
      key: { kind: "match", matched: [1, 0, 2] },
      from: null,
    },
  },
  {
    topic: "Economics: supply and demand",
    question: {
      ...base,
      id: "q8",
      kind: "short",
      level: 3,
      prompt:
        "The graph shows demand before and after a change. What happened, and what does it do to the price?",
      point: "Shifts of demand",
      show: [
        {
          kind: "graph",
          graph: {
            x: { min: 0, max: 10, label: "Quantity" },
            y: { min: 0, max: 10, label: "Price" },
            curves: [
              { latex: "y=8-0.7x", label: "D₁" },
              { latex: "y=10-0.7x", label: "D₂" },
              { latex: "y=1+0.6x", label: "S" },
            ],
            points: [],
          },
        },
      ],
    },
    result: {
      verdict: "partly",
      points: [
        { point: "Demand shifted to the right", met: true },
        { point: "The price goes up", met: false },
      ],
      note: "Right that demand grew. Where the new demand line meets supply, the price is higher too.",
      why: "",
      key: {
        kind: "short",
        text: "Demand rose (shifted right), so the price and the quantity both go up.",
      },
      from: {
        part: 0,
        source: 0,
        page: null,
        quote: "A rise in demand moves the curve to the right and raises the price",
      },
    },
  },
  {
    topic: "Homeostasis",
    question: {
      ...base,
      id: "q9",
      kind: "sketch",
      level: 2,
      prompt:
        "Draw the arrow that makes this a negative feedback loop, and write a minus sign on it.",
      point: "Negative feedback",
      canvas: {
        kind: "diagram",
        mermaid:
          "flowchart LR\n  A[Blood sugar rises] --> B[Pancreas releases insulin]\n  B --> C[Cells take up sugar]\n  C --> D[Blood sugar falls]",
      },
    },
    result: {
      verdict: "right",
      points: [
        { point: "Arrow from the effect back to the start", met: true },
        { point: "Marked as lowering it", met: true },
      ],
      note: "Your arrow runs from the fall in blood sugar back to the rise, marked minus.",
      why: "",
      key: { kind: "sketch", text: "An arrow from D back to A, marked minus." },
      from: null,
    },
  },
  {
    topic: "Finite automata",
    question: {
      ...base,
      id: "w1",
      kind: "automaton",
      prompt:
        "Draw a deterministic automaton for the words over 0 and 1 that end in 01.",
      point: "Automata from a description",
      hint: "Remember in each state how much of 01 was just read.",
      symbols: ["0", "1"],
      given: null,
      deterministic: true,
      fewest: false,
      follows: null,
    },
    result: {
      verdict: "wrong",
      points: [],
      note: "",
      why: "Each state remembers how much of 01 the word ends in.",
      key: { kind: "automaton", automaton: ends01, text: null },
      from: null,
      found: {
        followed: false,
        evidence: {
          is: "word",
          word: "011",
          accepts: true,
          path: ["q0", "q1", "q2", "q2"],
        },
      },
    },
  },
  {
    topic: "Regular expressions",
    question: {
      ...base,
      id: "w2",
      kind: "language",
      prompt: "",
      point: "From an automaton to an expression",
      symbols: ["0", "1"],
      given: { as: "drawing", automaton: ends01 },
      form: "expression",
      least: 0,
      follows: "w1",
    },
    result: {
      verdict: "right",
      points: [],
      note: "",
      why: "",
      key: { kind: "language", text: "(0|1)*01" },
      from: null,
      found: { followed: true, evidence: null },
    },
  },
  {
    topic: "Grammars",
    question: {
      ...base,
      id: "w3",
      kind: "language",
      prompt: "Write a grammar for as many a’s as b’s, the a’s first.",
      point: "Context-free grammars",
      symbols: ["a", "b"],
      given: null,
      form: "grammar",
      least: 0,
      follows: null,
    },
    result: {
      verdict: "wrong",
      points: [],
      note: "",
      why: "",
      key: { kind: "language", text: "S → a S b | ε" },
      from: null,
      found: {
        followed: false,
        evidence: { is: "word", word: "", accepts: false, path: null },
      },
    },
  },
  {
    topic: "Truth tables",
    question: {
      ...base,
      id: "w4",
      kind: "table",
      prompt: "",
      point: "Validity",
      mode: "argument",
      formulas: ["P → Q", "¬P", "¬Q"],
      letters: ["P", "Q"],
      columns: ["P → Q", "¬P", "¬Q"],
    },
    result: {
      verdict: "partly",
      points: [],
      note: "",
      why: "In row 3 both premises are true and the conclusion is false.",
      key: {
        kind: "table",
        cells: [
          [true, false, true, true],
          [false, false, true, true],
          [false, true, false, true],
        ],
        says: "invalid",
      },
      from: null,
      found: {
        followed: false,
        evidence: {
          is: "cells",
          wrong: [
            [0, 1],
            [2, 2],
          ],
          says: false,
        },
      },
    },
  },
  {
    topic: "Natural deduction",
    question: {
      ...base,
      id: "w5",
      kind: "proof",
      prompt: "",
      point: "Proof by cases",
      premises: ["P ∨ Q", "¬P"],
      conclusion: "Q",
      off: [],
    },
    result: {
      verdict: "partly",
      points: [],
      note: "",
      why: "",
      key: {
        kind: "proof",
        lines: [
          { depth: 1, text: "P", rule: "AS", cites: "" },
          { depth: 1, text: "⊥", rule: "notE", cites: "2, 3" },
          { depth: 1, text: "Q", rule: "X", cites: "4" },
          { depth: 1, text: "Q", rule: "AS", cites: "" },
          { depth: 0, text: "Q", rule: "orE", cites: "1, 3–5, 6–6" },
        ],
      },
      from: null,
      found: { followed: false, evidence: { is: "lines", wrong: [3], ends: false } },
    },
  },
  {
    topic: "Counterexamples",
    question: {
      ...base,
      id: "w6",
      kind: "counterexample",
      prompt: "",
      point: "Validity",
      premises: ["P → Q", "Q"],
      conclusion: "P",
      letters: ["P", "Q"],
      names: [],
      predicates: [],
    },
    result: {
      verdict: "partly",
      points: [],
      note: "",
      why: "",
      key: {
        kind: "counterexample",
        world: { size: 1, names: {}, holds: { "P/0": [], "Q/0": [[]] } },
      },
      from: null,
      found: { followed: false, evidence: { is: "premise", premise: 2 } },
    },
  },
  {
    topic: "Counterexamples",
    question: {
      ...base,
      id: "w7",
      kind: "counterexample",
      prompt: "",
      point: "Order of quantifiers",
      premises: ["∀x∃yL(x, y)"],
      conclusion: "∃y∀xL(x, y)",
      letters: [],
      names: [],
      predicates: [{ name: "L", places: 2 }],
    },
    result: {
      verdict: "wrong",
      points: [],
      note: "",
      why: "",
      key: {
        kind: "counterexample",
        world: {
          size: 2,
          names: {},
          holds: {
            "L/2": [
              [0, 1],
              [1, 0],
            ],
          },
        },
      },
      from: null,
      found: { followed: false, evidence: { is: "premise", premise: 1 } },
    },
  },
  {
    topic: "Sentences in symbols",
    question: {
      ...base,
      id: "w8",
      kind: "symbols",
      prompt: "Every student read a book.",
      point: "Translation",
      letters: [
        { letter: "S", means: "… is a student" },
        { letter: "B", means: "… is a book" },
        { letter: "R", means: "… read …" },
      ],
    },
    result: {
      verdict: "wrong",
      points: [],
      note: "",
      why: "",
      key: { kind: "symbols", text: "∀x(S(x) → ∃y(B(y) ∧ R(x, y)))" },
      from: null,
      found: {
        followed: false,
        evidence: {
          is: "case",
          holds: false,
          world: { size: 1, names: {}, holds: { "S/1": [], "B/1": [], "R/2": [] } },
        },
      },
    },
  },
];

const box = (id: string, text: string, x: number, y: number, w: number) => ({
  id,
  text,
  at: { x, y, w, h: 46 },
});
const cortisol = {
  hint: "Too much of it makes the body ask for less.",
  picture: null,
  prompt:
    "How does the body keep its level of cortisol steady? Draw an arrow for each effect, and choose what it does.",
  kind: "diagram" as const,
  words: ["inhibits", "releases", "stimulates"],
  way: true,
};
const unmarked = {
  self: false,
  points: [],
  met: null,
  gaps: [],
  notes: [],
  solution: "",
};
const BOXES = [
  box("b1", "Adrenal cortex", 325, 287, 150),
  box("b2", "Cortisol", 70, 202, 120),
  box("b3", "Hypothalamus", 225, 37, 150),
  box("b4", "Pituitary gland", 455, 147, 150),
];
const RIGHT_DIAGRAM = {
  kind: "diagram" as const,
  boxes: BOXES.map(({ id, at }) => ({ id, x: at.x, y: at.y })),
  arrows: [
    { from: "b3", to: "b4", word: "stimulates" },
    { from: "b4", to: "b1", word: "stimulates" },
    { from: "b1", to: "b2", word: "releases" },
    { from: "b2", to: "b3", word: "inhibits" },
    { from: "b2", to: "b4", word: "inhibits" },
  ],
};
const DIAGRAM_RESULT: AskedResult = {
  ...unmarked,
  verdict: "partly",
  key: RIGHT_DIAGRAM,
  found: {
    followed: false,
    evidence: {
      is: "diagram",
      arrows: ["right", "right", "right", "word"],
      of: 5,
      missing: 1,
      wrongBoxes: [],
      missingBoxes: 0,
    },
  },
};

/** Questions with their work beside them, and how the answer is marked. */
export const WORK: Record<string, { question: AskedQuestion; result: AskedResult }> = {
  solution: {
    question: {
      id: "s1",
      kind: "solution",
      prompt:
        "Solve $x^2-6x+5=0$ by completing the square. Write one step on each line.",
      hint: "What do you add to make a square?",
      picture: null,
      goal: "solve",
      name: "x",
      from: "x^2-6x+5=0",
      steps: true,
      follows: null,
      uses: null,
    },
    result: {
      ...unmarked,
      verdict: "partly",
      key: {
        kind: "solution",
        answer: "x=1 \\lor x=5",
        way: ["(x-3)^2=4", "x-3=\\pm 2", "x=1 \\lor x=5"],
      },
      found: {
        followed: false,
        evidence: {
          is: "solution",
          lines: [
            { is: "right", rounded: false },
            { is: "loses", value: "x=1", slip: null, from: 0 },
            { is: "right", rounded: false },
          ],
          reached: false,
          unfinished: false,
          found: { right: 1, of: 2 },
          noConstant: false,
          shown: true,
        },
      },
    },
  },
  diagram: {
    question: { ...cortisol, id: "d1", boxes: BOXES },
    result: DIAGRAM_RESULT,
  },
  pick: {
    question: {
      ...cortisol,
      id: "d2",
      boxes: [
        ...BOXES,
        box("b5", "Insulin", 0, 0, 120),
        box("b6", "Thyroid gland", 0, 0, 120),
      ].map((one) => ({ ...one, at: null })),
    },
    result: DIAGRAM_RESULT,
  },
};
