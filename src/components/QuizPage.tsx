import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { ArrowLeft, Eye, LoaderCircle, Share2 } from "lucide-react";
import {
  PRIMER_QUIZ_MOST_QUESTIONS,
  questionsOf,
  type AskedItem,
  type AskedResult,
  type TeacherQuestion,
  type TeacherQuiz,
  type TeacherQuizContent,
} from "@scholarkit/contracts";
import { useAccountPlan, useUpgrade } from "@scholarkit/account-menu";
import type { Course } from "@scholarkit/degree/year";
import {
  BUTTON,
  PRIMARY_BUTTON,
  messageOf,
} from "@scholarkit/editor/components/Dialog";
import { cn } from "@scholarkit/editor/lib/cn";
import { t, tn } from "@scholarkit/i18n";
import { QuizRun, type RunAnswer } from "@scholarkit/quiz";
import { askedIn } from "@/lib/draft-questions";
import { newId, quizWaiting, unfinished, type WorkChecks } from "@/lib/quiz-edit";
import { QuizSaver, type SaveState } from "@/lib/quiz-saver";
import { server } from "@/lib/server";
import { draftQuestionsOffer } from "@/lib/upgrade-offers";
import { questionsTask, useDrafts } from "@/lib/draft-work";
import { go, pathOf, type View } from "@/lib/views";
import { useWorkChecks } from "@/lib/work-checks";
import { Crumbs } from "./Crumbs";
import { DraftQuestions } from "./DraftQuestions";
import { Publish, Saved, SaveNotice, useKeepSaved } from "./DraftParts";
import type { KeepQuestions } from "./FoundQuestions";
import { ImportQuestions } from "./ImportQuestions";
import { QuizEditor } from "./QuizEditor";
import { QuizResults } from "./QuizResults";
import { ShareDialog } from "./ShareDialog";

type HeaderOf = (
  title: ReactNode,
  detail?: ReactNode,
  children?: ReactNode,
) => ReactNode;

type QuizView = Extract<View, { kind: "quiz" }>;

/** One quiz: writing it, trying it as students get it, sharing it, and how they did. */
export function QuizPage({
  view,
  header,
  courses,
  onChanged,
}: {
  view: QuizView;
  header: HeaderOf;
  /** The courses of the study plan in Waypoint: Draft questions starts from their topics. */
  courses: Course[];
  /** The quiz isn't as the list has it any more. */
  onChanged: () => void;
}) {
  const id = view.quiz;
  const [quiz, setQuiz] = useState<TeacherQuiz | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  // Loaded again after another window changed it.
  const [round, setRound] = useState(0);
  useEffect(() => {
    let live = true;
    server.quizDraft(id).then(
      (found) => live && setQuiz(found),
      (error: unknown) => live && setProblem(messageOf(error)),
    );
    return () => {
      live = false;
    };
  }, [id, round]);

  if (!quiz)
    return (
      <>
        {header(t("Quiz"))}
        <div className="grid flex-1 place-items-center p-6 text-[13px] text-muted-foreground">
          {problem ?? (
            <LoaderCircle className="size-5 animate-spin" aria-label={t("Loading")} />
          )}
        </div>
      </>
    );
  return (
    <Quiz
      key={`${quiz.id} ${round}`}
      quiz={quiz}
      view={view}
      header={header}
      courses={courses}
      onChanged={onChanged}
      onReload={() => {
        setQuiz(null);
        setRound(round + 1);
      }}
    />
  );
}

