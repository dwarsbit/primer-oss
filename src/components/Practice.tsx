import { useEffect, useMemo, useState } from "react";
import { BookOpen, FileText, LoaderCircle, Target, Timer, Zap } from "lucide-react";
import {
  isWorked,
  type WaypointQuizSourceState,
  type QuizKind,
} from "@scholarkit/contracts";
import { startTask } from "@scholarkit/account-menu";
import { BUTTON, PRIMARY_BUTTON } from "@scholarkit/editor/components/Dialog";
import { cn } from "@scholarkit/editor/lib/cn";
import { t, tn } from "@scholarkit/i18n";
import { KIND_ORDER, KINDS } from "@scholarkit/quiz";
import { confidenceOf, lectureOf } from "@scholarkit/degree/audit";
import { ratingLabel } from "@/lib/labels";
import {
  MOST_PICKED,
  QUIZ_LENGTH,
  quizCandidates,
  quizTopic,
  sourceLine,
  type QuizCandidate,
  type QuizServer,
} from "@/lib/quiz";
import {
  EXAM_MINUTES,
  PRACTICE_LENGTH,
  answerableKinds,
  examFor,
  examMaterial,
  examTopics,
  type QuizStyle,
} from "@/lib/quiz-master";
import { quizTask } from "@/lib/quiz-work";
import type {
  Course,
  Day,
  Deadline,
  Topic,
  TrackerItem,
} from "@scholarkit/degree/year";
import { hasWorked } from "@/lib/worked";
import { QuizFailed } from "./QuizFailed";

type Stage =
  | { kind: "looking" }
  | { kind: "picking"; states: Map<string, WaypointQuizSourceState>; picked: string[] }
  | { kind: "failed"; error: unknown; retry: () => void };

/**
 * Practice on a topic, as a page: pick how (practice, an exam rehearsal or a quick check), the
 * kinds of question and the lecture notes and readings to quiz from (our pick ticked). The quiz is
 * written in the background; WrittenQuiz shows it.
 */
