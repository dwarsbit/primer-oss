import type {
  ClassStudent,
  ClassWorkResponse,
  QuizStudentsResponse,
} from "@scholarkit/contracts";
import {
  csvOf as rowsToCsv,
  csvSeparator,
  saveCsv as saveFile,
  type CsvCell,
} from "@scholarkit/account-menu/csv";
import { formatNumber, t } from "@scholarkit/i18n";

/** Results as a file a spreadsheet opens: a row a student. */

type Cell = CsvCell;

/** Rows as CSV, with the separator Excel expects in the reader's language. */
export const csvOf = (rows: Cell[][], separator = csvSeparator(formatNumber)) =>
  rowsToCsv(rows, separator);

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
      ...(classes ? [t("Course")] : []),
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

/** Saves rows as "<name>.csv". */
export const saveCsv = (name: string, rows: Cell[][]) =>
  saveFile(name.trim() || t("Results"), csvOf(rows));
