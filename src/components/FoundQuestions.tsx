import { useMemo, useState } from "react";
import { Check, Image as ImageIcon, Pencil } from "lucide-react";
import {
  questionProblem,
  quizBlanks,
  type QuestionCheckResponse,
} from "@scholarkit/contracts";
import {
  BUTTON,
  PRIMARY_BUTTON,
  messageOf,
} from "@scholarkit/editor/components/Dialog";
import { cn } from "@scholarkit/editor/lib/cn";
import { t, tn } from "@scholarkit/i18n";
import { Argument, ASKED_KINDS, Formula, TextWithMath } from "@scholarkit/quiz";
import { rightAnswer, type Found, type FoundQuestion } from "@/lib/import/found";
import { problemText } from "@/lib/quiz-edit";
import { useWorkChecks } from "@/lib/work-checks";
import { QuestionFields } from "./QuestionFields";

/** Puts questions in the quiz; gives how many pictures couldn't come along. */
export type KeepQuestions = (questions: FoundQuestion[]) => Promise<number>;

/**
 * Questions drafted or found in a file, to check before they go in the quiz: each ticked, with
 * what is right and where it comes from, and Edit to change it here.
 */
export function FoundQuestions({
  intro,
  found,
  room,
  onKeep,
  onClose,
}: {
  intro: string;
  found: Found;
  /** How many more questions the quiz takes. */
  room: number;
  onKeep: KeepQuestions;
  onClose: () => void;
}) {
  const [questions, setQuestions] = useState(found.questions);
  const [picked, setPicked] = useState(
    () => new Set(found.questions.slice(0, room).map((one) => one.key)),
  );
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [lost, setLost] = useState(0);
  const chosen = questions.filter((one) => picked.has(one.key));
  const most = Math.min(room, questions.length);
  const checks = useWorkChecks(
    useMemo(() => ({ items: questions.map(({ question }) => question) }), [questions]),
  );

  if (lost > 0)
    return (
      <>
        <p className="mt-3 text-[13px]">
          {tn(
            lost,
            "Your questions are in the quiz. One picture couldn't be added: add it to its question yourself.",
            "Your questions are in the quiz. {count} pictures couldn't be added: add them to their questions yourself.",
          )}
        </p>
        <div className="mt-4 flex justify-end">
          <button type="button" className={PRIMARY_BUTTON} onClick={onClose}>
            {t("Close")}
          </button>
        </div>
      </>
    );

  const tick = (key: string, on: boolean) =>
    setPicked((now) => {
      const next = new Set(now);
      if (on) next.add(key);
      else next.delete(key);
      return next;
    });

  return (
    <>
      <p className="mt-1 text-[13px] text-muted-foreground">{intro}</p>
      <div className="found-list">
        {found.left.length > 0 && (
          <details className="found-left" open={questions.length === 0}>
            <summary>
              {tn(
                found.left.length,
                "One question can't come along",
                "{count} questions can't come along",
              )}
            </summary>
            <ul>
              {found.left.map((one, n) => (
                <li key={n}>
                  <span className="text-foreground">
                    <TextWithMath text={one.title} />
                  </span>{" "}
                  {one.why}
                </li>
              ))}
            </ul>
          </details>
        )}
        <ul className="grid gap-2">
          {questions.map((one) => (
            <Card
              key={one.key}
              found={one}
              check={checks.get(one.question.id)}
              ticked={picked.has(one.key)}
              full={chosen.length >= room}
              open={open === one.key}
              onTick={(on) => tick(one.key, on)}
              onOpen={(on) => {
                setOpen(on ? one.key : null);
                // Working on it is wanting it, while there is room.
                if (on && chosen.length < room) tick(one.key, true);
              }}
              onChange={(question) =>
                setQuestions((now) =>
                  now.map((other) =>
                    other.key === one.key ? { ...other, question } : other,
                  ),
                )
              }
            />
          ))}
        </ul>
      </div>
      {questions.length > room && (
        <p className="mt-2 text-xs text-muted-foreground">
          {tn(
            room,
            "The quiz has room for one more question.",
            "The quiz has room for {count} more questions.",
          )}
        </p>
      )}
      {problem && (
        <p className="mt-2 text-[13px] text-destructive" role="alert">
          {problem}
        </p>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {questions.length > 0 && (
          <span className="text-xs text-muted-foreground">
            {t("{ticked} of {count} ticked", {
              ticked: chosen.length,
              count: questions.length,
            })}
          </span>
        )}
        {questions.length > 1 && (
          <button
            type="button"
            className="text-xs font-medium text-tint-foreground hover:underline"
            onClick={() =>
              setPicked(
                chosen.length === most
                  ? new Set()
                  : new Set(questions.slice(0, room).map((one) => one.key)),
              )
            }
          >
            {chosen.length === most ? t("Untick all") : t("Tick all")}
          </button>
        )}
        <div className="ml-auto flex gap-2">
          <button type="button" className={BUTTON} onClick={onClose}>
            {t("Cancel")}
          </button>
          <button
            type="button"
            className={PRIMARY_BUTTON}
            disabled={busy || chosen.length === 0}
            onClick={async () => {
              setBusy(true);
              setProblem(null);
              try {
                const missing = await onKeep(chosen);
                if (missing) setLost(missing);
                else onClose();
              } catch (error) {
                setProblem(messageOf(error));
              } finally {
                setBusy(false);
              }
            }}
          >
            {chosen.length === 0
              ? t("Keep questions")
              : tn(chosen.length, "Keep one question", "Keep {count} questions")}
          </button>
        </div>
      </div>
    </>
  );
}

function Card({
  found: { question, where, quote, note, picture },
  check,
  ticked,
  full,
  open,
  onTick,
  onOpen,
  onChange,
}: {
  found: FoundQuestion;
  /** What our engines say of it, when they mark it. */
  check: QuestionCheckResponse | undefined;
  ticked: boolean;
  /** No room for another. */
  full: boolean;
  open: boolean;
  onTick: (on: boolean) => void;
  onOpen: (open: boolean) => void;
  onChange: (question: FoundQuestion["question"]) => void;
}) {
  const { label, icon: Icon } = ASKED_KINDS[question.kind];
  const problem = questionProblem(question) ?? check?.problem ?? null;
  const right = rightAnswer(question);
  const title =
    question.kind === "blanks"
      ? [question.prompt, withGaps(question.text)].filter(Boolean).join("\n")
      : question.prompt;
  return (
    <li className={cn("found-card", ticked && "found-ticked")}>
      <div className="flex min-h-7 items-center gap-2 text-xs text-muted-foreground">
        <input
          type="checkbox"
          className="size-4 flex-none accent-[var(--primary-fill)]"
          aria-label={t("Keep this question")}
          checked={ticked}
          disabled={!ticked && full}
          onChange={(event) => onTick(event.target.checked)}
        />
        <Icon className="size-4 flex-none" aria-hidden />
        <span className="min-w-0 truncate">
          {quote || !where ? t(label) : `${t(label)} · ${where}`}
        </span>
        {picture && (
          <ImageIcon
            className="size-3.5 flex-none"
            role="img"
            aria-label={t("With a picture")}
          />
        )}
        <span className="flex-1" />
        <button
          type="button"
          className={cn(BUTTON, "flex items-center gap-1.5")}
          aria-expanded={open}
          onClick={() => onOpen(!open)}
        >
          {open ? (
            <Check className="size-3.5" aria-hidden />
          ) : (
            <Pencil className="size-3.5" aria-hidden />
          )}
          {open ? t("Done") : t("Edit")}
        </button>
      </div>
      {open ? (
        <div className="mt-2">
          <QuestionFields
            question={question}
            before={[]}
            check={check}
            picture={null}
            fresh={false}
            onChange={onChange}
          />
        </div>
      ) : (
        <>
          <p className="mt-1 font-medium whitespace-pre-wrap">
            <TextWithMath text={title} />
          </p>
          <WorkedOn question={question} />
          {right && (
            <p className="mt-0.5 text-muted-foreground">
              {question.kind === "order" || question.kind === "match" ? (
                <TextWithMath text={right} />
              ) : (
                <>
                  {t("Right:")} <TextWithMath text={right} />
                </>
              )}
            </p>
          )}
        </>
      )}
      {problem && (
        <p className="mt-1">
          <span className="quiz-unfinished">{problemText(problem, question.kind)}</span>
        </p>
      )}
      {note && <p className="mt-1 text-xs text-muted-foreground">{note}</p>}
      {quote && (
        <blockquote className="found-quote">
          <span>“{quote}”</span>
          <cite>{where}</cite>
        </blockquote>
      )}
    </li>
  );
}

/** A blanks text with a line for each gap. */
const withGaps = (text: string) => quizBlanks(text).parts.join("_____");

/** The formulas that a question of logic is about. Our engines work out its answer. */
function WorkedOn({ question }: { question: FoundQuestion["question"] }) {
  switch (question.kind) {
    case "table":
    case "proof":
    case "counterexample":
      break;
    default:
      return null;
  }
  const { premises, conclusion } = question;
  if (question.kind !== "table" || question.mode === "argument")
    return <Argument premises={premises.filter(Boolean)} conclusion={conclusion} />;
  const formulas =
    question.mode === "compare" ? [premises[0], conclusion] : [conclusion];
  return (
    <p className="sk-quiz-argument">
      {formulas.filter(Boolean).map((text) => (
        <Formula key={text} text={text!} />
      ))}
    </p>
  );
}
