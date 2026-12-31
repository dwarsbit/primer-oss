import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Download, LoaderCircle } from "lucide-react";
import type {
  ClassStudent,
  QuizShare,
  QuizStudentsResponse,
  StudentAnswersResponse,
  StudentDid,
} from "@scholarkit/contracts";
import { BUTTON, messageOf } from "@scholarkit/editor/components/Dialog";
import { Select } from "@scholarkit/editor/components/Select";
import { cn } from "@scholarkit/editor/lib/cn";
import { dayOf } from "@scholarkit/degree/year";
import { formatNumber, t, tn } from "@scholarkit/i18n";
import { QuizAnswers } from "@scholarkit/quiz";
import { quizCsv, saveCsv } from "@/lib/csv";
import { ago } from "@/lib/labels";
import { server } from "@/lib/server";
import { shareName, shortDay } from "@/lib/sharing";
import { FIELD } from "./CardDialog";

type Line = QuizStudentsResponse["students"][number];

const when = (moment: string) => ago(dayOf(new Date(moment)), dayOf(new Date()));

/** "7 of 9", "Started" or "Not started". */
export const didText = (did: StudentDid | undefined) =>
  did?.best
    ? t("{right} of {count}", { right: did.best.right, count: did.best.of })
    : did?.going
      ? t("Started")
      : t("Not started");

/** What a teacher should know about who a student is. */
export function StudentState({ student }: { student: ClassStudent }) {
  if (student.listed)
    return <span className="text-muted-foreground">{t("Not joined yet")}</span>;
  return student.confirmed ? null : (
    <span
      className="text-warning"
      title={t(
        "They haven't entered the code from the email yet, so it can be someone else.",
      )}
    >
      {t("Email not confirmed")}
    </span>
  );
}

/** The best first, then who started, then who didn't; by name where they are equal. */
const inOrder = (a: Line, b: Line) => {
  const place = ({ did }: Line) =>
    did.best ? 1 + did.best.right / Math.max(1, did.best.of) : did.going ? 0.5 : 0;
  return place(b) - place(a) || a.student.name.localeCompare(b.student.name);
};

