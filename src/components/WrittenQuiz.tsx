import { useEffect, useState, type ReactNode } from "react";
import { LoaderCircle, Timer } from "lucide-react";
import {
  dismissTask,
  holdTask,
  isRunning,
  startTask,
  stopTask,
  taskResult,
  tryTaskAgain,
  useTaskList,
  type TaskResult,
} from "@scholarkit/account-menu";
import type {
  QuizMasterPlanResponse,
  WaypointQuizResponse,
} from "@scholarkit/contracts";
import {
  BUTTON,
  PRIMARY_BUTTON,
  messageOf,
} from "@scholarkit/editor/components/Dialog";
import { cn } from "@scholarkit/editor/lib/cn";
import { ServerError } from "@scholarkit/editor/lib/account";
import { t } from "@scholarkit/i18n";
import { FocusButton, FocusFrame, useFocusMode } from "@scholarkit/quiz";
import type { Check, Course, Day, Topic } from "@scholarkit/degree/year";
import type { QuizCandidate, QuizServer } from "@/lib/quiz";
import { EXAM_MINUTES, type QuizStyle } from "@/lib/quiz-master";
import { quizTask, quizWorkOf, writtenBy } from "@/lib/quiz-work";
import type { KeepCards } from "./KeepCard";
import { QuickCheck } from "./QuickCheck";
import { QuizFailed } from "./QuizFailed";
import { QuizMaster } from "./QuizMaster";
import { QuizWaiting } from "./QuizWaiting";

/**
 * A quiz our model writes in the background, from being written to its result: its outline while
 * it isn't there, a start page before an exam rehearsal so its clock doesn't run while the person
 * is away, and the questions, on the page or in focus mode. It stays in the list of tasks until
 * its last question is answered, so a quiz someone leaves can start again.
 */
