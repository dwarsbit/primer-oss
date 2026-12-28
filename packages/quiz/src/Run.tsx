import {
  isWorked,
  type AskedAnswer,
  type AskedExercise,
  type AskedItem,
  type AskedQuestion,
  type AskedResult,
  type QuizReveal,
} from "@scholarkit/contracts";
import { t, tn } from "@scholarkit/i18n";
import {
  Check,
  ChevronDown,
  CircleDashed,
  CircleDot,
  Lightbulb,
  X,
} from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ASKED_KINDS,
  askedAnswerOf,
  askedDraftOf,
  emptyAskedDraft,
  partLetter,
  type AskedDraft,
} from "./asked-answers";
import { AskedInput, AskedMarks, Picture } from "./Asked";
import { kindLabel } from "./kinds";
import { Beside, Problem } from "./Beside";
import { Hint, promptOf } from "./Question";
import { TextWithMath } from "./Tex";
import { isLarge } from "./worked/answers";
import { EarlierWork, Given } from "./worked/Worked";

/** An answer the student gave; `result` is null until the right answers show. */
export type RunAnswer = {
  id: string;
  answer: AskedAnswer;
  result: AskedResult | null;
};

/** One question as the student works on it. */
type Work = {
  draft: AskedDraft;
  /** The answer as it was sent, and how it was marked. */
  sent: AskedAnswer | null;
  result: AskedResult | null;
};

const questionsIn = (item: AskedItem): AskedQuestion[] =>
  item.kind === "exercise" ? item.parts : [item];

const workOf = (items: AskedItem[], answers: RunAnswer[]): Record<string, Work> =>
  Object.fromEntries(
    items.flatMap(questionsIn).map((question) => {
      const given = answers.find((one) => one.id === question.id);
      return [
        question.id,
        {
          draft: given ? askedDraftOf(given.answer) : emptyAskedDraft(question),
          sent: given?.answer ?? null,
          result: given?.result ?? null,
        },
      ];
    }),
  );

const same = (a: AskedAnswer | null, b: AskedAnswer | null) =>
  JSON.stringify(a) === JSON.stringify(b);

/** The letter of the part a question follows, when its exercise has it. */
const earlierOf = (question: AskedQuestion, item: AskedItem): string | undefined => {
  if (!("follows" in question) || !question.follows) return undefined;
  const n = questionsIn(item).findIndex(({ id }) => id === question.follows);
  return n < 0 ? undefined : partLetter(n);
};

/** An exercise with work in it, such as a drawing, has its parts beside that work. */
const goesBeside = (item: AskedItem): item is AskedExercise =>
  item.kind === "exercise" && item.parts.some(isWorked);

/**
 * A teacher's quiz as a student takes it: a question or an exercise at a time, then how it went.
 * With `reveal: "each"` an answer is checked, and then stays; with `"end"` or `"due"` answers are
 * kept as the student goes on, can change until the end, and show their marks there, or once
 * they are due. The caller sends
 * the answers: nothing here knows a right one before it comes back.
 */
