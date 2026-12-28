import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowLeft,
  Braces,
  Grid2x2,
  LoaderCircle,
  Radical,
  Sigma,
  type LucideIcon,
} from "lucide-react";
import {
  isWorked,
  type DrillKind,
  type QuizMasterQuestion,
  type QuizMasterResult,
  type QuizVerdict,
} from "@scholarkit/contracts";
import {
  BUTTON,
  PRIMARY_BUTTON,
  QUIET_BUTTON,
} from "@scholarkit/editor/components/Dialog";
import { cn } from "@scholarkit/editor/lib/cn";
import { currentLanguage, t } from "@scholarkit/i18n";
import {
  AnswerInput,
  answerOf,
  emptyDraft,
  KINDS,
  Marks,
  type Draft,
} from "@scholarkit/quiz";
import {
  betterLevel,
  DRILL_GROUPS,
  DRILL_LEVELS,
  DRILL_WORDS,
  drillProblem,
  DRILLS_AT_ONCE,
  levelLabel,
  type DrillLevel,
} from "@/lib/drills";
import { server } from "@/lib/server";
import { go } from "@/lib/views";
import { againLabel, MasterQuestion } from "./MasterQuestion";

const ICONS: Record<DrillKind, LucideIcon> = {
  equations: Radical,
  systems: Braces,
  derivatives: Sigma,
  integrals: Sigma,
  matrices: Grid2x2,
  tables: KINDS.table.icon,
  arguments: KINDS.counterexample.icon,
  proofs: KINDS.proof.icon,
  automata: KINDS.automaton.icon,
  deterministic: KINDS.automaton.icon,
  expressions: KINDS.language.icon,
  words: KINDS.language.icon,
  reading: KINDS.reading.icon,
  charting: KINDS.chart.icon,
  testing: KINDS.test.icon,
  products: KINDS.molecule.icon,
  stereocenters: KINDS.stereo.icon,
  mechanisms: KINDS.mechanism.icon,
};

/** Drills: pick what to practice, and go on for as long as you want. On every plan. */
export function Drills({
  header,
  drill,
  level,
  on,
}: {
  header: (title: string, detail?: ReactNode, children?: ReactNode) => ReactNode;
  drill: DrillKind | null;
  level: DrillLevel;
  /** Whether this server has them; null while we ask it. */
  on: boolean | null;
}) {
  if (!drill || !on)
    return (
      <>
        {header(t("Drills"))}
        <div className="page-body">
          {on === false ? (
            <div className="page-column is-empty">
              <p className="page-empty text-[13px] text-muted-foreground">
                {t("There are no drills here yet.")}
              </p>
            </div>
          ) : on ? (
            <Pick />
          ) : null}
        </div>
      </>
    );
  return (
    <>
      {header(
        t(DRILL_WORDS[drill].title),
        undefined,
        <button
          type="button"
          className={cn(BUTTON, "flex items-center gap-1.5")}
          onClick={() => go({ kind: "drills", drill: null, level: 1 })}
        >
          <ArrowLeft className="size-3.5" aria-hidden />
          {t("All drills")}
        </button>,
      )}
      <div className="quiz practice-page text-[13px]">
        <Run drill={drill} level={level} />
      </div>
    </>
  );
}

