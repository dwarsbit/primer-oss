import { useCallback, useEffect, useState, type ReactNode } from "react";
import {
  Ellipsis,
  FileText,
  Link2,
  ListChecks,
  LoaderCircle,
  Plus,
  UsersRound,
} from "lucide-react";
import type {
  Assignment,
  AssignmentSummary,
  PrimerClass,
  PrimerClassResponse,
  TeacherQuiz,
  TeacherQuizSummary,
  WorkKind,
} from "@scholarkit/contracts";
import { coursePath, pageAddress } from "@scholarkit/account-menu/addresses";
import { ConfirmDialog } from "@scholarkit/editor/components/ConfirmDialog";
import {
  BUTTON,
  Dialog,
  PRIMARY_BUTTON,
  messageOf,
} from "@scholarkit/editor/components/Dialog";
import type { ServerProject } from "@scholarkit/editor/lib/account";
import { cn } from "@scholarkit/editor/lib/cn";
import { formatNumber, t, tn } from "@scholarkit/i18n";
import { Illustration } from "@scholarkit/illustrations";
import { openContextMenu, type MenuItem } from "@scholarkit/menu";
import { pointsText } from "@scholarkit/quiz";
import { assignmentWaiting } from "@/lib/assignment-edit";
import { weekLabel } from "@/lib/class-course";
import { useAllCourses } from "@/lib/degree";
import { quizWaiting } from "@/lib/quiz-edit";
import { server } from "@/lib/server";
import { shortDay } from "@/lib/sharing";
import { go } from "@/lib/views";
import { openTab } from "@/lib/use-open-source";
import { useWorkChecks } from "@/lib/work-checks";
import { FIELD } from "./CardDialog";
import { CourseBar, CourseDialog } from "./ClassCourse";
import { NewClassForm, ShareDialog } from "./ShareDialog";
import { ShareLink } from "./ShareLink";

type Work = PrimerClassResponse["work"][number];
type Open =
  | { kind: "link" }
  | { kind: "add" }
  | { kind: "rename" }
  | { kind: "delete" }
  | { kind: "course" }
  | { kind: "share"; of: "quiz"; work: TeacherQuiz }
  | { kind: "share"; of: "assignment"; work: Assignment };

/** Opens the page a quiz or an assignment is written on. */
const write = ({ kind, share }: Work) =>
  go(
    kind === "assignment"
      ? { kind, assignment: share.quiz, page: "write" }
      : { kind, quiz: share.quiz, page: "write" },
  );

/** Opens how it went: a quiz's results, or what was handed in. */
const results = ({ kind, share }: Work) =>
  go(
    kind === "assignment"
      ? { kind: "grading", share: share.id, student: null }
      : { kind, quiz: share.quiz, page: "results", share: share.id },
  );

