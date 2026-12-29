import { useMemo, useState } from "react";
import {
  ArrowUpRight,
  BookOpen,
  Check as CheckIcon,
  FileText,
  Sparkles,
  X,
} from "lucide-react";
import type { WaypointQuizResponse } from "@scholarkit/contracts";
import { PRIMARY_BUTTON } from "@scholarkit/editor/components/Dialog";
import { cn } from "@scholarkit/editor/lib/cn";
import { t } from "@scholarkit/i18n";
import { TextWithMath } from "@scholarkit/quiz";
import type { Check, Day, Topic } from "@scholarkit/degree/year";
import { cardsOf } from "@/lib/draft";
import {
  fromLabel,
  quizCheck,
  quizQuestions,
  type QuizCandidate,
  type QuizQuestion,
} from "@/lib/quiz";
import { useOpenSource } from "@/lib/use-open-source";
import { KeepCard, type KeepCards } from "./KeepCard";

/** A quiz as it was written: its questions, and the sources their `from` counts in. */
interface Quiz {
  questions: QuizQuestion[];
  sources: QuizCandidate[];
  /** False when the material had too little on the topic and the topic alone was used. */
  fromMaterial: boolean;
}

/**
 * A quick check: a few multiple-choice questions, one at a time with why the answer is right and
 * the passage it comes from. The score is saved as a check of the topic.
 */
export function QuickCheck({
  written,
  sources,
  topic,
  today,
  onSave,
  onDone,
  onKeep,
  onClose,
}: {
  written: WaypointQuizResponse;
  sources: QuizCandidate[];
  topic: Topic;
  today: Day;
  onSave: (checks: Array<{ topic: string; check: Check }>) => void;
  /** The last question is answered. */
  onDone: () => void;
  onKeep?: KeepCards;
  onClose: () => void;
}) {
  const [quiz] = useState<Quiz>(() => ({
    questions: quizQuestions(written),
    sources,
    fromMaterial: written.fromMaterial,
  }));
  const [answers, setAnswers] = useState<number[]>([]);
  const at = answers.length;
  const count = quiz.questions.length;
  if (at === count)
    return (
      <Result
        quiz={quiz}
        answers={answers}
        topic={topic}
        onKeep={onKeep}
        onClose={onClose}
      />
    );
  return (
    <>
      {at === 0 && !quiz.fromMaterial && quiz.sources.length > 0 && (
        <p className="mb-3 rounded-md bg-muted px-3 py-2 text-muted-foreground">
          {t(
            "What you picked has too little on this topic, so these questions come from the topic's name and what it covers.",
          )}
        </p>
      )}
      <Question
        key={at}
        question={quiz.questions[at]}
        sources={quiz.sources}
        number={at + 1}
        count={count}
        last={at === count - 1}
        onNext={(answer) => {
          const next = [...answers, answer];
          setAnswers(next);
          if (next.length < count) return;
          onSave([{ topic: topic.id, check: quizCheck(quiz.questions, next, today) }]);
          onDone();
        }}
      />
    </>
  );
}

