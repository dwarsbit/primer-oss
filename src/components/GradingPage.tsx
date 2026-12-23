import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { Download, LoaderCircle } from "lucide-react";
import {
  assignmentFilePath,
  pointsOf,
  type AssignmentCriterion,
  type ClassWorkResponse,
  type GradingWork,
} from "@scholarkit/contracts";
import {
  BUTTON,
  PRIMARY_BUTTON,
  messageOf,
} from "@scholarkit/editor/components/Dialog";
import { Select } from "@scholarkit/editor/components/Select";
import { cn } from "@scholarkit/editor/lib/cn";
import { dayOf } from "@scholarkit/degree/year";
import { formatDate, formatNumber, t } from "@scholarkit/i18n";
import { Illustration } from "@scholarkit/illustrations";
import { FileChip, TypedText } from "@scholarkit/quiz";
import { readPoints } from "@/lib/assignment-edit";
import { pointsCsv, saveCsv } from "@/lib/csv";
import { GradeSaver } from "@/lib/grade-saver";
import { ago } from "@/lib/labels";
import type { SaveState } from "@/lib/quiz-saver";
import { server } from "@/lib/server";
import { shortDay } from "@/lib/sharing";
import { go, pathOf, replaceView, type View } from "@/lib/views";
import { FIELD } from "./CardDialog";
import { Crumbs } from "./Crumbs";
import { Saved } from "./DraftParts";
import { Area } from "./QuestionFields";
import { StudentState } from "./StudentResults";

type Line = ClassWorkResponse["students"][number];
type HandedIn = Line & { work: NonNullable<Line["work"]> };

/** The most points that get a button each; more are typed. */
const MOST_BUTTONS = 10;

const scoreText = (score: number, of: number) =>
  t("{right} of {count}", { right: formatNumber(score), count: formatNumber(of) });

/** What a class handed in for an assignment: each student's work, its points and feedback. */
export function GradingPage({
  view,
  header,
  onChanged,
}: {
  view: Extract<View, { kind: "grading" }>;
  header: (title: ReactNode, detail?: ReactNode, children?: ReactNode) => ReactNode;
  /** Less waits for a grade than the sidebar has it. */
  onChanged: () => void;
}) {
  const { share } = view;
  const [found, setFound] = useState<ClassWorkResponse | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const load = useCallback(
    () =>
      server.handedIn(share).then(setFound, (error: unknown) => {
        setProblem(messageOf(error));
      }),
    [share],
  );
  useEffect(() => void load(), [load]);

  const groups = useMemo(() => groupsOf(found?.students ?? []), [found]);
  const all = [...groups.waiting, ...groups.back];
  const shown = all.find(({ student }) => student.id === view.student) ?? all[0];
  const open = (student: string) => {
    setNote(null);
    go({ kind: "grading", share, student });
  };
  /** The list as it is after a grade was kept. */
  const keep = useCallback(({ student, state, points, feedback }: GradingWork) => {
    setFound(
      (now) =>
        now && {
          ...now,
          students: now.students.map((one) =>
            one.student.id === student.id
              ? { ...one, work: { ...state, points, feedback } }
              : one,
          ),
        },
    );
  }, []);

  const crumbs = (
    <Crumbs to={{ kind: "to-grade" }} label={t("To grade")}>
      {found?.title ?? t("Assignment")}
    </Crumbs>
  );
  if (!found)
    return (
      <>
        {header(crumbs)}
        <div className="grid flex-1 place-items-center p-6 text-[13px] text-muted-foreground">
          {problem ?? (
            <LoaderCircle className="size-5 animate-spin" aria-label={t("Loading")} />
          )}
        </div>
      </>
    );

  return (
    <>
      {header(
        crumbs,
        [
          found.share.class?.name,
          all.length > 0 &&
            t("{done} of {count} graded", {
              done: formatNumber(groups.back.length),
              count: formatNumber(all.length),
            }),
        ]
          .filter(Boolean)
          .join(" · "),
        all.length > 0 && (
          <button
            type="button"
            className={cn(BUTTON, "flex items-center gap-1.5")}
            title={t("Points as a file for Excel and other spreadsheets")}
            onClick={() => saveCsv(found.title, pointsCsv(found))}
          >
            <Download className="size-3.5" aria-hidden />
            {t("Points (.csv)")}
          </button>
        ),
      )}
      {!shown ? (
        <div className="page-body">
          <div className="is-empty px-5">
            <div className="page-empty">
              <Illustration name="easel" width={160} className="mb-3" />
              <h2 className="text-[15px] font-semibold">
                {t("Nobody handed it in yet")}
              </h2>
              <p className="mt-1 text-[13px] text-muted-foreground">
                {found.share.due &&
                dayOf(new Date(found.share.due)) >= dayOf(new Date())
                  ? t("It is due {day}. What students hand in shows up here.", {
                      day: shortDay(found.share.due),
                    })
                  : t("What students hand in shows up here.")}
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div className="grading">
          <Students groups={groups} share={share} shown={shown} onOpen={open} />
          <Work
            key={`${shown.student.id} ${shown.work.at}`}
            share={share}
            student={shown.student.id}
            note={note}
            onSaved={keep}
            onReload={load}
            onGivenBack={(work) => {
              onChanged();
              const next = groups.waiting.find(
                ({ student }) => student.id !== work.student.id,
              );
              setNote(t("Given back to {name}.", { name: work.student.name }));
              replaceView({
                kind: "grading",
                share,
                student: (next ?? work).student.id,
              });
            }}
          />
        </div>
      )}
    </>
  );
}