export function Practice({
  course,
  topic,
  degree,
  today,
  server,
  initialStyle = "practice",
  header,
  onStarted,
  onClose,
}: {
  course: Course;
  topic: Topic;
  /** The study plan: with the course's title, its name says which subject the questions are in. */
  degree: { id: string; name: string };
  today: Day;
  server: QuizServer;
  /** How it starts: Today's Practice, an exam's Start rehearsal, or a quick check. */
  initialStyle?: QuizStyle;
  /** The page's header, with its title. */
  header: (title: string) => React.ReactNode;
  /** The quiz is being written, as this task. */
  onStarted: (task: string, style: QuizStyle) => void;
  onClose: () => void;
}) {
  // The topic as it was when the page opened: a study plan that syncs meanwhile doesn't start over.
  const [asked] = useState(() => ({ course, topic }));
  const candidates = useMemo(() => quizCandidates(asked.course, asked.topic), [asked]);
  const lecture = lectureOf(asked.course, asked.topic)?.item ?? null;
  const [stage, setStage] = useState<Stage>(() =>
    candidates.length === 0
      ? { kind: "picking", states: new Map(), picked: [] }
      : { kind: "looking" },
  );
  const [attempt, setAttempt] = useState(0);
  const [starting, setStarting] = useState(false);
  const [style, setStyle] = useState<QuizStyle>(initialStyle);
  // The kinds off at first are the ones a person can't answer here.
  const [off, setOff] = useState<QuizKind[]>(() => {
    const answerable = answerableKinds();
    return KIND_ORDER.filter((kind) => !answerable.includes(kind));
  });
  const offered = KIND_ORDER.filter((kind) => hasWorked || !isWorked({ kind }));
  const kinds = offered.filter((kind) => !off.includes(kind));
  const exam = useMemo(() => examFor(asked.course, asked.topic, today), [asked, today]);
  const examList = useMemo(
    () => (exam ? examTopics(asked.course, exam, asked.topic) : []),
    [asked, exam],
  );

  // What each source has on the topic.
  useEffect(() => {
    if (candidates.length === 0) return;
    let current = true;
    server
      .quizSources({
        topic: quizTopic(asked.course, asked.topic),
        sources: candidates.map((one) => one.source),
      })
      .then(
        (answer) => {
          if (!current) return;
          const states = new Map(
            candidates.map((one, n) => [one.key, answer.sources[n]] as const),
          );
          setStage({
            kind: "picking",
            states,
            picked: candidates
              .filter((one) => one.picked && states.get(one.key)?.state === "ready")
              .slice(0, MOST_PICKED)
              .map((one) => one.key),
          });
        },
        (error: unknown) => {
          if (current)
            setStage({
              kind: "failed",
              error,
              retry: () => {
                setStage({ kind: "looking" });
                setAttempt((n) => n + 1);
              },
            });
        },
      );
    return () => {
      current = false;
    };
  }, [server, asked, candidates, attempt]);

  /** Has the style picked written from the sources picked (an exam rehearsal from our pick). */
  const start = async (picked: QuizCandidate[]) => {
    if (starting || stage.kind !== "picking") return;
    setStarting(true);
    const material =
      style === "exam"
        ? { topics: examList, sources: examMaterial(asked.course, examList).sources }
        : { topics: [asked.topic], sources: [picked] };
    try {
      const { id } = await startTask(
        quizTask(degree, asked.course, {
          course: asked.course.path,
          topic: asked.topic.id,
          style,
          name: style === "exam" && exam ? exam.title : asked.topic.title,
          kinds,
          ...material,
        }),
      );
      onStarted(id, style);
    } catch (error) {
      setStarting(false);
      setStage({ kind: "failed", error, retry: () => setStage(stage) });
    }
  };

  const startLabel =
    style === "quick"
      ? t("Write {count} questions", { count: QUIZ_LENGTH })
      : style === "exam"
        ? t("Write the rehearsal")
        : t("Start");
  const anywayLabel =
    style === "quick"
      ? t("Write {count} questions anyway", { count: QUIZ_LENGTH })
      : t("Start anyway");
  const options = (
    <StartOptions
      style={style}
      onStyle={setStyle}
      kinds={kinds}
      offered={offered}
      onKind={(kind, on) =>
        setOff(on ? off.filter((one) => one !== kind) : [...off, kind])
      }
      exam={exam}
      examTopics={examList.length}
    />
  );

  return (
    <>
      {header(t("Practice: {topic}", { topic: asked.topic.title }))}
      <div className="page-body">
        <div className="practice-page text-[13px]">
          {stage.kind === "looking" && (
            <>
              <p
                className="flex items-center gap-2 py-6 text-muted-foreground"
                role="status"
              >
                <LoaderCircle className="size-4 animate-spin" aria-hidden />
                {t("Looking at your notes and readings…")}
              </p>
              <div className="flex justify-end">
                <button type="button" className={BUTTON} onClick={onClose}>
                  {t("Cancel")}
                </button>
              </div>
            </>
          )}

          {stage.kind === "picking" && (
            <fieldset disabled={starting} className="contents">
              {options}
              {style === "exam" && exam ? (
                <ExamMaterial
                  course={asked.course}
                  topics={examList}
                  label={startLabel}
                  onStart={() => void start([])}
                  onClose={onClose}
                />
              ) : candidates.length === 0 ? (
                <NothingToRead
                  lecture={lecture}
                  anyway={anywayLabel}
                  onWrite={() => void start([])}
                  onClose={onClose}
                />
              ) : (
                <Pick
                  candidates={candidates}
                  states={stage.states}
                  picked={stage.picked}
                  topic={asked.topic}
                  label={startLabel}
                  anyway={anywayLabel}
                  onPick={(picked) => setStage({ ...stage, picked })}
                  onWrite={() =>
                    void start(
                      candidates.filter((one) => stage.picked.includes(one.key)),
                    )
                  }
                  onClose={onClose}
                />
              )}
            </fieldset>
          )}

          {stage.kind === "failed" && (
            <QuizFailed error={stage.error} onRetry={stage.retry} onClose={onClose} />
          )}
        </div>
      </div>
    </>
  );
}

