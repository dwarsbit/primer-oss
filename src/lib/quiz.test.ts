import { describe, expect, it } from "vitest";
import { ServerError } from "@scholarkit/editor/lib/account";
import {
  newCourse,
  type Check,
  type Topic,
  type TrackerItem,
} from "@scholarkit/degree/year";
import {
  quizCandidates,
  quizCheck,
  quizNeedsPlan,
  quizProblem,
  quizTopic,
  shuffled,
  sourceLine,
} from "./quiz";

const check = (on: string, result: string, source = "Problem set"): Check => {
  const [done, total] = result.split(" of ").map(Number);
  return result.includes(" of ")
    ? { on, source, score: { done, total }, rating: null, note: "" }
    : { on, source: "Self", score: null, rating: result as Check["rating"], note: "" };
};

const topic = (title: string, more: Partial<Topic> = {}): Topic => ({
  id: title,
  title,
  lecture: "",
  for: "",
  covers: "",
  notes: "",
  checks: [],
  otherLines: [],
  otherCheckLines: [],
  ...more,
});

const item = (
  title: string,
  on: string,
  more: Partial<TrackerItem> = {},
): TrackerItem => ({
  id: title,
  title,
  kind: "reading",
  on,
  time: null,
  progress: null,
  takes: null,
  where: "",
  recording: "",
  for: "",
  done: null,
  notes: "",
  otherLines: [],
  ...more,
});

// Tuesday 16 March 2027.
const TODAY = "2027-03-16";
describe("the quick check", () => {
  const course = {
    ...newCourse("Y/Stats.md", "Statistics", "blue"),
    notes: "notes-project",
    items: [
      item("Lecture 6: Linear models", "2027-03-09", {
        kind: "lecture",
        page: { id: "p6", path: "Lecture 6.md" },
      }),
      item("Field, chapter 8", "2027-03-10", {
        binder: { binder: "b1", item: "field", path: "field.pdf" },
      }),
      item("Gelman, chapter 3", "2027-03-01", {
        binder: { binder: "b1", item: "gelman", path: "gelman.pdf" },
      }),
      item("Slides", "2027-03-11"),
    ],
    topics: [],
  };
  const regression = topic("Regression assumptions", {
    lecture: "Lecture 6",
    covers: "Linearity, equal variance",
    checks: [
      check("2027-03-01", "2 of 5"),
      { ...check("2027-03-02", "3 of 5"), note: "Mixed up equal variance" },
    ],
  });

  it("offers the lecture's notes and the readings in Binder, those of its week ticked", () => {
    const found = quizCandidates(course, regression);
    expect(found.map((one) => [one.key, one.picked])).toEqual([
      ["notes:p6", true],
      ["reading:b1/field", true],
      ["reading:b1/gelman", false],
    ]);
    expect(found[0].source).toEqual({
      kind: "notes",
      project: "notes-project",
      page: "p6",
      path: "Lecture 6.md",
    });
    // Without notes in Cursive, a topic with no lecture has only readings, none ticked.
    expect(
      quizCandidates({ ...course, notes: null }, topic("Other")).map((one) => [
        one.key,
        one.picked,
      ]),
    ).toEqual([
      ["reading:b1/field", false],
      ["reading:b1/gelman", false],
    ]);
  });

  it("sends the topic with where it went wrong before", () => {
    expect(quizTopic(course, regression)).toEqual({
      course: "Statistics",
      title: "Regression assumptions",
      lecture: "Lecture 6",
      covers: "Linearity, equal variance",
      notes: "",
      missed: ["Problem set: Mixed up equal variance"],
    });
  });

  it("says what a quiz would read of each source", () => {
    const [notes, field] = quizCandidates(course, regression);
    expect(
      sourceLine(
        notes,
        {
          state: "ready",
          title: "Lecture 6",
          words: 410,
          part: "section",
          passages: 0,
          pages: null,
        },
        regression,
      ),
    ).toBe("Cursive · the part under “Regression assumptions” · 410 words");
    expect(
      sourceLine(
        field,
        {
          state: "ready",
          title: "Field",
          words: 2000,
          part: "passages",
          passages: 8,
          pages: { first: 309, last: 318 },
        },
        regression,
      ),
    ).toBe("Binder · 8 passages on this topic, pages 309 to 318");
    expect(
      sourceLine(
        field,
        { state: "no_text", title: "Field", reason: "no text" },
        regression,
      ),
    ).toBe("Binder · no text yet: run Recognize the text in Binder");
    expect(
      sourceLine(
        field,
        { state: "no_text", title: "Field", reason: "no file" },
        regression,
      ),
    ).toBe("Binder · no PDF or notes to read: add them in Binder");
  });

  it("says why the server wrote no quiz", () => {
    expect(quizProblem(new ServerError(403, "plus_needed", "x"))).toBe(
      "Practice comes with Plus and Pro.",
    );
    expect(quizProblem(new ServerError(401, "unauthorized", "x"))).toBe(
      "Sign in to your Scholarkit account to practice.",
    );
    expect(quizProblem(new Error("boom"))).toBe("The assistant stopped. Try again.");
    // Free gets the plans instead of Try again.
    expect(quizNeedsPlan(new ServerError(403, "plus_needed", "x"))).toBe(true);
    expect(quizNeedsPlan(new ServerError(429, "rate_limited", "x"))).toBe(false);
  });

  it("keeps the right answer when it shuffles the choices", () => {
    const question = {
      question: "Q",
      choices: ["a", "b", "c", "d"],
      answer: 1,
      point: "",
      why: "",
    };
    const mixed = shuffled(question, () => 0);
    expect(mixed.choices[mixed.answer]).toBe("b");
    expect([...mixed.choices].sort()).toEqual(["a", "b", "c", "d"]);
  });

  it("scores a quiz and notes what was missed", () => {
    const question = (point: string) => ({
      question: point,
      choices: ["a", "b"],
      answer: 0,
      point,
      why: "",
    });
    expect(
      quizCheck(
        [question("One"), question("Two"), question("Three")],
        [0, 1, 1],
        TODAY,
      ),
    ).toEqual({
      on: TODAY,
      source: "Primer",
      score: { done: 1, total: 3 },
      rating: null,
      note: "Missed: Two, Three",
    });
  });
});