type Groups = { waiting: HandedIn[]; back: HandedIn[]; nothing: Line[] };

/** What waits for a grade and what was given back, newest first, and who handed in nothing. */
function groupsOf(students: Line[]): Groups {
  const handedIn = students.filter((one): one is HandedIn => one.work !== null);
  handedIn.sort((a, b) => b.work.at.localeCompare(a.work.at));
  return {
    waiting: handedIn.filter(({ work }) => !work.givenBack),
    back: handedIn.filter(({ work }) => work.givenBack),
    nothing: students
      .filter(({ work }) => !work)
      .sort((a, b) => a.student.name.localeCompare(b.student.name)),
  };
}

/** Beside the work: every student of the class. On a narrow window, a menu over it. */
function Students({
  groups: { waiting, back, nothing },
  share,
  shown,
  onOpen,
}: {
  groups: Groups;
  share: string;
  shown: HandedIn;
  onOpen: (student: string) => void;
}) {
  const today = dayOf(new Date());
  const detailOf = ({ work }: HandedIn) =>
    work.givenBack
      ? scoreText(work.score, work.of)
      : ago(dayOf(new Date(work.at)), today);
  const list = (title: string, lines: HandedIn[]) =>
    lines.length > 0 && (
      <section>
        <h2>
          {title} {formatNumber(lines.length)}
        </h2>
        {lines.map((line) => {
          const { student, work } = line;
          const target: View = { kind: "grading", share, student: student.id };
          return (
            <a
              key={student.id}
              href={pathOf(target)}
              aria-current={student.id === shown.student.id ? "true" : undefined}
              onClick={(event) => {
                event.preventDefault();
                onOpen(student.id);
              }}
            >
              <span className="min-w-0 flex-1 truncate">{student.name}</span>
              {work.late && <span className="text-warning">{t("Late")}</span>}
              <span className="text-muted-foreground tabular-nums">
                {detailOf(line)}
              </span>
            </a>
          );
        })}
      </section>
    );
  return (
    <>
      <nav className="grading-students" aria-label={t("Students")}>
        {list(t("To grade"), waiting)}
        {list(t("Given back"), back)}
        {nothing.length > 0 && (
          <section>
            <h2>
              {t("Not handed in")} {formatNumber(nothing.length)}
            </h2>
            {nothing.map(({ student }) => (
              <p key={student.id} className="truncate">
                {student.name}
              </p>
            ))}
          </section>
        )}
      </nav>
      <div className="grading-pick">
        <Select
          className={FIELD}
          aria-label={t("Student")}
          value={shown.student.id}
          options={[...waiting, ...back].map((line) => ({
            value: line.student.id,
            label: line.student.name,
            note: line.work.givenBack ? detailOf(line) : t("To grade"),
          }))}
          onChange={onOpen}
        />
      </div>
    </>
  );
}