function Pick() {
  return (
    <div className="page-column">
      <p className="text-[13px] text-muted-foreground">
        {t(
          "New exercises for as long as you want, checked right away. They use no AI credits.",
        )}
      </p>
      {DRILL_GROUPS.map((group) => (
        <section key={group.title} className="mt-5">
          <h2 className="text-[13px] font-semibold">{t(group.title)}</h2>
          <ul className="mt-2 divide-y rounded-xl border bg-card">
            {group.drills.map((drill) => {
              const Icon = ICONS[drill];
              const { title, text } = DRILL_WORDS[drill];
              return (
                <li
                  key={drill}
                  className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3"
                >
                  <span className="flex size-7 flex-none items-center justify-center rounded-md bg-muted text-muted-foreground">
                    <Icon className="size-3.5" aria-hidden />
                  </span>
                  <span className="min-w-40 flex-1">
                    <span className="block text-[13px] font-medium">{t(title)}</span>
                    <span className="block text-xs text-muted-foreground">
                      {t(text)}
                    </span>
                  </span>
                  <span className="flex gap-1.5">
                    {DRILL_LEVELS.map((level) => (
                      <button
                        key={level}
                        type="button"
                        className={BUTTON}
                        aria-label={t("{drill}: {level}", {
                          drill: t(title),
                          level: levelLabel(level),
                        })}
                        onClick={() => go({ kind: "drills", drill, level })}
                      >
                        {levelLabel(level)}
                      </button>
                    ))}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}

/** An exercise with the token that seals its answer. */
interface Waiting {
  token: string;
  question: QuizMasterQuestion;
}

/** One exercise after the other, the next ones made while this one is worked on. */
function Run({ drill, level }: { drill: DrillKind; level: DrillLevel }) {
  const [waiting, setWaiting] = useState<Waiting[]>([]);
  const [problem, setProblem] = useState<string | null>(null);
  const [verdicts, setVerdicts] = useState<QuizVerdict[]>([]);
  const [number, setNumber] = useState(1);
  const making = useRef(false);

  const more = useCallback(() => {
    if (making.current) return;
    making.current = true;
    server
      .drills({ drill, level, count: DRILLS_AT_ONCE, language: currentLanguage() })
      .then(
        ({ token, questions }) => {
          setProblem(null);
          setWaiting((now) => [
            ...now,
            ...questions.map((question) => ({ token, question })),
          ]);
        },
        (error: unknown) => setProblem(drillProblem(error)),
      )
      .finally(() => {
        making.current = false;
      });
  }, [drill, level]);
  useEffect(() => {
    if (waiting.length < 2) more();
  }, [waiting.length, more]);

  const now = waiting[0];
  const right = verdicts.filter((one) => one === "right").length;
  const better = betterLevel(level, verdicts);
  return (
    <>
      <div className="mb-3 flex items-center gap-2 text-xs text-muted-foreground">
        <span className="rounded-full bg-[var(--tint-soft)] px-2 py-0.5 font-medium text-[var(--tint-foreground)]">
          {levelLabel(level)}
        </span>
        {verdicts.length > 0 && (
          <span role="status">
            {t("{done} of {count} right", { done: right, count: verdicts.length })}
          </span>
        )}
      </div>
      {better && (
        <p className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-md bg-muted px-3 py-2">
          <span className="flex-1">
            {better > level
              ? t("Three right in a row. Try harder ones?")
              : t("These are hard. Try easier ones first?")}
          </span>
          <button
            type="button"
            className={BUTTON}
            onClick={() => go({ kind: "drills", drill, level: better })}
          >
            {levelLabel(better)}
          </button>
        </p>
      )}
      {now ? (
        <Exercise
          key={number}
          waiting={now}
          onMarked={(verdict) => setVerdicts((all) => [...all, verdict])}
          onNext={() => {
            setWaiting((all) => all.slice(1));
            setNumber((n) => n + 1);
          }}
        />
      ) : problem ? (
        <>
          <p className="py-4" role="alert">
            {problem}
          </p>
          <button type="button" className={PRIMARY_BUTTON} onClick={more}>
            {t("Try again")}
          </button>
        </>
      ) : (
        <p className="flex items-center gap-2 py-6 text-muted-foreground" role="status">
          <LoaderCircle className="size-4 animate-spin" aria-hidden />
          {t("Making exercises…")}
        </p>
      )}
    </>
  );
}

/** One exercise: try as often as you like, and see the answer when you want it. */
function Exercise({
  waiting: { token, question },
  onMarked,
  onNext,
}: {
  waiting: Waiting;
  /** How the first try went. */
  onMarked: (verdict: QuizVerdict) => void;
  onNext: () => void;
}) {
  const [draft, setDraft] = useState<Draft>(() => emptyDraft(question));
  const [result, setResult] = useState<QuizMasterResult | null>(null);
  const [first, setFirst] = useState(true);
  const [final, setFinal] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const answer = answerOf(draft);

  const check = async () => {
    if (!answer || busy) return;
    setBusy(true);
    setProblem(null);
    try {
      const { results } = await server.answerDrill({
        token,
        answers: [{ id: question.id, answer }],
      });
      const one = results[0];
      setResult(one);
      if (one.verdict === "right") setFinal(true);
      if (first) onMarked(one.verdict);
      setFirst(false);
    } catch (error) {
      setProblem(drillProblem(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <MasterQuestion question={question} parts={[]}>
      <AnswerInput
        question={question}
        draft={draft}
        onChange={setDraft}
        onEnter={() => void check()}
        disabled={busy || result !== null}
        result={result ?? undefined}
      />
      {result && isWorked(question) && (
        <Marks question={question} result={result} showAnswer={final} />
      )}
      {problem && (
        <p className="mt-3 text-destructive" role="alert">
          {problem}
        </p>
      )}
      <div className="mt-4 flex items-center justify-end gap-2">
        {!final && (
          <span className="flex-1">
            <button
              type="button"
              className={cn(QUIET_BUTTON, "-ml-3")}
              disabled={busy}
              onClick={onNext}
            >
              {t("Skip")}
            </button>
          </span>
        )}
        {!result && (
          <button
            type="button"
            className={cn(PRIMARY_BUTTON, "inline-flex items-center gap-1.5")}
            disabled={!answer || busy}
            onClick={() => void check()}
          >
            {busy && <LoaderCircle className="size-3.5 animate-spin" aria-hidden />}
            {t("Check")}
          </button>
        )}
        {result && !final && (
          <>
            <button type="button" className={BUTTON} onClick={() => setFinal(true)}>
              {t("Show the answer")}
            </button>
            <button
              type="button"
              className={PRIMARY_BUTTON}
              onClick={() => setResult(null)}
            >
              {againLabel(result)}
            </button>
          </>
        )}
        {final && (
          <button type="button" className={PRIMARY_BUTTON} autoFocus onClick={onNext}>
            {t("Next exercise")}
          </button>
        )}
      </div>
    </MasterQuestion>
  );
}
