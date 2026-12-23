// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import type { TeacherQuestion } from "@scholarkit/contracts";
import { readCursive } from "./cursive";
import { rightAnswer, type Found } from "./found";
import { readGift } from "./gift";
import { readImport } from "./index";
import { htmlText, markdownText, quizMath } from "./text";

/** A question without what every one has. */
const said = ({ question }: Found["questions"][number]) => {
  const { id, picture, ...rest } = question;
  expect(id).toMatch(/^[a-z0-9]{12}$/);
  expect(picture).toBeNull();
  return Object.fromEntries(
    Object.entries(rest).filter(([key, value]) => value !== "" || key === "answer"),
  );
};
const all = (found: Found) => found.questions.map(said);

describe("text from elsewhere", () => {
  it("writes math between dollar signs", () => {
    expect(quizMath("With \\(x^2\\), \\[y\n= 3\\] and $$z$$.")).toBe(
      "With $x^2$, $y = 3$ and $z$.",
    );
  });

  it("reads HTML as plain text", () => {
    const { text, pictures } = htmlText(
      '<p>H<sub>2</sub>O &amp; x<sup>2</sup>, e<sup>n+1</sup></p><p>Then:<br>so</p><ul><li>one</li><li>two</li></ul><script>alert(1)</script><img src="@@PLUGINFILE@@/a.png" alt="A plot">',
    );
    expect(text).toBe("H₂O & x², e^(n+1)\n\nThen:\nso\n\n- one\n- two");
    expect(pictures).toEqual([{ src: "@@PLUGINFILE@@/a.png", alt: "A plot" }]);
  });

  it("reads Markdown as plain text, its math untouched", () => {
    expect(
      markdownText("**Bold** and *it*, `code`, [a link](x.md), $a_1 * b_2 * c$ \\*")
        .text,
    ).toBe("Bold and it, code, a link, $a_1 * b_2 * c$ *");
    expect(markdownText("snake_case_name and 2 * 3 * 4").text).toBe(
      "snake_case_name and 2 * 3 * 4",
    );
  });
});

describe("GIFT", () => {
  const one = (source: string) => {
    const found = readGift(source);
    expect(found.left).toEqual([]);
    expect(found.questions).toHaveLength(1);
    return said(found.questions[0]!);
  };

  it("reads multiple choice, with feedback and a title", () => {
    expect(
      one(
        "// a comment\n::Q1:: Who's buried in Grant's tomb? {\n=Grant #Right.\n~no one #Someone is.\n~Napoleon\n####He died in 1885.}",
      ),
    ).toEqual({
      kind: "choice",
      prompt: "Who's buried in Grant's tomb?",
      choices: [
        { text: "Grant", right: true, note: "Right." },
        { text: "no one", right: false, note: "Someone is." },
        { text: "Napoleon", right: false, note: "" },
      ],
      solution: "He died in 1885.",
    });
  });

  it("reads several right answers, and a missing word", () => {
    expect(one("Which are prime? {~%50%2 ~%50%3 ~%-100%4}")).toMatchObject({
      choices: [{ right: true }, { right: true }, { right: false }],
    });
    expect(one("Grant is {~buried =entombed ~living} in the tomb.")).toMatchObject({
      prompt: "Grant is _____ in the tomb.",
    });
  });

  it("reads true and false", () => {
    expect(one("The sun is a star.{T#It is.#Yes.}")).toEqual({
      kind: "choice",
      prompt: "The sun is a star.",
      choices: [
        { text: "True", right: true, note: "" },
        { text: "False", right: false, note: "It is." },
      ],
      solution: "Yes.",
    });
    expect(one("The moon is a star.{FALSE}")).toMatchObject({
      choices: [{ right: false }, { right: true }],
    });
  });

  it("reads short answers as gaps", () => {
    expect(one("Two plus two equals {=four =4}.")).toEqual({
      kind: "blanks",
      text: "Two plus two equals {{four|4}}.",
    });
    expect(one("What is 2 + 2?{=four =4}")).toEqual({
      kind: "blanks",
      prompt: "What is 2 + 2?",
      text: "{{four|4}}",
    });
    // A gap can't hold braces.
    expect(one("Write the empty set.{=\\{\\}}")).toEqual({
      kind: "short",
      prompt: "Write the empty set.",
      answer: "{}",
      points: [],
    });
  });

  it("reads numbers, ranges and pairs", () => {
    expect(one("What is pi?{#3.1415:0.0005}")).toMatchObject({
      kind: "number",
      value: 3.1415,
      tolerance: 0.0005,
    });
    expect(one("What is pi?{#3.1..3.2}")).toMatchObject({
      value: 3.15,
      tolerance: 0.05,
    });
    expect(one("Grant born?{#=1822:0 =%50%1822:2}")).toMatchObject({ value: 1822 });
    expect(one("Match.{=cat -> meow =dog -> woof = -> moo}")).toEqual({
      kind: "match",
      prompt: "Match.",
      pairs: [
        { left: "cat", right: "meow" },
        { left: "dog", right: "woof" },
      ],
    });
  });

  it("keeps escaped characters and math", () => {
    expect(
      one(
        "[html]<p>Solve \\\\(\\\\frac\\{1\\}\\{x\\} \\= 2, x \\\\neq 0\\\\)\\: go</p>{=0.5 ~2}",
      ),
    ).toMatchObject({ prompt: "Solve $\\frac{1}{x} = 2, x \\neq 0$: go" });
    expect(one("First\\nSecond{=a ~b}")).toMatchObject({ prompt: "First\nSecond" });
  });

  it("keeps the category, and says what stays behind", () => {
    const found = readGift(
      "$CATEGORY: $course$/top/Week 3//4/Regression\n\nWhy?{}\n\nJust a text.\n\nOdd {=a",
    );
    expect(found.questions[0]).toMatchObject({
      where: "Regression",
      note: expect.stringContaining("essay") as string,
      question: { kind: "short", prompt: "Why?", answer: "" },
    });
    expect(found.left).toEqual([
      { title: "Just a text.", why: "It's a text without a question." },
      { title: "Odd", why: "Its answers can't be read." },
    ]);
  });
});