/** How each student did on a quiz: their best try. Only for student accounts. */
export function StudentResults({
  quiz,
  title,
  share,
  shares,
  numbers,
  controls,
  onOpen,
}: {
  quiz: string;
  title: string;
  /** Only this share; null for every one that asks for a student account. */
  share: string | null;
  shares: QuizShare[];
  /** The number of each question: "3", "4b". */
  numbers: Map<string, string>;
  controls: React.ReactNode;
  onOpen: (share: string, student: string) => void;
}) {
  const [found, setFound] = useState<{
    of: string | null;
    results: QuizStudentsResponse;
  } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    server.quizStudents(quiz, share).then(
      (results) => live && setFound({ of: share, results }),
      (error: unknown) => live && setProblem(messageOf(error)),
    );
    return () => {
      live = false;
    };
  }, [quiz, share]);
  const lines = useMemo(
    () => [...(found?.results.students ?? [])].sort(inOrder),
    [found],
  );
  const named = shares.filter((one) => one.who === "students");
  const classes =
    share === null && named.length > 1
      ? new Map(named.map((one) => [one.id, shareName(one)]))
      : null;

  if (!found || found.of !== share) return <Waiting problem={problem} />;
  const answered = lines.filter(({ did }) => did.best).length;
  return (
    <div className="results">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 basis-80">
          <h2 className="text-[15px] font-semibold">
            {lines.length === 0
              ? t("No students yet")
              : t("{answered} of {count} students finished", {
                  answered: formatNumber(answered),
                  count: formatNumber(lines.length),
                })}
          </h2>
          <p className="mt-0.5 text-[13px] text-muted-foreground">
            {lines.length === 0
              ? t(
                  "Students show here once they join the course with a student account.",
                )
              : t("Best result of each student. Open one to see their answers.")}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {controls}
          {lines.length > 0 && (
            <button
              type="button"
              className={cn(BUTTON, "flex items-center gap-1.5")}
              title={t("Results as a file for Excel and other spreadsheets")}
              onClick={() =>
                saveCsv(
                  title,
                  quizCsv({ ...found.results, students: lines }, numbers, classes),
                )
              }
            >
              <Download className="size-3.5" aria-hidden />
              {t("Results (.csv)")}
            </button>
          )}
        </div>
      </div>
      {lines.length > 0 && (
        <table className="results-table students-table">
          <thead>
            <tr>
              <th>{t("Student")}</th>
              <th>{classes ? t("Course") : t("Student number")}</th>
              <th>{t("Best result")}</th>
              <th>{t("Tries")}</th>
              <th>{t("Last answered")}</th>
              <th>
                <span className="sr-only">{t("Email")}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {lines.map(({ student, share: at, did }) => {
              const open = did.last ? () => onOpen(at, student.id) : undefined;
              return (
                <tr
                  key={`${at} ${student.id}`}
                  tabIndex={open && 0}
                  data-open={open && ""}
                  onClick={open}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && event.target === event.currentTarget)
                      open?.();
                  }}
                >
                  <td className="truncate font-medium" title={student.email}>
                    {student.name}
                  </td>
                  <td className="truncate text-muted-foreground">
                    {classes ? classes.get(at) : student.number}
                  </td>
                  <td className={cn(!did.best && "text-muted-foreground")}>
                    {didText(did)}
                  </td>
                  <td className="text-muted-foreground">
                    {did.tries ? formatNumber(did.tries) : null}
                  </td>
                  <td className="text-muted-foreground">
                    {did.last ? when(did.last) : null}
                  </td>
                  <td>{StudentState({ student })}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
}

/** One student's answers in a try, each as it was marked. */
export function StudentAnswers({
  share,
  student: id,
  onBack,
}: {
  share: string;
  student: string;
  onBack: () => void;
}) {
  const [picked, setPicked] = useState<number | null>(null);
  const [found, setFound] = useState<StudentAnswersResponse | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    server.studentAnswers(share, id, picked).then(
      (answers) => live && setFound(answers),
      (error: unknown) => live && setProblem(messageOf(error)),
    );
    return () => {
      live = false;
    };
  }, [share, id, picked]);

  const back = (
    <button
      type="button"
      className="flex items-center gap-1.5 justify-self-start text-[13px] text-muted-foreground hover:text-foreground"
      onClick={onBack}
    >
      <ArrowLeft className="size-3.5" aria-hidden />
      {t("All students")}
    </button>
  );
  if (problem || !found)
    return (
      <div className="results answers">
        {back}
        <Waiting problem={problem} />
      </div>
    );
  const { student, tries, shown, attempt } = found;
  const at = tries[shown]!;
  return (
    <div className="results answers">
      {back}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 basis-72">
          <h2 className="text-[15px] font-semibold">
            {student.name}
            {": "}
            {t("{right} of {count} right", { right: at.right, count: at.of })}
          </h2>
          <p className="mt-0.5 flex flex-wrap gap-x-1.5 text-[13px] text-muted-foreground">
            <span>
              {[
                student.number,
                student.email,
                at.finishedAt
                  ? t("Finished {day}", { day: shortDay(at.finishedAt) })
                  : t("Started {day}, not finished", { day: shortDay(at.startedAt) }),
              ]
                .filter(Boolean)
                .join(" · ")}
            </span>
            {!student.confirmed && (
              <>
                <span aria-hidden>·</span>
                <StudentState student={student} />
              </>
            )}
          </p>
        </div>
        {tries.length > 1 && (
          <div className="w-44">
            <Select
              className={FIELD}
              aria-label={t("Which try")}
              value={String(shown)}
              options={tries.map((one, n) => ({
                value: String(n),
                label: t("Try {number}", { number: n + 1 }),
                note: one.finishedAt
                  ? t("{right} of {count}", { right: one.right, count: one.of })
                  : t("Started"),
              }))}
              onChange={(value) => setPicked(Number(value))}
            />
          </div>
        )}
      </div>
      <QuizAnswers key={shown} items={attempt.items} answers={attempt.answers} />
      {tries.length === 1 && at.finishedAt === null && (
        <p className="text-[13px] text-muted-foreground">
          {tn(
            attempt.answers.length,
            "They answered one question so far.",
            "They answered {count} questions so far.",
          )}
        </p>
      )}
    </div>
  );
}

function Waiting({ problem }: { problem: string | null }) {
  return (
    <div className="grid h-40 place-items-center px-6 text-[13px] text-muted-foreground">
      {problem ?? (
        <LoaderCircle className="size-5 animate-spin" aria-label={t("Loading")} />
      )}
    </div>
  );
}