function Question({
  question,
  sources,
  number,
  count,
  last,
  onNext,
}: {
  question: QuizQuestion;
  sources: QuizCandidate[];
  number: number;
  count: number;
  last: boolean;
  onNext: (answer: number) => void;
}) {
  const [picked, setPicked] = useState<number | null>(null);
  const open = useOpenSource();
  const answered = picked !== null;
  const from = question.from ?? null;
  const source = from ? sources[from.source] : undefined;
  return (
    <div>
      <p className="text-xs text-muted-foreground">
        {t("Question {number} of {count}", { number, count })}
      </p>
      <p className="sk-quiz-prompt mt-1 font-medium">
        <TextWithMath text={question.question} />
      </p>
      <div
        role="radiogroup"
        aria-label={question.question}
        className="mt-3 flex flex-col gap-1.5"
      >
        {question.choices.map((choice, index) => {
          const right = answered && index === question.answer;
          const wrong = answered && index === picked && index !== question.answer;
          return (
            <button
              key={index}
              type="button"
              role="radio"
              aria-checked={picked === index}
              disabled={answered}
              onClick={() => setPicked(index)}
              className={cn(
                "flex min-h-9 items-center gap-2 rounded-md border bg-background px-3 py-1.5 text-left",
                !answered && "hover:bg-muted",
                right && "border-success bg-success/10",
                wrong && "border-destructive bg-destructive/10",
              )}
            >
              <span className="min-w-0 flex-1">
                <TextWithMath text={choice} />
              </span>
              {right && (
                <CheckIcon
                  className="size-4 flex-none text-success"
                  aria-label={t("Right")}
                />
              )}
              {wrong && (
                <X
                  className="size-4 flex-none text-destructive"
                  aria-label={t("Wrong")}
                />
              )}
            </button>
          );
        })}
      </div>
      {answered && question.why && (
        <p className="mt-3 text-muted-foreground" role="status">
          {picked === question.answer ? t("Right.") : t("Not quite.")}{" "}
          <TextWithMath text={question.why} />
        </p>
      )}
      {answered && from && source && (
        <figure className="mt-3 rounded-r-md border-l-2 border-[var(--tint)] bg-[var(--tint-soft)] px-3 py-2">
          <figcaption className="flex items-center gap-1.5 text-xs text-[var(--tint-foreground)]">
            {source.kind === "notes" ? (
              <FileText className="size-3.5 flex-none" aria-hidden />
            ) : (
              <BookOpen className="size-3.5 flex-none" aria-hidden />
            )}
            <span className="min-w-0 flex-1 truncate">
              {source.kind === "notes"
                ? t("From your notes on {lecture}", { lecture: source.lecture })
                : t("From {source}", { source: fromLabel(source.title, from.page) })}
            </span>
            <button
              type="button"
              className="inline-flex flex-none items-center gap-0.5 underline-offset-2 hover:underline"
              onClick={() => open(source)}
            >
              {source.kind === "notes" ? t("Open in Cursive") : t("Open in Binder")}
              <ArrowUpRight className="size-3" aria-hidden />
            </button>
          </figcaption>
          <blockquote className="mt-1 italic">“{from.quote}”</blockquote>
        </figure>
      )}
      <div className="mt-4 flex justify-end">
        <button
          type="button"
          className={PRIMARY_BUTTON}
          disabled={!answered}
          onClick={() => picked !== null && onNext(picked)}
        >
          {last ? t("See how it went") : t("Next question")}
        </button>
      </div>
    </div>
  );
}

/** How it went, and what to look at again. */
function Result({
  quiz,
  answers,
  topic,
  onKeep,
  onClose,
}: {
  quiz: Quiz;
  answers: number[];
  topic: Topic;
  onKeep?: KeepCards;
  onClose: () => void;
}) {
  const open = useOpenSource();
  const { questions } = quiz;
  const cards = useMemo(
    () => cardsOf(quiz, quiz.sources, topic.title, "practice"),
    [quiz, topic.title],
  );
  const right = questions.filter(
    (question, n) => answers[n] === question.answer,
  ).length;
  const missed = questions
    .map((question, n) => ({ question, card: cards[n].card }))
    .filter((_, n) => answers[n] !== questions[n].answer);
  return (
    <div>
      <p className="flex items-center gap-2 text-lg font-semibold">
        <Sparkles className="size-4 text-tint-foreground" aria-hidden />
        {t("{done} of {count} right", { done: right, count: questions.length })}
      </p>
      {missed.length > 0 && (
        <>
          <p className="mt-3 text-xs font-medium text-muted-foreground">
            {t("To look at again")}
          </p>
          <ul className="mt-1 list-disc pl-5">
            {missed.map(({ question, card }, n) => {
              const source = question.from ? quiz.sources[question.from.source] : null;
              return (
                <li key={n}>
                  <TextWithMath text={question.point || question.question} />
                  {source && question.from && (
                    <button
                      type="button"
                      className="ml-2 inline-flex items-center gap-0.5 text-[var(--tint-foreground)] underline underline-offset-2"
                      onClick={() => open(source)}
                    >
                      {source.kind === "notes"
                        ? t("your notes")
                        : fromLabel(source.title, question.from.page)}
                      <ArrowUpRight className="size-3" aria-hidden />
                    </button>
                  )}
                  {onKeep && <KeepCard card={card} onKeep={onKeep} />}
                </li>
              );
            })}
          </ul>
        </>
      )}
      <p className="mt-3 text-muted-foreground">
        {t("Saved as a check of {topic}.", { topic: topic.title })}
      </p>
      <div className="mt-4 flex justify-end">
        <button type="button" className={PRIMARY_BUTTON} onClick={onClose}>
          {t("Done")}
        </button>
      </div>
    </div>
  );
}