const PNG = btoa("a picture");
const moodle = (...questions: string[]) =>
  `<?xml version="1.0" encoding="UTF-8"?>\n<quiz>${questions.join("\n")}</quiz>`;
const escaped = (html: string) =>
  html.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
// Moodle writes HTML as CDATA, which happy-dom doesn't read: escaped, it is the same text.
const question = (type: string, text: string, rest = "", files = "") =>
  `<question type="${type}"><name><text>Q</text></name><questiontext format="html"><text>${escaped(text)}</text>${files}</questiontext>${rest}</question>`;

describe("Moodle XML", () => {
  const one = (xml: string) => {
    const found = readImport(moodle(xml));
    expect(found.left).toEqual([]);
    return found.questions[0]!;
  };

  it("reads multiple choice with its hint, feedback and picture", () => {
    const found = one(
      question(
        "multichoice",
        '<p>What does it show?</p><img src="@@PLUGINFILE@@/my%20plot.png" alt="Residuals">',
        `<generalfeedback format="html"><text>&lt;p&gt;Fan-shaped.&lt;/p&gt;</text></generalfeedback>
         <single>true</single>
         <answer fraction="100" format="html"><text>&lt;p&gt;Unequal variance&lt;/p&gt;</text><feedback format="html"><text></text></feedback></answer>
         <answer fraction="50" format="html"><text>Not normal</text><feedback format="html"><text>Partly.</text></feedback></answer>
         <answer fraction="0" format="html"><text>p < 0.05</text></answer>
         <hint format="html"><text>Look at the spread.</text></hint>`.replace(
          "p < 0.05",
          "p &lt; 0.05",
        ),
        `<file name="my plot.png" path="/" encoding="base64">${PNG}</file>`,
      ),
    );
    expect(said(found)).toEqual({
      kind: "choice",
      prompt: "What does it show?",
      choices: [
        { text: "Unequal variance", right: true, note: "" },
        { text: "Not normal", right: false, note: "Partly." },
        { text: "p < 0.05", right: false, note: "" },
      ],
      hint: "Look at the spread.",
      solution: "Fan-shaped.",
    });
    expect(found.note).toBe(
      "Answers that were partly right don't count as right here.",
    );
    expect(found.picture?.alt).toBe("Residuals");
    expect(found.picture?.file.type).toBe("image/png");
    expect(found.picture?.file.size).toBe(9);
  });

  it("reads the other kinds", () => {
    const answer = (fraction: number, text: string, rest = "") =>
      `<answer fraction="${fraction}"><text>${text}</text>${rest}</answer>`;
    const found = readImport(
      moodle(
        `<question type="category"><category><text>$course$/top/Week 3</text></category></question>`,
        question("truefalse", "A star?", answer(0, "true") + answer(100, "false")),
        question("shortanswer", "Capital?", answer(100, "Paris*") + answer(0, "*")),
        question(
          "numerical",
          "How fast?",
          answer(100, "9.81", "<tolerance>0.01</tolerance>") +
            "<units><unit><multiplier>1</multiplier><unit_name>m/s²</unit_name></unit></units>",
        ),
        question(
          "matching",
          "Match.",
          `<subquestion format="html"><text>cat</text><answer><text>meow</text></answer></subquestion>
           <subquestion format="html"><text></text><answer><text>moo</text></answer></subquestion>
           <subquestion format="html"><text>dog</text><answer><text>woof</text></answer></subquestion>`,
        ),
        question("ordering", "Order.", answer(2, "second") + answer(1, "first")),
        question(
          "essay",
          "Why?",
          `<graderinfo format="html"><text>Because.</text></graderinfo>`,
        ),
        question(
          "gapselect",
          "The [[2]] sat.",
          `<selectoption><text>dog</text></selectoption><selectoption><text>cat</text></selectoption>`,
        ),
        question(
          "cloze",
          "Paris is in {1:MULTICHOICE:Spain~=France#Yes} with {2:NUMERICAL:=2.1:0.1} million, by the {1:SHORTANSWER:=Seine~%100%La Seine~%50%river}.",
        ),
      ),
    );
    expect(found.left).toEqual([]);
    expect(all(found)).toMatchObject([
      {
        choices: [
          { text: "True", right: false },
          { text: "False", right: true },
        ],
      },
      { kind: "blanks", prompt: "Capital?", text: "{{Paris}}" },
      { kind: "number", value: 9.81, tolerance: 0.01, unit: "m/s²" },
      { pairs: [{ left: "cat", right: "meow" }, { left: "dog" }] },
      { kind: "order", items: ["first", "second"] },
      { kind: "short", answer: "Because." },
      { kind: "blanks", text: "The {{cat}} sat." },
      {
        kind: "blanks",
        text: "Paris is in {{France}} with {{2.1}} million, by the {{Seine|La Seine}}.",
      },
    ]);
    expect(found.questions.every((one) => one.where === "Week 3")).toBe(true);
  });

  it("says what stays behind and why", () => {
    const found = readImport(
      moodle(
        question("description", "Read this first."),
        question("calculated", "What is {a} + {b}?"),
        question(
          "multichoice",
          "Too many",
          `<answer fraction="100"><text>x</text></answer>`.repeat(9),
        ),
        question("essay", ""),
      ),
    );
    expect(found.questions).toEqual([]);
    expect(found.left).toEqual([
      { title: "Read this first.", why: "It's a text without a question." },
      {
        title: "What is {a} + {b}?",
        why: "Moodle's “calculated” questions have no match in Primer.",
      },
      { title: "Too many", why: "It's too long, or has too many answers." },
      { title: "Q", why: "It has no text." },
    ]);
  });

  it("refuses other files", () => {
    expect(() => readImport("<html><body>Hi</body></html>")).toThrow("Moodle XML");
    expect(() => readImport("<quiz><question")).toThrow("Moodle XML");
    expect(() => readImport("PK\u0003\u0004\0\0")).toThrow("isn't text");
  });
});

