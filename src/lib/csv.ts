import type {
  ClassStudent,
  ClassStudentsResponse,
  ClassWorkResponse,
  QuizStudentsResponse,
} from "@scholarkit/contracts";
import { formatNumber, t } from "@scholarkit/i18n";

/** Results as a file a spreadsheet opens: a row a student. */

type Cell = string | number | null;

/**
 * Rows as CSV. Where a decimal is a comma, Excel splits columns at semicolons. Text a spreadsheet
 * would run as a formula starts with an apostrophe: students type their own names.
 */
export function csvOf(rows: Cell[][], separator = separatorHere()): string {
  const cell = (value: Cell) => {
    if (value === null) return "";
    if (typeof value === "number") return String(value);
    const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
    return /["\n\r,;\t]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
  };
  return rows.map((row) => row.map(cell).join(separator)).join("\r\n") + "\r\n";
}

const separatorHere = () => (formatNumber(1.5).includes(",") ? ";" : ",");

const whoColumns = () => [
  t("Name"),
  t("Student number"),
  t("Email"),
  t("Email confirmed"),
];
const who = (student: ClassStudent): Cell[] => [
  student.name,
  student.number,
  student.email,
  student.confirmed ? t("Yes") : t("No"),
];
const day = (moment: string | null) =>
  moment ? new Date(moment).toLocaleDateString("sv-SE") : null;
const percent = (best: { right: number; of: number } | null) =>
  best && best.of ? Math.round((best.right / best.of) * 100) : null;

/** A quiz's results: how each student did, with how their best try went on each question. */
export function quizCsv(
  { questions, students }: QuizStudentsResponse,
  /** "1", "2a": the questions' numbers. */
  numbers: Map<string, string>,
  /** The class of a share, for a quiz more than one class has. */
  classes: Map<string, string> | null,
): Cell[][] {
  const marks = { right: t("Right"), partly: t("Partly right"), wrong: t("Wrong") };
  return [
    [
      ...whoColumns(),
      ...(classes ? [t("Class")] : []),
      t("Right"),
      t("Questions"),
      t("Percent"),
      t("Tries"),
      t("Last answered"),
      ...questions.map((id) =>
        t("Question {number}", { number: numbers.get(id) ?? "" }),
      ),
    ],
    ...students.map(({ student, share, did, marks: marked }) => [
      ...who(student),
      ...(classes ? [classes.get(share) ?? ""] : []),
      did.best?.right ?? null,
      did.best?.of ?? null,
      percent(did.best),
      did.tries,
      day(did.last),
      ...questions.map((id) => {
        const mark = marked[id];
        return mark ? marks[mark] : null;
      }),
    ]),
  ];
}

/** A class's results, in percent: each student's best on every quiz, and their points. */
export const classCsv = ({ work, students }: ClassStudentsResponse): Cell[][] => [
  [...whoColumns(), ...work.map(({ title }) => `${title} (%)`)],
  ...students.map(({ student, did, handedIn }) => [
    ...who(student),
    ...work.map(({ share, kind }) => {
      if (kind === "quiz") return percent(did[share]?.best ?? null);
      const graded = handedIn[share]?.graded;
      return percent(graded ? { right: graded.score, of: graded.of } : null);
    }),
  ]),
];

/**
 * An assignment's points: every student of the class, with the points of each criterion. Work
 * graded on earlier criteria has only the ones that are still there; its total is what it got.
 */
export const pointsCsv = ({ criteria, students }: ClassWorkResponse): Cell[][] => [
  [
    ...whoColumns(),
    t("Handed in"),
    t("Late"),
    ...criteria.map(({ text, points }) => `${text} (${points})`),
    t("Points"),
    t("Out of"),
    t("Given back"),
    t("Feedback"),
  ],
  ...students.map(({ student, work }) => {
    if (!work) return [...who(student)];
    const graded = work.givenBack !== null || Object.keys(work.points).length > 0;
    return [
      ...who(student),
      day(work.at),
      work.late ? t("Yes") : t("No"),
      ...criteria.map(({ id }) => work.points[id] ?? null),
      graded ? work.score : null,
      work.of,
      day(work.givenBack),
      work.feedback,
    ];
  }),
];

/** Saves rows as "<name>.csv". The mark at its start tells Excel that it is UTF-8. */
export function saveCsv(name: string, rows: Cell[][]) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(
    new Blob(["\ufeff", csvOf(rows)], { type: "text/csv;charset=utf-8" }),
  );
  link.download = `${name.replace(/[\\/:*?"<>|]+/g, " ").trim() || t("Results")}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1_000);
}