export function WrittenQuiz({
  id,
  server,
  course,
  degree,
  today,
  header,
  onSave,
  onKeep,
  onStarted,
  onBack,
  onClose,
}: {
  /** The task that writes it. */
  id: string;
  server: QuizServer;
  course: Course;
  degree: { id: string; name: string };
  today: Day;
  /** The page's header, with its title and buttons of its own. */
  header: (title: string, buttons?: ReactNode) => ReactNode;
  onSave: (checks: Array<{ topic: string; check: Check }>) => void;
  /** Keeps a question as a card in the course's deck. */
  onKeep: KeepCards;
  /** Another quiz is being written, as this task. */
  onStarted: (task: string, style: QuizStyle) => void;
  /** To the page that starts a quiz on this topic. */
  onBack: () => void;
  onClose: () => void;
}) {
  const task = useTaskList().find((one) => one.id === id);
  const [result, setResult] = useState<TaskResult | null>(null);
  const [problem, setProblem] = useState<unknown>(null);
  const [attempt, setAttempt] = useState(0);
  /** Asking: the questions are on the page. */
  const [stage, setStage] = useState<"before" | "asking" | "done">("before");
  const [focus, setFocus] = useFocusMode();

  // This page shows it: no card says that it is ready.
  useEffect(() => holdTask(id), [id]);
  const state = task?.state;
  const asking = stage !== "before";
  useEffect(() => {
    if (asking) return;
    let current = true;
    taskResult(id).then(
      (found) => {
        if (!current) return;
        setResult(found);
        setProblem(null);
      },
      (error: unknown) => current && setProblem(error),
    );
    return () => {
      current = false;
    };
  }, [id, state, asking, attempt]);

  const work = result && quizWorkOf(result);
  const written = result && writtenBy<unknown>(result);
  const title = !work
    ? t("Practice")
    : work.style === "exam"
      ? t("Exam rehearsal: {exam}", { exam: work.name })
      : t("Practice: {topic}", { topic: work.name });

  const again = async (topic: Topic, sources: QuizCandidate[]) => {
    if (!work) return;
    const next = await startTask(
      quizTask(degree, course, {
        ...work,
        style: "practice",
        topic: topic.id,
        name: topic.title,
        topics: [topic],
        sources: [sources],
      }),
    );
    onStarted(next.id, "practice");
  };

  const finish = () => {
    setStage("done");
    setFocus(false);
    // Answered: nobody needs what the model wrote any more.
    void dismissTask(id);
  };

  let page: ReactNode;
  if (!result || !work)
    page =
      problem !== null ? (
        problem instanceof ServerError && problem.status === 404 ? (
          <Gone onBack={onBack} onClose={onClose} />
        ) : (
          <>
            <p className="py-4" role="alert">
              {messageOf(problem)}
            </p>
            <div className="flex justify-end gap-2">
              <button type="button" className={BUTTON} onClick={onClose}>
                {t("Close")}
              </button>
              <button
                type="button"
                className={PRIMARY_BUTTON}
                onClick={() => setAttempt((n) => n + 1)}
              >
                {t("Try again")}
              </button>
            </div>
          </>
        )
      ) : (
        <div className="grid h-40 place-items-center text-muted-foreground">
          <LoaderCircle className="size-5 animate-spin" aria-label={t("Loading")} />
        </div>
      );
  else if (result.state === "failed")
    page = (
      <QuizFailed
        error={result.problem}
        onRetry={() =>
          void tryTaskAgain(id).then(
            () => setAttempt((n) => n + 1),
            (error: unknown) => {
              setResult(null);
              setProblem(error);
            },
          )
        }
        onClose={onClose}
      />
    );
  else if (written === null)
    page = isRunning(result) ? (
      <QuizWaiting
        style={work.style}
        sources={work.sources}
        onStop={() => {
          void stopTask(id).catch(() => {});
          onBack();
        }}
      />
    ) : (
      <Gone onBack={onBack} onClose={onClose} />
    );
  else if (work.style === "exam" && stage === "before")
    page = (
      <ExamStart
        questions={(written as QuizMasterPlanResponse).questions.length}
        onStart={() => setStage("asking")}
        onLater={onClose}
      />
    );
  else if (work.style === "quick")
    page = (
      <QuickCheck
        written={written as WaypointQuizResponse}
        sources={work.sources[0] ?? []}
        topic={work.topics[0]}
        today={today}
        onSave={onSave}
        onDone={finish}
        onKeep={onKeep}
        onClose={onClose}
      />
    );
  else
    page = (
      <QuizMaster
        server={server}
        style={work.style}
        plan={written as QuizMasterPlanResponse}
        topics={work.topics}
        sources={work.sources}
        today={today}
        onSave={onSave}
        onDone={finish}
        onKeep={onKeep}
        onAgain={again}
        onClose={onClose}
      />
    );

  // Practice and a quick check have no page before them: they are asked once they are written.
  const questions = written !== null && (work?.style !== "exam" || asking);
  if (questions && stage === "before") setStage("asking");

  return (
    <>
      {header(
        title,
        questions && stage !== "done" && (
          <FocusButton
            className={cn(BUTTON, "inline-flex items-center gap-1.5")}
            onClick={() => setFocus(true)}
          />
        ),
      )}
      <div className="page-body">
        <FocusFrame on={focus} title={title} onLeave={() => setFocus(false)}>
          <div className="practice-page text-[13px]">{page}</div>
        </FocusFrame>
      </div>
    </>
  );
}

/** Answered on another page, stopped, or past the days it is kept. */
function Gone({ onBack, onClose }: { onBack: () => void; onClose: () => void }) {
  return (
    <>
      <p className="py-4">{t("This quiz is gone. Start a new one.")}</p>
      <div className="flex justify-end gap-2">
        <button type="button" className={BUTTON} onClick={onClose}>
          {t("Close")}
        </button>
        <button type="button" className={PRIMARY_BUTTON} onClick={onBack}>
          {t("New quiz")}
        </button>
      </div>
    </>
  );
}

/** Before an exam rehearsal: how long it takes, and when its clock starts. */
function ExamStart({
  questions,
  onStart,
  onLater,
}: {
  questions: number;
  onStart: () => void;
  onLater: () => void;
}) {
  return (
    <div className="quiz-start">
      <div className="w-full max-w-[26rem] text-center">
        <span className="mx-auto grid size-11 place-items-center rounded-full bg-[var(--tint-soft)] text-[var(--tint)]">
          <Timer className="size-5" aria-hidden />
        </span>
        <h2 className="mt-4 text-[17px] font-semibold">
          {t("Your exam rehearsal is ready")}
        </h2>
        <p className="mt-1.5 text-balance text-muted-foreground">
          {t(
            "{count} questions in {minutes} minutes, without hints. The clock starts when you do.",
            { count: questions, minutes: EXAM_MINUTES },
          )}
        </p>
        <div className="mt-5 flex justify-center gap-2">
          <button type="button" className={BUTTON} onClick={onLater}>
            {t("Later")}
          </button>
          <button type="button" className={PRIMARY_BUTTON} onClick={onStart}>
            {t("Start the clock")}
          </button>
        </div>
      </div>
    </div>
  );
}