describe("Cursive's blocks", () => {
  it("reads quizzes, blanks, orders and exercises, page by page", () => {
    const found = readCursive({
      "Lecture 10.md":
        "```exercise\nid: e1\nprompt: Prove **it**.\nhint: Start with $x$.\nanswer: Done.\n```\n",
      "Lecture 2.md": [
        "---\ntitle: Linear models\n---\n",
        "```quiz\nid: q1\nquestion: What is *R²*?\noptions:\n  - A share\n  - A slope\nanswer: [1]\nexplanation: Of the variance.\n```",
        "```blanks\nid: b1\ntext: A {{QQ|Q-Q}} plot\n```",
        "```order\nid: o1\nprompt: ''\nitems:\n  - Fit\n  - Plot\n```",
        "```quiz\nnot: [closed\n```",
      ].join("\n\n"),
    });
    expect(all(found)).toEqual([
      {
        kind: "choice",
        prompt: "What is R²?",
        choices: [
          { text: "A share", right: true, note: "" },
          { text: "A slope", right: false, note: "" },
        ],
        solution: "Of the variance.",
      },
      { kind: "blanks", text: "A {{QQ|Q-Q}} plot" },
      {
        kind: "order",
        prompt: "Put these in the right order.",
        items: ["Fit", "Plot"],
      },
      {
        kind: "short",
        prompt: "Prove it.",
        hint: "Start with $x$.",
        answer: "Done.",
        points: [],
      },
    ]);
    expect(found.questions.map((one) => one.where)).toEqual([
      "Linear models",
      "Linear models",
      "Linear models",
      "Lecture 10",
    ]);
    expect(found.left).toEqual([
      { title: "Linear models", why: "Its block can't be read." },
    ]);
  });
});

describe("the right answer in one line", () => {
  it("says it for every kind", () => {
    const base = { id: "a", prompt: "", picture: null, hint: "", solution: "" };
    const lines = (
      [
        { ...base, kind: "blanks", text: "{{a|b}} and {{c}}" },
        { ...base, kind: "number", value: 0.2, unit: "g", tolerance: 0.01 },
        { ...base, kind: "equation", latex: "x^2" },
        { ...base, kind: "short", answer: "", points: ["one", "two"] },
      ] satisfies TeacherQuestion[]
    ).map(rightAnswer);
    expect(lines).toEqual(["a / b; c", "0.2 ± 0.01 g", "$x^2$", "one; two"]);
  });
});