function Quiz({
  quiz,
  view,
  header,
  courses,
  onChanged,
  onReload,
}: {
  quiz: TeacherQuiz;
  view: QuizView;
  header: HeaderOf;
  courses: Course[];
  onChanged: () => void;
  onReload: () => void;
}) {
  const [title, setTitle] = useState(quiz.title);
  const [content, setContent] = useState(quiz.content);
  const [shuffle, setShuffle] = useState(quiz.shuffle);
  // Whether students can start it, and whether what they get is behind what is written here.
  const [shared, setShared] = useState(quiz.shared);
  const [behind, setBehind] = useState(quiz.changed);
  const [sharing, setSharing] = useState(false);
  const drafting = useDrafts();
  const written =
    drafting.ready?.kind === "questions" && drafting.ready.quiz === quiz.id
      ? drafting.ready.drafts
      : null;
  const [adding, setAdding] = useState<"draft" | "import" | null>(null);
  const plan = useAccountPlan();
  const upgrade = useUpgrade();
  const [state, setState] = useState<SaveState>({ kind: "saved" });
  const [saver] = useState(
    () => new QuizSaver<TeacherQuizContent>(server, quiz.id, quiz.revision, setState),
  );
  // The newest content, for changes that come after an upload.
  const now = useRef(quiz.content);
  const edit = useCallback(
    (change: (content: TeacherQuizContent) => TeacherQuizContent) => {
      now.current = change(now.current);
      setContent(now.current);
      setBehind(true);
      saver.change({ content: now.current });
    },
    [saver],
  );

  const checks = useWorkChecks(content);
  const changed = useKeepSaved(saver, onChanged);

  /** Puts drafted or imported questions after the others, their pictures uploaded first. */
  const keep: KeepQuestions = async (found) => {
    let lost = 0;
    const questions: TeacherQuestion[] = [];
    for (const { question, picture } of found) {
      const uploaded =
        picture &&
        (await server.addQuizPicture(quiz.id, picture.file).catch(() => {
          lost++;
          return null;
        }));
      questions.push({
        ...question,
        id: newId(),
        picture: picture && uploaded ? { id: uploaded, alt: picture.alt } : null,
      });
    }
    edit((content) => ({ ...content, items: [...content.items, ...questions] }));
    return lost;
  };
  const room = PRIMER_QUIZ_MOST_QUESTIONS - questionsOf(content.items).length;

  const crumbs = (
    <Crumbs to={{ kind: "quizzes" }} label={t("Quizzes")}>
      {view.page !== "write" ? (
        title
      ) : (
        <input
          className="quiz-title"
          aria-label={t("Title")}
          size={Math.max(12, title.length)}
          maxLength={200}
          value={title}
          onChange={(event) => {
            setTitle(event.target.value);
            // A quiz always has a title: an empty one waits for its new words.
            if (!event.target.value.trim()) return;
            setBehind(true);
            saver.change({ title: event.target.value });
          }}
          onBlur={() => {
            if (!title.trim()) {
              setTitle(quiz.title);
              saver.change({ title: quiz.title });
            }
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") event.currentTarget.blur();
          }}
        />
      )}
    </Crumbs>
  );

  /** Saves what is waiting, and gives the revision on the server. */
  const revision = async () => {
    if (!(await saver.flush()))
      throw new Error(t("Your last changes aren't saved yet. Try again in a moment."));
    return saver.saved;
  };
  const share = (
    <button
      type="button"
      className={cn(PRIMARY_BUTTON, "flex items-center gap-1.5")}
      onClick={() => setSharing(true)}
    >
      <Share2 className="size-3.5" aria-hidden />
      {t("Share…")}
    </button>
  );
  const dialog = sharing && (
    <ShareDialog
      quiz={{ id: quiz.id, title }}
      waiting={quizWaiting(content, checks)}
      revision={revision}
      onChanged={(published) => {
        if (published !== undefined)
          setBehind(saver.dirty || saver.saved !== published);
        server.quizShares(quiz.id).then(
          (shares) => setShared(shares.some((one) => one.open)),
          () => undefined,
        );
        changed.current();
      }}
      onClose={() => setSharing(false)}
    />
  );
  const tabs = <Tabs quiz={quiz.id} page={view.page} />;

  if (view.page === "results")
    return (
      <>
        {header(crumbs, <div className="max-md:hidden">{tabs}</div>, share)}
        <div className="border-b px-3 py-1.5 md:hidden">{tabs}</div>
        <div className="page-body">
          <QuizResults
            // A share made or stopped from here shows at once.
            key={`${shared}`}
            quiz={quiz.id}
            title={title}
            shown={view}
            onShare={() => setSharing(true)}
            onShow={(shown) =>
              go({ kind: "quiz", quiz: quiz.id, page: "results", ...shown })
            }
          />
        </div>
        {dialog}
      </>
    );

  if (view.page === "try")
    return (
      <>
        {header(
          crumbs,
          t("As students see it"),
          <button
            type="button"
            className={cn(BUTTON, "flex items-center gap-1.5")}
            onClick={() => go({ kind: "quiz", quiz: quiz.id, page: "write" })}
          >
            <ArrowLeft className="size-3.5" aria-hidden />
            {t("Back to writing")}
          </button>,
        )}
        <div className="page-body">
          <Try quiz={quiz} content={content} checks={checks} saver={saver} />
        </div>
      </>
    );

  return (
    <>
      {header(
        crumbs,
        <div className="max-md:hidden">{tabs}</div>,
        <>
          <span className="max-sm:hidden">
            <Saved state={state} />
          </span>
          <button
            type="button"
            className={cn(BUTTON, "flex items-center gap-1.5")}
            onClick={() => go({ kind: "quiz", quiz: quiz.id, page: "try" })}
          >
            <Eye className="size-3.5" aria-hidden />
            {t("Try it")}
          </button>
          {share}
        </>,
      )}
      <div className="flex items-center gap-2 border-b px-3 py-1.5 md:hidden">
        {tabs}
        <span className="ml-auto sm:hidden">
          <Saved state={state} />
        </span>
      </div>
      {shared && behind && (
        <Publish
          waiting={waitingText(unfinished(content, checks).length)}
          onPublish={async () => {
            const at = await revision();
            await server.publishQuiz(quiz.id, at);
            setBehind(saver.dirty || saver.saved !== at);
          }}
        />
      )}
      <SaveNotice state={state} onReload={onReload} />
      <div className="page-body">
        <QuizEditor
          content={content}
          checks={checks}
          onEdit={edit}
          addPicture={(file) => server.addQuizPicture(quiz.id, file)}
          shuffle={shuffle}
          onShuffle={(next) => {
            setShuffle(next);
            server
              .changeQuiz(quiz.id, { shuffle: next })
              .catch(() => setShuffle(!next));
          }}
          onDraft={() =>
            plan === "free" && upgrade
              ? upgrade(draftQuestionsOffer())
              : setAdding("draft")
          }
          onImport={() => setAdding("import")}
        />
      </div>
      {(adding === "draft" || written) && (
        <DraftQuestions
          key={written ? "written" : "new"}
          written={written}
          onWrite={async (sources, request) => {
            await drafting.start(
              questionsTask({ id: quiz.id, title }, sources, request),
            );
            setAdding(null);
            drafting.clear();
          }}
          courses={courses}
          title={title}
          asked={askedIn(content)}
          room={room}
          onKeep={async (found) => {
            const lost = await keep(found);
            drafting.kept();
            return lost;
          }}
          onClose={() => {
            setAdding(null);
            drafting.clear();
          }}
        />
      )}
      {adding === "import" && (
        <ImportQuestions room={room} onKeep={keep} onClose={() => setAdding(null)} />
      )}
      {dialog}
    </>
  );
}

