import type { ClassStudent, QuizShare, StudentDid } from "@scholarkit/contracts";
import { describe, expect, it } from "vitest";
import { classCsv, csvOf, pointsCsv, quizCsv } from "./csv";

const student: ClassStudent = {
  id: "a",
  name: "Sofia Romano",
  email: "sofia@example.edu",
  number: "0117",
  confirmed: true,
  listed: false,
};
const did: StudentDid = {
  tries: 2,
  going: false,
  best: { right: 8, of: 9 },
  last: "2027-03-12T12:00:00.000Z",
};

describe("results as CSV", () => {
  it("quotes what needs it, and never holds a formula", () => {
    expect(
      csvOf(
        [
          ["a,b", 'say "hi"', null, 3],
          ['=HYPERLINK("x")', "-1", "+1", "@a"],
        ],
        ",",
      ),
    ).toBe('"a,b","say ""hi""",,3\r\n"\'=HYPERLINK(""x"")",\'-1,\'+1,\'@a\r\n');
    expect(csvOf([["a", "b"]], ";")).toBe("a;b\r\n");
  });

  it("has a row a student, and a column a question", () => {
    const rows = quizCsv(
      {
        questions: ["q1", "q2"],
        students: [{ student, share: "s", did, marks: { q2: "partly" } }],
      },
      new Map([
        ["q1", "1"],
        ["q2", "2a"],
      ]),
      null,
    );
    expect(rows[0]!.slice(-2)).toEqual(["Question 1", "Question 2a"]);
    expect(rows[1]).toEqual([
      "Sofia Romano",
      "0117",
      "sofia@example.edu",
      "Yes",
      8,
      9,
      89,
      2,
      "2027-03-12",
      null,
      "Partly right",
    ]);
  });

  it("has a column a quiz and an assignment for a class", () => {
    expect(
      classCsv({
        most: null,
        work: [
          { share: "s", kind: "quiz", quiz: "q", title: "ANOVA" },
          { share: "t", kind: "quiz", quiz: "r", title: "Means" },
          { share: "u", kind: "assignment", quiz: "a", title: "Report" },
          { share: "v", kind: "assignment", quiz: "b", title: "Plan" },
        ],
        students: [
          {
            student,
            since: "",
            did: { s: did },
            handedIn: {
              u: { at: "", late: false, graded: { score: 9, of: 10 } },
              v: { at: "", late: true, graded: null },
            },
          },
        ],
      }).map((row) => row.slice(4)),
    ).toEqual([
      ["ANOVA (%)", "Means (%)", "Report (%)", "Plan (%)"],
      [89, null, 90, null],
    ]);
  });

  it("has the points of an assignment, and who handed in nothing", () => {
    const share: QuizShare = {
      id: "s",
      quiz: "q",
      class: { id: "c", name: "Group 2" },
      url: "",
      open: true,
      who: "students",
      askNumber: false,
      emailDomains: [],
      reveal: "end",
      opens: null,
      due: null,
      topic: null,
      answered: 1,
      sharedAt: "",
    };
    const at = "2027-03-12T12:00:00.000Z";
    const rows = pointsCsv({
      share,
      title: "Report",
      criteria: [
        { id: "a", text: "Assumptions", points: 3 },
        { id: "b", text: "ANOVA", points: 4 },
      ],
      students: [
        {
          student,
          work: {
            at,
            late: true,
            score: 2,
            of: 7,
            givenBack: null,
            points: { a: 2 },
            feedback: "So far",
          },
        },
        { student, work: null },
        {
          student,
          work: {
            at,
            late: false,
            score: 0,
            of: 7,
            givenBack: null,
            points: {},
            feedback: "",
          },
        },
      ],
    }).map((row) => row.slice(4));
    expect(rows).toEqual([
      [
        "Handed in",
        "Late",
        "Assumptions (3)",
        "ANOVA (4)",
        "Points",
        "Out of",
        "Given back",
        "Feedback",
      ],
      ["2027-03-12", "Yes", 2, null, 2, 7, null, "So far"],
      [],
      ["2027-03-12", "No", null, null, null, 7, null, ""],
    ]);
  });
});