/** The sources to quiz from, our pick ticked; those without text on the topic can't be. */
function Pick({
  candidates,
  states,
  picked,
  topic,
  label,
  anyway,
  onPick,
  onWrite,
  onClose,
}: {
  candidates: QuizCandidate[];
  states: Map<string, WaypointQuizSourceState>;
  picked: string[];
  topic: Topic;
  /** The button that starts the quiz, and the same with nothing picked. */
  label: string;
  anyway: string;
  onPick: (picked: string[]) => void;
  onWrite: () => void;
  onClose: () => void;
}) {
  const ready = candidates.filter((one) => states.get(one.key)?.state === "ready");
  const full = picked.length >= MOST_PICKED;
  return (
    <div>
      <p className="mt-4 font-medium">{t("Practice from")}</p>
      <p className="mt-0.5 text-muted-foreground">
        {ready.length > 0
          ? t("Questions come from what you pick. We picked what fits this topic.")
          : t(
              "None of these has text on this topic yet, so the questions will come from the topic's name and what it covers.",
            )}
      </p>
      <ul className="mt-3 flex flex-col gap-1.5">
        {candidates.map((candidate) => {
          const state = states.get(candidate.key);
          const usable = state?.state === "ready";
          const on = picked.includes(candidate.key);
          const Icon = candidate.kind === "notes" ? FileText : BookOpen;
          return (
            <li key={candidate.key}>
              <label
                className={cn(
                  "flex items-center gap-3 rounded-lg border px-3 py-2",
                  usable ? "cursor-pointer hover:bg-muted/50" : "opacity-60",
                )}
              >
                <input
                  type="checkbox"
                  checked={on}
                  disabled={!usable || (!on && full)}
                  onChange={(event) =>
                    onPick(
                      event.target.checked
                        ? [...picked, candidate.key]
                        : picked.filter((key) => key !== candidate.key),
                    )
                  }
                  className="size-4 flex-none accent-[var(--primary-fill)]"
                />
                <span className="flex size-7 flex-none items-center justify-center rounded-md bg-muted text-muted-foreground">
                  <Icon className="size-3.5" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{candidate.title}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {sourceLine(candidate, state, topic)}
                  </span>
                </span>
              </label>
            </li>
          );
        })}
      </ul>
      <p className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
        <Target className="size-3.5 flex-none" aria-hidden />
        {t("What the topic covers and where it went wrong before always count.")}
      </p>
      <div className="mt-4 flex justify-end gap-2">
        <button type="button" className={BUTTON} onClick={onClose}>
          {t("Cancel")}
        </button>
        <button type="button" className={PRIMARY_BUTTON} onClick={onWrite}>
          {picked.length > 0 ? label : anyway}
        </button>
      </div>
    </div>
  );
}

/** A topic with no notes page and no readings in Binder: how to add them, or quiz anyway. */
function NothingToRead({
  lecture,
  anyway,
  onWrite,
  onClose,
}: {
  lecture: TrackerItem | null;
  /** The button that starts the quiz with nothing to read. */
  anyway: string;
  onWrite: () => void;
  onClose: () => void;
}) {
  return (
    <div>
      <div className="mt-4 rounded-lg bg-muted px-4 py-3">
        <p className="font-medium">{t("No notes or readings for this topic yet")}</p>
        <p className="mt-1 text-muted-foreground">
          {lecture
            ? t(
                "The questions will come from the topic's name and what it covers. For questions on what your course taught, take notes on {lecture} in Waypoint or add its readings to Binder.",
                { lecture: lecture.title },
              )
            : t(
                "The questions will come from the topic's name and what it covers. For questions on what your course taught, take notes on its lecture in Waypoint or add its readings to Binder.",
              )}
        </p>
      </div>
      <div className="mt-4 flex justify-end gap-2">
        <button type="button" className={BUTTON} onClick={onClose}>
          {t("Cancel")}
        </button>
        <button type="button" className={PRIMARY_BUTTON} onClick={onWrite}>
          {anyway}
        </button>
      </div>
    </div>
  );
}