/** One student's work with its points and feedback. */
function Work(props: Omit<Parameters<typeof Grade>[0], "work"> & { student: string }) {
  const { share, student } = props;
  const [work, setWork] = useState<GradingWork | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    server.studentWork(share, student).then(
      (found) => live && setWork(found),
      (error: unknown) => live && setProblem(messageOf(error)),
    );
    return () => {
      live = false;
    };
  }, [share, student]);
  if (!work)
    return (
      <div className="grading-work grid place-items-center text-[13px] text-muted-foreground">
        {problem ?? (
          <LoaderCircle className="size-5 animate-spin" aria-label={t("Loading")} />
        )}
      </div>
    );
  return <Grade {...props} work={work} />;
}

function Grade({
  share,
  work: first,
  note,
  onSaved,
  onReload,
  onGivenBack,
}: {
  share: string;
  work: GradingWork;
  /** What was done just before. */
  note: string | null;
  /** Stays the same function for as long as this work is on the page. */
  onSaved: (work: GradingWork) => void;
  /** Loads the class again, for work that was handed in again. */
  onReload: () => void;
  onGivenBack: (work: GradingWork) => void;
}) {
  const { student, criteria, text, file } = first;
  const [work, setWork] = useState(first);
  const [points, setPoints] = useState(first.points);
  const [feedback, setFeedback] = useState(first.feedback);
  const [state, setState] = useState<SaveState>({ kind: "saved" });
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const id = useId();
  const [saver] = useState(
    () =>
      new GradeSaver(
        (grade) => server.gradeWork(share, student.id, grade),
        first.state.at,
        setState,
        (next) => {
          setWork(next);
          onSaved(next);
        },
      ),
  );
  useEffect(() => {
    const hide = () => {
      if (document.visibilityState === "hidden") void saver.flush();
    };
    document.addEventListener("visibilitychange", hide);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      void saver.flush();
    };
  }, [saver]);

  const { givenBack } = work.state;
  const outdated = state.kind === "outdated";
  /** Points so far are the teacher's own. The student sees given-back work: that waits for Save. */
  const change = (next: { points?: typeof points; feedback?: string }) => {
    const grade = { points, feedback, ...next };
    setPoints(grade.points);
    setFeedback(grade.feedback);
    setProblem(null);
    if (!givenBack) saver.change(grade);
  };
  const left = criteria.filter((one) => points[one.id] === undefined).length;
  const score = criteria.reduce((sum, one) => sum + (points[one.id] ?? 0), 0);
  const same =
    feedback.trim() === work.feedback &&
    criteria.every((one) => points[one.id] === work.points[one.id]);
  const giveBack = async () => {
    setBusy(true);
    setProblem(null);
    try {
      const next = await saver.giveBack({ points, feedback });
      if (!givenBack) onGivenBack(next);
    } catch (error) {
      setProblem(messageOf(error));
    } finally {
      setBusy(false);
    }
  };

  const handedIn = new Date(work.state.at);
  return (
    <>
      <article className="grading-work" aria-labelledby={`${id}-name`}>
        {note && (
          <p className="mb-3 text-[13px] text-muted-foreground" role="status">
            {note}
          </p>
        )}
        {outdated ? (
          <div className="grading-note" role="alert">
            <span>
              {t("{name} handed in a newer version. Read it before you grade.", {
                name: student.name,
              })}
            </span>
            <button type="button" className={BUTTON} onClick={onReload}>
              {t("Open it")}
            </button>
          </div>
        ) : (
          work.replaced && (
            <p className="grading-note">
              {t(
                "This was handed in again after you started grading. Check the points you gave.",
              )}
            </p>
          )
        )}
        <h2 id={`${id}-name`} className="text-base font-semibold">
          {student.name}
        </h2>
        <p className="mt-0.5 flex flex-wrap gap-x-1.5 text-[13px] text-muted-foreground">
          <span>
            {[
              student.number ?? student.email,
              t("handed in {when}", {
                when: formatDate(handedIn, {
                  day: "numeric",
                  month: "long",
                  hour: "numeric",
                  minute: "2-digit",
                }),
              }),
            ].join(" · ")}
          </span>
          {work.state.late && <span className="text-warning">{t("Late")}</span>}
          <StudentState student={student} />
        </p>
        {file && (
          <div className="mt-3">
            <FileChip
              name={file.name}
              size={file.size}
              href={assignmentFilePath(file.id)}
            />
          </div>
        )}
        {text ? (
          <div className="mt-4 text-[14px]">
            <TypedText text={text} />
          </div>
        ) : (
          <p className="mt-4 text-[13px] text-muted-foreground">
            {t("They handed in a file and wrote no text.")}
          </p>
        )}
      </article>
      <form
        className="grading-side"
        aria-label={t("Points and feedback")}
        onSubmit={(event) => {
          event.preventDefault();
          void giveBack();
        }}
      >
        {criteria.map((one) => (
          <Points
            key={one.id}
            criterion={one}
            value={points[one.id]}
            onChange={(value) => {
              const { [one.id]: _, ...others } = points;
              change({
                points: value === undefined ? others : { ...others, [one.id]: value },
              });
            }}
          />
        ))}
        <Area
          label={t("Feedback")}
          value={feedback}
          rows={5}
          maxLength={10_000}
          onChange={(next) => change({ feedback: next })}
        />
        <div className="flex items-center gap-3">
          <b className="flex-1 text-sm font-semibold tabular-nums">
            {scoreText(score, pointsOf(criteria))}
          </b>
          {!givenBack && (score > 0 || feedback || state.kind !== "saved") && (
            <Saved state={state} />
          )}
          <button
            type="submit"
            className={PRIMARY_BUTTON}
            disabled={busy || left > 0 || outdated || (givenBack !== null && same)}
          >
            {givenBack ? t("Save changes") : t("Give back")}
          </button>
        </div>
        {(problem ?? (state.kind === "refused" && state.message)) && (
          <p className="text-xs text-destructive" role="alert">
            {problem ?? (state.kind === "refused" && state.message)}
          </p>
        )}
        <p className="text-xs text-muted-foreground">
          {givenBack
            ? t("Given back {day}. {name} sees a change once you save it.", {
                day: shortDay(givenBack),
                name: student.name,
              })
            : left > 0
              ? t("Give points for every criterion, then give the work back.")
              : t("{name} sees the points and feedback after you give it back.", {
                  name: student.name,
                })}
        </p>
      </form>
    </>
  );
}

/** The points for one criterion: a button for each, or a field when there are many. */
function Points({
  criterion: { text, points },
  value,
  onChange,
}: {
  criterion: AssignmentCriterion;
  value: number | undefined;
  onChange: (value: number | undefined) => void;
}) {
  const id = useId();
  if (points > MOST_BUTTONS)
    return (
      <div className="points">
        <label htmlFor={id}>{text}</label>
        <div className="flex items-center gap-2">
          <input
            id={id}
            className="criterion-points"
            inputMode="numeric"
            value={value ?? ""}
            onChange={(event) =>
              onChange(
                event.target.value.trim()
                  ? Math.min(points, readPoints(event.target.value))
                  : undefined,
              )
            }
          />
          <span className="text-muted-foreground">
            {t("of {count}", { count: formatNumber(points) })}
          </span>
        </div>
      </div>
    );
  return (
    <fieldset className="points">
      <legend>{text}</legend>
      <div>
        {Array.from({ length: points + 1 }, (_, n) => (
          <label key={n}>
            <input
              type="radio"
              name={id}
              checked={value === n}
              onChange={() => onChange(n)}
            />
            {formatNumber(n)}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