/** A class: the work shared with it, how each went, and the page its students open. */
export function ClassPage({
  id,
  page,
  header,
  quizzes,
  assignments,
  studentAccounts,
  plans,
  onChanged,
}: {
  id: string;
  /** Its students, who are in Courses since. */
  page?: "students";
  header: (title: ReactNode, detail?: ReactNode, children?: ReactNode) => ReactNode;
  /** Null while they load. */
  quizzes: TeacherQuizSummary[] | null;
  assignments: AssignmentSummary[] | null;
  /** Whether this server has student accounts, and with them assignments. */
  studentAccounts: boolean;
  /** The teacher's study plans in Waypoint, for the course the class follows. */
  plans: ServerProject[];
  /** The class or its work isn't as the sidebar and the list have it any more. */
  onChanged: () => void;
}) {
  const [group, setGroup] = useState<PrimerClassResponse | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  // `?add` opens Add work, as Courses does.
  const [open, setOpen] = useState<Open | null>(() =>
    new URLSearchParams(window.location.search).has("add") ? { kind: "add" } : null,
  );
  useEffect(() => {
    const url = new URL(window.location.href);
    if (!url.searchParams.has("add")) return;
    url.searchParams.delete("add");
    window.history.replaceState(window.history.state, "", url);
  }, []);
  const checks = useWorkChecks(
    open?.kind === "share" && open.of === "quiz" ? open.work.content : null,
  );
  const load = useCallback(
    () =>
      server.classWork(id).then(
        (found) => {
          setGroup(found);
          setProblem(null);
        },
        (error: unknown) => setProblem(messageOf(error)),
      ),
    [id],
  );
  useEffect(() => void load(), [load]);
  useEffect(() => {
    if (page) window.location.replace(pageAddress(coursePath(id, page)));
  }, [id, page]);
  const { courses } = useAllCourses(group?.waypoint?.project ?? null);

  if (!group || page)
    return (
      <>
        {header(t("Course"))}
        <div className="grid flex-1 place-items-center p-6 text-[13px] text-muted-foreground">
          {problem ?? (
            <LoaderCircle className="size-5 animate-spin" aria-label={t("Loading")} />
          )}
        </div>
      </>
    );

  const changed = () => {
    void load();
    onChanged();
  };
  /** Opens Share for a quiz or an assignment, on this class. */
  const share = (kind: WorkKind, id: string) =>
    (kind === "assignment"
      ? server
          .assignment(id)
          .then((work) => setOpen({ kind: "share", of: "assignment", work }))
      : server
          .quizDraft(id)
          .then((work) => setOpen({ kind: "share", of: "quiz", work }))
    ).then(
      () => undefined,
      (error: unknown) => {
        setOpen(null);
        setProblem(messageOf(error));
      },
    );
  const menuOf = (work: Work): MenuItem[] => [
    {
      label: work.kind === "assignment" ? t("Grade") : t("Results"),
      onSelect: () => results(work),
    },
    { label: t("Edit"), onSelect: () => write(work) },
    { label: t("Share…"), onSelect: () => void share(work.kind, work.share.quiz) },
  ];
  const add = (
    <button
      type="button"
      className={cn(PRIMARY_BUTTON, "flex items-center gap-1.5")}
      onClick={() => setOpen({ kind: "add" })}
    >
      <Plus className="size-3.5" aria-hidden />
      {studentAccounts ? t("Add work…") : t("Add quiz…")}
    </button>
  );

  const followed = courses.find((one) => one.course.path === group.waypoint?.course);
  const canStudents = studentAccounts || group.students > 0;
  const showsCourse = group.waypoint !== null || plans.length > 0;

  return (
    <>
      {header(
        group.name,
        group.work.length && !canStudents
          ? tn(group.work.length, "One quiz", "{count} quizzes")
          : undefined,
        <>
          <button
            type="button"
            className="quiz-icon"
            aria-label={t("More for {name}", { name: group.name })}
            aria-haspopup="menu"
            onClick={(event) =>
              openContextMenu(event, [
                {
                  label: t("Open in Courses"),
                  onSelect: () => openTab(coursePath(group.id)),
                },
                "separator",
                { label: t("Rename…"), onSelect: () => setOpen({ kind: "rename" }) },
                ...(showsCourse
                  ? [
                      {
                        label: t("Course in Waypoint…"),
                        onSelect: () => setOpen({ kind: "course" }),
                      },
                    ]
                  : []),
                "separator",
                {
                  label: t("Delete…"),
                  destructive: true,
                  onSelect: () => setOpen({ kind: "delete" }),
                },
              ])
            }
          >
            <Ellipsis className="size-4" aria-hidden />
          </button>
          {canStudents && (
            <button
              type="button"
              className={cn(BUTTON, "flex items-center gap-1.5 max-sm:hidden")}
              title={t("Opens in Courses")}
              onClick={() => openTab(coursePath(group.id, "students"))}
            >
              <UsersRound className="size-3.5" aria-hidden />
              {group.students
                ? tn(group.students, "{count} student", "{count} students")
                : t("Students")}
            </button>
          )}
          <button
            type="button"
            className={cn(BUTTON, "flex items-center gap-1.5")}
            onClick={() => setOpen({ kind: "link" })}
          >
            <Link2 className="size-3.5" aria-hidden />
            {t("Course link")}
          </button>
          {group.work.length > 0 && <span className="max-sm:hidden">{add}</span>}
        </>,
      )}
      <div className="page-body">
        {problem && <p className="px-5 pt-3 text-[13px] text-destructive">{problem}</p>}
        {group.work.length === 0 ? (
          <div className="is-empty px-5">
            <div className="page-empty">
              <Illustration name="easel" width={160} className="mb-3" />
              <h2 className="text-[15px] font-semibold">
                {studentAccounts
                  ? t("Give this course a quiz or an assignment")
                  : t("Give this course a quiz")}
              </h2>
              <p className="mt-1 mb-4 text-[13px] text-muted-foreground">
                {t(
                  "Share the course link once. Everything you add shows up on its page, and you see how your students did on each.",
                )}
              </p>
              {add}
            </div>
          </div>
        ) : (
          <div className="px-5 pt-3 pb-10">
            {showsCourse && (
              <CourseBar group={group} onPick={() => setOpen({ kind: "course" })} />
            )}
            <table
              className="cards-table class-table w-full text-[13px]"
              data-weeks={followed && ""}
            >
              <thead>
                <tr>
                  {followed && <th className="w-28 max-md:hidden">{t("Week")}</th>}
                  <th>{canStudents ? t("Work") : t("Quiz")}</th>
                  {canStudents && (
                    <th className="w-40 max-lg:hidden">{t("Who answers")}</th>
                  )}
                  <th className="w-28 max-sm:hidden">{t("Due")}</th>
                  <th className="w-28 max-md:hidden">
                    {canStudents ? t("Done") : t("Answered")}
                  </th>
                  <th className="w-28">{canStudents ? t("Result") : t("Right")}</th>
                  <th className="w-12">
                    <span className="sr-only">{t("More")}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {group.work.map((work) => (
                  <tr
                    key={work.share.id}
                    tabIndex={0}
                    onClick={() => results(work)}
                    onContextMenu={(event) => openContextMenu(event, menuOf(work))}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" && event.target === event.currentTarget)
                        results(work);
                    }}
                  >
                    {followed && (
                      <td className="text-muted-foreground max-md:hidden">
                        {weekLabel(work.share, followed) || "–"}
                      </td>
                    )}
                    <td className="max-w-0">
                      <div className="flex items-center gap-2 max-sm:flex-wrap max-sm:gap-y-0.5">
                        <span className="max-sm:hidden">
                          <WorkIcon kind={work.kind} />
                        </span>
                        <span className="min-w-0 truncate font-medium">
                          {work.title}
                        </span>
                        <State work={work} />
                      </div>
                      <div className="truncate text-xs text-muted-foreground sm:pl-6">
                        {[
                          work.kind === "assignment"
                            ? `${t("Assignment")} · ${pointsText(work.points)}`
                            : tn(work.questions, "One question", "{count} questions"),
                          followed && work.share.topic?.title,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </div>
                    </td>
                    {canStudents && (
                      <td className="max-lg:hidden">
                        {work.share.who === "students" ? (
                          <span className="state-pill" data-on>
                            {t("Student account")}
                          </span>
                        ) : (
                          <span className="state-pill">{t("Anonymous")}</span>
                        )}
                      </td>
                    )}
                    <td className="text-muted-foreground max-sm:hidden">
                      {work.share.due ? shortDay(work.share.due) : "–"}
                    </td>
                    <td className="text-muted-foreground max-md:hidden">
                      {work.share.who === "students" &&
                      group.students >= work.share.answered
                        ? t("{done} of {count}", {
                            done: formatNumber(work.share.answered),
                            count: formatNumber(group.students),
                          })
                        : formatNumber(work.share.answered)}
                    </td>
                    <Outcome work={work} />
                    <td>
                      <button
                        type="button"
                        className="quiz-icon"
                        aria-label={t("More for {name}", { name: work.title })}
                        aria-haspopup="menu"
                        onClick={(event) => {
                          openContextMenu(event, menuOf(work));
                        }}
                      >
                        <Ellipsis className="size-4" aria-hidden />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="pt-3 sm:hidden">{add}</div>
          </div>
        )}
      </div>

      {open?.kind === "link" && (
        <Dialog
          title={t("Link for {name}", { name: group.name })}
          className="share-dialog"
          onClose={() => setOpen(null)}
        >
          <div className="mt-3">
            <ShareLink
              url={group.url}
              note={t(
                "Put it on a slide or in your university's learning platform. Students find everything that is open to them there.",
              )}
            />
          </div>
        </Dialog>
      )}
      {open?.kind === "add" && quizzes && (assignments || !studentAccounts) && (
        <AddWork
          quizzes={quizzes.filter(
            ({ id: quiz }) => !group.work.some((work) => work.share.quiz === quiz),
          )}
          assignments={(assignments ?? []).filter(
            ({ id: one }) => !group.work.some((work) => work.share.quiz === one),
          )}
          both={studentAccounts}
          name={group.name}
          onPick={(kind, picked) => void share(kind, picked)}
          onClose={() => setOpen(null)}
        />
      )}
      {open?.kind === "share" && (
        <ShareDialog
          quiz={open.work}
          kind={open.of}
          waiting={
            open.of === "assignment"
              ? assignmentWaiting(open.work.content)
              : quizWaiting(open.work.content, checks)
          }
          first={group.id}
          revision={() => Promise.resolve(open.work.revision)}
          onChanged={changed}
          onClose={() => setOpen(null)}
        />
      )}
      {open?.kind === "course" && (
        <CourseDialog
          group={group}
          plans={plans}
          onClose={() => setOpen(null)}
          onSaved={() => {
            setOpen(null);
            changed();
          }}
        />
      )}
      {open?.kind === "rename" && (
        <Rename
          group={group}
          onClose={() => setOpen(null)}
          onRenamed={() => {
            setOpen(null);
            changed();
          }}
        />
      )}
      {open?.kind === "delete" && (
        <ConfirmDialog
          title={t("Delete {name}?", { name: group.name })}
          body={t(
            "Its page and list of students go, with what they answered and handed in. Your quizzes and assignments stay. This can't be undone.",
          )}
          confirmLabel={t("Delete course")}
          onCancel={() => setOpen(null)}
          onConfirm={() => {
            setOpen(null);
            server.removeClass(group.id).then(
              () => {
                onChanged();
                go({ kind: "quizzes" });
              },
              (error: unknown) => setProblem(messageOf(error)),
            );
          }}
        />
      )}
    </>
  );
}

/** What a student can't do with it now: not open yet, or stopped. */
function State({ work: { share } }: { work: Work }) {
  // As it was when the page was made: a day more or less open is seen on the next visit.
  const [now] = useState(() => Date.now());
  const text = !share.open
    ? t("Not shared")
    : share.opens && Date.parse(share.opens) > now
      ? t("Opens {day}", { day: shortDay(share.opens) })
      : null;
  return text ? <span className="state-pill">{text}</span> : null;
}

function WorkIcon({ kind }: { kind: WorkKind }) {
  const Icon = kind === "assignment" ? FileText : ListChecks;
  return <Icon className="size-4 flex-none text-muted-foreground" aria-hidden />;
}

/** How it went: what part of a quiz was right, or how much waits for a grade. */
function Outcome({ work }: { work: Work }) {
  if (work.kind === "assignment" && work.toGrade > 0)
    return (
      <td className="font-semibold tabular-nums">
        {t("{count} to grade", { count: formatNumber(work.toGrade) })}
      </td>
    );
  return (
    <td className="text-muted-foreground tabular-nums">
      {work.kind === "assignment"
        ? work.share.answered
          ? t("Graded")
          : "–"
        : work.right === null
          ? "–"
          : formatNumber(work.right / 100, { style: "percent" })}
    </td>
  );
}

/** Picks a quiz or an assignment for the class; a new one starts on its own page. */
function AddWork({
  quizzes,
  assignments,
  both,
  name,
  onPick,
  onClose,
}: {
  quizzes: TeacherQuizSummary[];
  assignments: AssignmentSummary[];
  /** Whether there are assignments to add at all. */
  both: boolean;
  name: string;
  onPick: (kind: WorkKind, id: string) => void;
  onClose: () => void;
}) {
  const all = [
    ...assignments.map(({ id, title, points }) => ({
      kind: "assignment" as const,
      id,
      title,
      detail: pointsText(points),
    })),
    ...quizzes.map(({ id, title, questions }) => ({
      kind: "quiz" as const,
      id,
      title,
      detail:
        questions === 0
          ? t("No questions yet")
          : tn(questions, "One question", "{count} questions"),
    })),
  ];
  return (
    <Dialog
      title={
        both ? t("Add work to {name}", { name }) : t("Add a quiz to {name}", { name })
      }
      onClose={onClose}
    >
      {all.length ? (
        <ul className="-mx-2 mt-2 max-h-80 overflow-y-auto">
          {all.map(({ kind, id, title, detail }) => (
            <li key={id}>
              <button
                type="button"
                className="flex min-h-9 w-full items-center gap-2.5 rounded-md px-2 py-1 text-left text-[13px] hover:bg-accent"
                onClick={() => onPick(kind, id)}
              >
                <WorkIcon kind={kind} />
                <span className="min-w-0 flex-1 truncate">{title}</span>
                <span className="flex-none text-xs text-muted-foreground">
                  {detail}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <>
          <p className="mt-1.5 text-[13px] text-muted-foreground">
            {both
              ? t(
                  "Everything you wrote is in this course. Write more under Quizzes or Assignments.",
                )
              : t(
                  "Every quiz you wrote is in this course. Write another under Quizzes.",
                )}
          </p>
          <div className="mt-4 flex justify-end gap-2">
            {both && (
              <button
                type="button"
                className={BUTTON}
                onClick={() => go({ kind: "assignments" })}
              >
                {t("Open Assignments")}
              </button>
            )}
            <button
              type="button"
              className={PRIMARY_BUTTON}
              onClick={() => go({ kind: "quizzes" })}
            >
              {t("Open Quizzes")}
            </button>
          </div>
        </>
      )}
    </Dialog>
  );
}

function Rename({
  group,
  onRenamed,
  onClose,
}: {
  group: PrimerClassResponse;
  onRenamed: () => void;
  onClose: () => void;
}) {
  const [name, setName] = useState(group.name);
  const [problem, setProblem] = useState<string | null>(null);
  return (
    <Dialog title={t("Rename course")} onClose={onClose}>
      <form
        className="mt-3 grid gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (!name.trim()) return;
          server
            .changeClass(group.id, { name: name.trim() })
            .then(onRenamed, (error: unknown) => setProblem(messageOf(error)));
        }}
      >
        <input
          autoFocus
          className={FIELD}
          aria-label={t("Name of the course")}
          maxLength={120}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <p className="text-xs text-muted-foreground">
          {t("Its link stays the same, so what you handed out keeps working.")}
        </p>
        {problem && <p className="text-xs text-destructive">{problem}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className={BUTTON} onClick={onClose}>
            {t("Cancel")}
          </button>
          <button type="submit" className={PRIMARY_BUTTON} disabled={!name.trim()}>
            {t("Rename")}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

/** Making a class from the sidebar; it opens once it is there. */
export function NewClassDialog({
  earlier,
  onMade,
  onClose,
}: {
  /** The classes there are, to start from. */
  earlier: PrimerClass[];
  onMade: () => void;
  onClose: () => void;
}) {
  return (
    <Dialog title={t("New course")} onClose={onClose}>
      <div className="mt-3">
        <NewClassForm
          earlier={earlier}
          onMade={(made) => {
            onMade();
            onClose();
            go({ kind: "class", class: made.id });
          }}
        />
      </div>
    </Dialog>
  );
}