export function QuizRun({
  items,
  reveal,
  answers = [],
  finished = false,
  onAnswer,
  onMet,
  onFinish,
  onAgain,
  before,
  after,
  waiting,
}: {
  items: AskedItem[];
  reveal: QuizReveal;
  /** The answers given before, when the student comes back to a quiz. */
  answers?: RunAnswer[];
  finished?: boolean;
  /** Sends an answer. Unless `"each"` its result is null until the student finishes. */
  onAnswer: (id: string, answer: AskedAnswer) => Promise<AskedResult | null>;
  /** Sends what the student ticked for an answer they mark. */
  onMet: (id: string, met: boolean[]) => Promise<AskedResult>;
  /** Finishes the quiz: every answer with its result. */
  onFinish: () => Promise<RunAnswer[]>;
  onAgain: () => void;
  /** Over the first question, such as what the teacher says beforehand. */
  before?: ReactNode;
  /** Under how it went, such as an offer to keep what was missed. */
  after?: ReactNode;
  /** In place of how it went, while the right answers don't show yet. */
  waiting?: ReactNode;
}) {
  const questions = items.flatMap(questionsIn);
  const [work, setWork] = useState<Record<string, Work>>(() => workOf(items, answers));
  // A quiz gone on with opens at the first question without an answer.
  const isOpen = ({ id }: AskedQuestion) => !answers.some((one) => one.id === id);
  const [at, setAt] = useState(() => {
    if (finished) return items.length;
    const open = items.findIndex((item) => questionsIn(item).some(isOpen));
    return open < 0 ? Math.max(0, items.length - 1) : open;
  });
  /** The part at hand, in an exercise that shows one at a time. */
  const [part, setPart] = useState(() =>
    items[at] ? Math.max(0, questionsIn(items[at]).findIndex(isOpen)) : 0,
  );
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const done = at >= items.length;

  // The next question starts at its top, where a screen reader goes on reading.
  const top = useRef<HTMLDivElement>(null);
  const moved = useRef(false);
  useEffect(() => {
    if (!moved.current) return;
    top.current?.focus({ preventScroll: true });
    top.current?.scrollIntoView({ block: "nearest" });
  }, [at, part]);
  const goTo = (to: number) => {
    moved.current = true;
    setPart(to);
  };
  const move = (to: number) => {
    goTo(0);
    setAt(to);
  };

  const change = (id: string, next: Partial<Work>) =>
    setWork((all) => ({ ...all, [id]: { ...all[id]!, ...next } }));

  /** Runs one request, and says what went wrong with it. */
  const sending = async (run: () => Promise<void>) => {
    setBusy(true);
    setFailure(null);
    try {
      await run();
    } catch (error) {
      setFailure(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  };

  const check = (question: AskedQuestion) =>
    sending(async () => {
      const answer = askedAnswerOf(work[question.id]!.draft);
      if (!answer) return;
      const result = await onAnswer(question.id, answer);
      change(question.id, { sent: answer, result });
    });
  const met = (question: AskedQuestion, ticked: boolean[]) =>
    sending(async () => {
      change(question.id, { result: await onMet(question.id, ticked) });
    });
  const next = () =>
    sending(async () => {
      if (reveal !== "each")
        for (const question of questionsIn(items[at]!)) {
          const { draft, sent } = work[question.id]!;
          const answer = askedAnswerOf(draft);
          if (!answer || same(answer, sent)) continue;
          await onAnswer(question.id, answer);
          change(question.id, { sent: answer });
        }
      if (at + 1 === items.length)
        for (const { id, answer, result } of await onFinish())
          if (work[id])
            change(id, { draft: askedDraftOf(answer), sent: answer, result });
      move(at + 1);
    });

  const markOf = (item: AskedItem) => {
    const results = questionsIn(item).map(({ id }) => work[id]!);
    if (results.some((one) => one.result?.verdict === "wrong")) return "wrong";
    if (results.some((one) => one.result?.verdict === "partly")) return "partly";
    if (results.every((one) => one.result?.verdict === "right")) return "right";
    return results.some((one) => one.sent) ? "given" : undefined;
  };

  const progress = (
    <div className="sk-quiz-progress" aria-hidden>
      {items.map((item, n) => (
        <span key={item.id} data-mark={markOf(item)} data-now={n === at || undefined} />
      ))}
    </div>
  );

  if (done)
    return (
      <div className="sk-quiz-run">
        {progress}
        <div ref={top} tabIndex={-1} className="sk-quiz-run-top">
          {waiting ?? <Outcome questions={questions} work={work} />}
        </div>
        {!waiting && (
          <Outcomes
            items={items}
            work={work}
            // One still to compare is open; the others open with a click.
            opened={(result) => result.verdict === null}
            busy={busy}
            onMet={(question, ticked) => void met(question, ticked)}
          />
        )}
        {failure && <Failure text={failure} />}
        {after}
        {!waiting && (
          <div className="sk-quiz-actions">
            <button type="button" className="sk-quiz-button" onClick={onAgain}>
              {t("Try again")}
            </button>
          </div>
        )}
      </div>
    );

  const item = items[at]!;
  const unchecked = questionsIn(item).some(
    ({ id }) => reveal === "each" && !work[id]!.sent,
  );
  const unanswered = questionsIn(item).every(({ id }) => {
    const one = work[id]!;
    return reveal === "each" ? !one.sent : !askedAnswerOf(one.draft);
  });
  const { label, icon: Icon } = ASKED_KINDS[item.kind];
  const moves = (
    <>
      {at > 0 && (
        <button
          type="button"
          className="sk-quiz-button"
          disabled={busy}
          onClick={() => move(at - 1)}
        >
          {t("Back")}
        </button>
      )}
      <button
        type="button"
        className="sk-quiz-button"
        // While there is something to check, that is the button to press.
        data-primary={!unchecked && !unanswered ? true : undefined}
        disabled={busy}
        onClick={() => void next()}
      >
        {at + 1 === items.length
          ? waiting
            ? t("Finish")
            : t("See how you did")
          : unanswered
            ? t("Skip")
            : t("Next")}
      </button>
    </>
  );
  const ask = (
    question: AskedQuestion,
    letter?: string,
    own: ReactNode = letter ? null : moves,
    side?: ReactNode,
  ) => (
    <Asked
      key={question.id}
      question={question}
      letter={letter}
      earlier={earlierOf(question, item)}
      follows={
        "follows" in question && question.follows
          ? work[question.follows]?.draft
          : undefined
      }
      side={side}
      moves={own}
      work={work[question.id]!}
      check={reveal === "each"}
      busy={busy}
      onDraft={(draft) => change(question.id, { draft })}
      onCheck={() => void check(question)}
      onMet={(ticked) => void met(question, ticked)}
    />
  );
  const markOfPart = ({ id }: AskedQuestion) => {
    const { result, sent } = work[id]!;
    return result?.verdict ?? (sent ? "given" : undefined);
  };
  const beside = goesBeside(item);
  const now = beside ? item.parts[part] : undefined;
  const onward = beside && part + 1 < item.parts.length;
  return (
    <div className="sk-quiz-run">
      {at === 0 && before}
      {progress}
      <div ref={top} tabIndex={-1} className="sk-quiz-run-top">
        <div className="sk-quiz-kind">
          <Icon size={14} aria-hidden />
          <span>
            {item.kind === "exercise" || !isWorked(item) ? t(label) : kindLabel(item)}
          </span>
          <span className="sk-quiz-run-count">
            {t("{number} of {count}", { number: at + 1, count: items.length })}
          </span>
        </div>
        {beside && now ? (
          ask(
            now,
            partLetter(part),
            onward ? (
              <button
                type="button"
                className="sk-quiz-button"
                data-primary={
                  (reveal === "each"
                    ? work[now.id]!.sent
                    : askedAnswerOf(work[now.id]!.draft)) !== null || undefined
                }
                disabled={busy}
                onClick={() => goTo(part + 1)}
              >
                {t("Go to part {letter}", { letter: partLetter(part + 1) })}
              </button>
            ) : (
              moves
            ),
            <Problem
              title={item.title}
              text={item.text}
              picture={item.picture}
              parts={item.parts.map((one) => ({
                id: one.id,
                prompt: promptOf(one),
                mark: markOfPart(one),
              }))}
              at={part}
              onAt={goTo}
            />,
          )
        ) : item.kind === "exercise" ? (
          <>
            <ExerciseText exercise={item} />
            {item.parts.map((part, n) => ask(part, partLetter(n)))}
          </>
        ) : (
          ask(item)
        )}
      </div>
      {failure && <Failure text={failure} />}
      {/* A question on its own has these beside Check answer. */}
      {item.kind === "exercise" && !beside && (
        <div className="sk-quiz-actions">{moves}</div>
      )}
    </div>
  );
}

function Failure({ text }: { text: string }) {
  return (
    <p className="sk-quiz-problem" role="alert">
      {text}
    </p>
  );
}

/** The text, data or picture an exercise's questions are about. */
export function ExerciseText({ exercise }: { exercise: AskedExercise }) {
  return (
    <div className="sk-quiz-exercise">
      {exercise.title && <h3>{exercise.title}</h3>}
      <p className="sk-quiz-text">
        <TextWithMath text={exercise.text} />
      </p>
      <Picture picture={exercise.picture} />
    </div>
  );
}

/** One question with its answer, and its marks once they show. */
function Asked({
  question,
  letter,
  earlier,
  follows,
  side,
  moves,
  work,
  check,
  busy,
  onDraft,
  onCheck,
  onMet,
}: {
  question: AskedQuestion;
  /** The part of an exercise it is. */
  letter?: string;
  /** The letter of the part it follows. */
  earlier?: string;
  /** What the student has in that part. */
  follows?: AskedDraft;
  /** What stands beside the work, with the question in it: a problem with its parts. */
  side?: ReactNode;
  /** The buttons to go on or back, for a question on a page of its own. */
  moves: ReactNode;
  work: Work;
  /** Each answer is checked on its own, and then stays. */
  check: boolean;
  busy: boolean;
  onDraft: (draft: AskedDraft) => void;
  onCheck: () => void;
  onMet: (met: boolean[]) => void;
}) {
  const [hint, setHint] = useState(false);
  const answered = check && work.sent !== null;
  const asked = (
    <>
      {!side && <Prompt question={question} letter={letter} />}
      <Picture picture={question.picture} />
      {isWorked(question) && <Given question={question} />}
      {earlier && follows && (isWorked(follows) || follows.kind === "equation") && (
        <EarlierWork draft={follows} letter={earlier} />
      )}
      {hint && <Hint hint={question.hint} />}
    </>
  );
  const answer = (
    <>
      <AskedInput
        question={question}
        draft={work.draft}
        onChange={onDraft}
        onEnter={() => {
          if (check && !answered && !busy) onCheck();
        }}
        disabled={answered || busy}
        result={work.result}
      />
      {work.result && (
        <AskedMarks
          question={question}
          result={work.result}
          onMet={onMet}
          busy={busy}
          earlier={earlier}
        />
      )}
      {(!answered || moves) && (
        <div className="sk-quiz-actions">
          {!answered && question.hint && !hint && (
            <button
              type="button"
              className="sk-quiz-button"
              data-quiet
              onClick={() => setHint(true)}
            >
              <Lightbulb size={14} aria-hidden />
              {t("Hint")}
            </button>
          )}
          {moves}
          {!answered && check && (
            <button
              type="button"
              className="sk-quiz-button"
              data-primary
              disabled={busy || !askedAnswerOf(work.draft)}
              onClick={onCheck}
            >
              {t("Check answer")}
            </button>
          )}
        </div>
      )}
    </>
  );
  return (
    <div className="sk-quiz-asked" data-part={side ? undefined : letter}>
      {side ? (
        <Beside side={side}>
          {asked}
          {answer}
        </Beside>
      ) : isLarge(question) && !letter ? (
        <Beside side={asked}>{answer}</Beside>
      ) : (
        <>
          {asked}
          {answer}
        </>
      )}
    </div>
  );
}

function Prompt({ question, letter }: { question: AskedQuestion; letter?: string }) {
  const prompt = promptOf(question);
  if (!prompt.trim() && !letter) return null;
  return (
    <p className="sk-quiz-prompt sk-quiz-text">
      {letter && <b className="sk-quiz-letter">{letter}</b>}
      <TextWithMath text={prompt} />
    </p>
  );
}

/** How many were right, over the questions. */
function Outcome({
  questions,
  work,
}: {
  questions: AskedQuestion[];
  work: Record<string, Work>;
}) {
  const all = questions.map(({ id }) => work[id]!);
  const count = (verdict: "right" | "partly" | null) =>
    all.filter((one) => one.result && one.result.verdict === verdict).length;
  const [right, partly, open] = [count("right"), count("partly"), count(null)];
  return (
    <>
      <h2 className="sk-quiz-score">
        {t("{right} of {count} right", { right, count: all.length })}
      </h2>
      {partly > 0 && (
        <p className="sk-quiz-muted">
          {tn(partly, "One more is partly right.", "{count} more are partly right.")}
        </p>
      )}
      {open > 0 && (
        <p className="sk-quiz-muted">
          {tn(
            open,
            "Compare one answer yourself to finish.",
            "Compare {count} answers yourself to finish.",
          )}
        </p>
      )}
    </>
  );
}

const MARKS = {
  right: { icon: Check, name: () => t("Right") },
  partly: { icon: CircleDot, name: () => t("Partly right") },
  wrong: { icon: X, name: () => t("Not quite") },
  open: { icon: CircleDashed, name: () => t("Not marked") },
};

/** Someone's answers to a quiz as they were marked, to read. What went wrong is open. */
export function QuizAnswers({
  items,
  answers,
}: {
  items: AskedItem[];
  answers: RunAnswer[];
}) {
  return (
    <Outcomes
      items={items}
      work={workOf(items, answers)}
      opened={(result) => result.verdict !== "right"}
    />
  );
}

/** Every question on the last page. */
function Outcomes({
  items,
  work,
  opened,
  busy = false,
  onMet,
}: {
  items: AskedItem[];
  work: Record<string, Work>;
  /** Which are open at first. */
  opened: (result: AskedResult) => boolean;
  busy?: boolean;
  onMet?: (question: AskedQuestion, met: boolean[]) => void;
}) {
  return (
    <ol className="sk-quiz-outcome">
      {items.map((item, n) =>
        questionsIn(item).map((question, part) => {
          const mine = work[question.id]!;
          return (
            <OutcomeRow
              key={question.id}
              number={
                item.kind === "exercise" ? `${n + 1}${partLetter(part)}` : `${n + 1}`
              }
              exercise={item.kind === "exercise" ? item : null}
              earlier={earlierOf(question, item)}
              question={question}
              work={mine}
              opened={mine.result !== null && opened(mine.result)}
              busy={busy}
              onMet={onMet && ((ticked) => onMet(question, ticked))}
            />
          );
        }),
      )}
    </ol>
  );
}

/** A question on the last page: whether it was right, and the answer and marks when opened. */
function OutcomeRow({
  number,
  exercise,
  earlier,
  question,
  work,
  opened,
  busy,
  onMet,
}: {
  number: string;
  /** The exercise it is a part of. */
  exercise: AskedExercise | null;
  /** The letter of the part it follows. */
  earlier?: string;
  question: AskedQuestion;
  work: Work;
  opened: boolean;
  busy: boolean;
  onMet?: (met: boolean[]) => void;
}) {
  const { result } = work;
  const verdict = result?.verdict ?? "open";
  const [open, setOpen] = useState(opened);
  const { icon: Icon, name } = MARKS[verdict];
  const title =
    promptOf(question).trim() ||
    (question.kind === "blanks" ? question.parts.join("___") : "");
  return (
    <li className="sk-quiz-outcome-row" data-mark={verdict}>
      <button
        type="button"
        className="sk-quiz-outcome-title"
        aria-expanded={result ? open : undefined}
        disabled={!result}
        onClick={() => setOpen(!open)}
      >
        <Icon size={16} aria-label={name()} />
        <span className="sk-quiz-muted">{number}</span>
        <span className="sk-quiz-grow">
          <TextWithMath text={title} />
        </span>
        {result ? (
          <ChevronDown size={15} aria-hidden className="sk-quiz-chevron" />
        ) : (
          <span className="sk-quiz-muted sk-quiz-small">{t("No answer")}</span>
        )}
      </button>
      {open && result && (
        <div className="sk-quiz-outcome-body">
          {exercise && <ExerciseText exercise={exercise} />}
          <Picture picture={question.picture} />
          {isWorked(question) && <Given question={question} />}
          <AskedInput
            question={question}
            draft={work.draft}
            onChange={() => {}}
            disabled
            result={result}
          />
          <AskedMarks
            question={question}
            result={result}
            onMet={onMet}
            busy={busy}
            earlier={earlier}
          />
        </div>
      )}
    </li>
  );
}