/** Why its changes can't be published yet, or null when they can. */
const waitingText = (open: number) =>
  open > 0
    ? tn(
        open,
        "Students don't have your changes yet. Finish one question to publish them.",
        "Students don't have your changes yet. Finish {count} questions to publish them.",
      )
    : null;

/** What the teacher wrote, and how students did. */
function Tabs({ quiz, page }: { quiz: string; page: QuizView["page"] }) {
  const tabs: Array<[QuizView, string]> = [
    [{ kind: "quiz", quiz, page: "write" }, t("Questions")],
    [{ kind: "quiz", quiz, page: "results", share: null }, t("Results")],
  ];
  return (
    <nav className="page-tabs" aria-label={t("Quiz")}>
      {tabs.map(([target, label]) => (
        <a
          key={target.page}
          href={pathOf(target)}
          aria-current={target.page === page ? "page" : undefined}
          onClick={(event) => {
            event.preventDefault();
            go(target);
          }}
        >
          {label}
        </a>
      ))}
    </nav>
  );
}

/** The quiz as students take it, from the draft: nothing is kept, and nobody else sees it. */
function Try({
  quiz,
  content,
  checks,
  saver,
}: {
  quiz: TeacherQuiz;
  content: TeacherQuizContent;
  checks: WorkChecks;
  saver: QuizSaver;
}) {
  const [items, setItems] = useState<AskedItem[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [round, setRound] = useState(0);
  // What the server marked, for the end of a quiz that shows it then.
  const marked = useRef(new Map<string, RunAnswer>());

  useEffect(() => {
    let live = true;
    void (async () => {
      try {
        if (!(await saver.flush()))
          throw new Error(
            t("Your last changes aren't saved yet. Try again in a moment."),
          );
        const found = await server.quizPreview(quiz.id);
        if (live) setItems(found);
      } catch (error) {
        if (live) setProblem(messageOf(error));
      }
    })();
    return () => {
      live = false;
    };
  }, [quiz.id, saver]);

  // Questions that aren't finished can't be answered: they stay out, and the page says so.
  const { ready, left } = useMemo(() => {
    const broken = new Set(unfinished(content, checks).map((one) => one.id));
    const kept = (items ?? []).flatMap((item): AskedItem[] => {
      if (item.kind !== "exercise") return broken.has(item.id) ? [] : [item];
      const parts = item.parts.filter((part) => !broken.has(part.id));
      return parts.length ? [{ ...item, parts }] : [];
    });
    return { ready: kept, left: broken.size };
  }, [items, content, checks]);

  if (problem || !items)
    return (
      <div className="grid h-40 place-items-center px-6 text-[13px] text-muted-foreground">
        {problem ?? (
          <LoaderCircle className="size-5 animate-spin" aria-label={t("Loading")} />
        )}
      </div>
    );
  if (!ready.length)
    return (
      <div className="is-empty px-5">
        <div className="page-empty">
          <p className="text-[15px] font-semibold">{t("Nothing to try yet")}</p>
          <p className="mt-1 text-[13px] text-muted-foreground">
            {t("Finish a question first. Each one says what it still needs.")}
          </p>
        </div>
      </div>
    );
  return (
    <div className="practice-page">
      <QuizRun
        key={round}
        items={ready}
        // Trying it is checking it: each answer shows its marks, however it is shared.
        reveal="each"
        before={
          <>
            {left > 0 && (
              <p className="text-xs text-muted-foreground">
                {tn(
                  left,
                  "One thing isn't finished yet, so it's left out here.",
                  "{count} things aren't finished yet, so they're left out here.",
                )}
              </p>
            )}
            {content.description.trim() && (
              <p className="text-[13px] whitespace-pre-wrap">{content.description}</p>
            )}
          </>
        }
        onAnswer={async (question, answer) => {
          const before = ready
            .flatMap((item) => (item.kind === "exercise" ? item.parts : [item]))
            .find(({ id }) => id === question);
          const follows = before && "follows" in before ? before.follows : null;
          const result = await server.markPreview(
            quiz.id,
            question,
            answer,
            follows ? (marked.current.get(follows)?.answer ?? null) : null,
          );
          marked.current.set(question, { id: question, answer, result });
          return result;
        }}
        onMet={async (question, met) => {
          const one = marked.current.get(question)!;
          const result: AskedResult = {
            ...one.result!,
            met,
            verdict: met.every(Boolean)
              ? "right"
              : met.some(Boolean)
                ? "partly"
                : "wrong",
          };
          marked.current.set(question, { ...one, result });
          return result;
        }}
        onFinish={async () => [...marked.current.values()]}
        onAgain={() => {
          marked.current.clear();
          setRound(round + 1);
        }}
      />
    </div>
  );
}