/** How to be quizzed, and on which kinds of question. */
function StartOptions({
  style,
  onStyle,
  kinds,
  offered,
  onKind,
  exam,
  examTopics,
}: {
  style: QuizStyle;
  onStyle: (style: QuizStyle) => void;
  kinds: QuizKind[];
  /** Every kind this server asks. */
  offered: readonly QuizKind[];
  onKind: (kind: QuizKind, on: boolean) => void;
  exam: Deadline | null;
  examTopics: number;
}) {
  const styles: Array<{
    style: QuizStyle;
    icon: typeof Target;
    title: string;
    text: string;
    off?: boolean;
  }> = [
    {
      style: "practice",
      icon: Target,
      title: t("Practice"),
      text: t(
        "About {count} questions that get harder as you go, with a hint and a second try.",
        { count: PRACTICE_LENGTH },
      ),
    },
    {
      style: "exam",
      icon: Timer,
      title: t("Exam rehearsal"),
      text: exam
        ? tn(
            examTopics,
            "{exam}: this topic, {minutes} minutes, no hints, marks at the end.",
            "{exam}: its {count} topics mixed, {minutes} minutes, no hints, marks at the end.",
            { exam: exam.title, minutes: EXAM_MINUTES },
          )
        : t("No exam covers this topic yet. Add one under Deadlines."),
      off: !exam,
    },
    {
      style: "quick",
      icon: Zap,
      title: t("Quick check"),
      text: t("{count} multiple-choice questions, quick to answer.", {
        count: QUIZ_LENGTH,
      }),
    },
  ];
  return (
    <div>
      <p className="font-medium">{t("How do you want to practice?")}</p>
      <div role="radiogroup" className="mt-2 grid grid-cols-3 gap-2 max-sm:grid-cols-1">
        {styles.map((one) => {
          const Icon = one.icon;
          const on = style === one.style;
          return (
            <button
              key={one.style}
              type="button"
              role="radio"
              aria-checked={on}
              disabled={one.off}
              onClick={() => onStyle(one.style)}
              className={cn(
                "rounded-lg border px-3 py-2 text-left disabled:opacity-60",
                on
                  ? "border-[var(--tint)] bg-[var(--tint-soft)] ring-1 ring-[var(--tint)]"
                  : "hover:bg-muted/50",
              )}
            >
              <span className="flex items-center gap-1.5 font-medium">
                <Icon className="size-3.5" aria-hidden />
                {one.title}
              </span>
              <span className="mt-0.5 block text-xs leading-snug text-muted-foreground">
                {one.text}
              </span>
            </button>
          );
        })}
      </div>
      {style !== "quick" && (
        <>
          <p className="mt-4 font-medium">{t("Kinds of question")}</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {offered.map((kind) => {
              const { label, icon: Icon } = KINDS[kind];
              const on = kinds.includes(kind);
              return (
                <button
                  key={kind}
                  type="button"
                  aria-pressed={on}
                  // At least one kind stays on.
                  disabled={on && kinds.length === 1}
                  onClick={() => onKind(kind, !on)}
                  className={cn(
                    "inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium",
                    on
                      ? "border-[var(--tint-edge)] bg-[var(--tint-soft)] text-[var(--tint-foreground)]"
                      : "text-muted-foreground hover:bg-muted",
                  )}
                >
                  <Icon className="size-3.5" aria-hidden />
                  {t(label)}
                </button>
              );
            })}
          </div>
          <p className="mt-1.5 text-xs text-muted-foreground">
            {t(
              "Primer picks what fits the topic. Turn off what you can't answer right now, such as sketches without a pen or mouse.",
            )}
          </p>
        </>
      )}
    </div>
  );
}

/** What an exam rehearsal reads: our pick of notes and readings for each of its topics. */
function ExamMaterial({
  course,
  topics,
  label,
  onStart,
  onClose,
}: {
  course: Course;
  topics: Topic[];
  label: string;
  onStart: () => void;
  onClose: () => void;
}) {
  const { sources } = examMaterial(course, topics);
  return (
    <div>
      <p className="mt-4 font-medium">{t("Practice from")}</p>
      <p className="mt-0.5 text-muted-foreground">
        {t("Your notes and readings for each topic, as we picked them.")}
      </p>
      <ul className="mt-3 divide-y rounded-lg border">
        {topics.map((topic, n) => (
          <li key={topic.id} className="flex items-center gap-3 px-3 py-2">
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">{topic.title}</span>
              <span className="block truncate text-xs text-muted-foreground">
                {sources[n].length > 0
                  ? sources[n].map((one) => one.title).join(" · ")
                  : t("No notes or readings: from what it covers")}
              </span>
            </span>
            <span className="flex-none text-xs text-muted-foreground">
              {ratingLabel(confidenceOf(topic).rating)}
            </span>
          </li>
        ))}
      </ul>
      <div className="mt-4 flex justify-end gap-2">
        <button type="button" className={BUTTON} onClick={onClose}>
          {t("Cancel")}
        </button>
        <button type="button" className={PRIMARY_BUTTON} onClick={onStart}>
          {label}
        </button>
      </div>
    </div>
  );
}
