import { useEffect, useRef, useState } from "react";
import { Check, Dices, LoaderCircle, Pencil } from "lucide-react";
import {
  SOLUTION_MOST,
  type QuestionCheckResponse,
  type TeacherQuestion,
} from "@scholarkit/contracts";
import { BUTTON, QUIET_BUTTON } from "@scholarkit/editor/components/Dialog";
import { Select } from "@scholarkit/editor/components/Select";
import { cn } from "@scholarkit/editor/lib/cn";
import { t, tn } from "@scholarkit/i18n";
import {
  MathField,
  MathKeys,
  partLetter,
  SolutionLines,
  solutionKeys,
  Tex,
  WorkedInput,
  withOr,
  wrongLine,
  type Field,
} from "@scholarkit/quiz";
import { server } from "@/lib/server";
import {
  hasNumbers,
  keepsNumbers,
  startFrom,
  taskKey,
  taskLabel,
  tasksFor,
  withNumbers,
} from "@/lib/solution-edit";
import { Checked, Pick, Toggle } from "./WorkedPick";

type Solution = Extract<TeacherQuestion, { kind: "solution" }>;

/** How long someone stops writing before we make other numbers. */
const WAIT_MS = 700;

/** A formula to write, with the keys for what is hard to type while it is written in. */
function FormulaBox({
  label,
  value,
  keys = false,
  onChange,
}: {
  label: string;
  value: string;
  keys?: boolean;
  onChange: (latex: string) => void;
}) {
  const field = useRef<Field | null>(null);
  return (
    <div className="sk-quiz-equation">
      <MathField
        value={value}
        onChange={(latex) => onChange(latex.slice(0, SOLUTION_MOST.latex))}
        label={label}
        onReady={(own) => {
          field.current = own;
        }}
      />
      {keys && <MathKeys keys={solutionKeys(value)} field={() => field.current} />}
    </div>
  );
}

/** What a teacher writes for a worked solution: the formula, and what students do with it. */
export default function SolutionFields({
  question,
  before,
  check,
  onChange,
}: {
  question: Solution;
  before: readonly TeacherQuestion[];
  check: QuestionCheckResponse | undefined;
  onChange: (question: TeacherQuestion) => void;
}) {
  const { from, answer, way, follows } = question;
  const [own, setOwn] = useState(way.length > 0);
  const tasks = tasksFor(from);
  const now = taskKey(question);
  // What is chosen stays to be seen when it doesn't fit the formula.
  const shown = tasks.some((one) => taskKey(one) === now)
    ? tasks
    : [{ goal: question.goal, name: question.name }, ...tasks];
  const earlier = before.flatMap((one, n) =>
    one.kind === "equation" ? [[one.id, partLetter(n)] as const] : [],
  );
  const key = check?.key?.kind === "solution" ? check.key : null;
  const mustWrite =
    answer !== "" ||
    check?.problem === "unsolved" ||
    check?.problem === "answer_differs";
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_12rem]">
        <div>
          <span className="quiz-label">{t("Students start from")}</span>
          <FormulaBox
            label={t("Students start from")}
            value={from}
            keys
            onChange={(latex) => {
              if (latex !== from) onChange(startFrom(question, latex));
            }}
          />
        </div>
        <div>
          <span className="quiz-label">{t("What they do")}</span>
          <Select
            className="h-[60px] w-full rounded-[10px] border bg-background px-3 text-[13px]"
            aria-label={t("What they do")}
            value={now}
            options={shown.map((one) => ({
              value: taskKey(one),
              label: taskLabel(one),
            }))}
            onChange={(next) => {
              const task = shown.find((one) => taskKey(one) === next);
              if (task) onChange(withNumbers({ ...question, ...task }));
            }}
          />
        </div>
      </div>
      {earlier.length > 0 && (
        <>
          <Pick
            label={t("Uses a formula from an earlier part")}
            value={follows ?? ""}
            options={[
              ["", t("No")],
              ...earlier.map(
                ([id, letter]) =>
                  [id, t("The formula of part {letter}", { letter })] as const,
              ),
            ]}
            onChange={(id) =>
              onChange(withNumbers({ ...question, follows: id || null }))
            }
          />
          {follows && (
            <p className="text-xs text-muted-foreground">
              {t(
                "Students see what they made there. If that was wrong, an answer that is right for it still counts, so they don't lose points twice.",
              )}
            </p>
          )}
        </>
      )}
      {from.trim() && (
        <Checked question={question} check={check}>
          {() =>
            key && (
              <div>
                <span className="quiz-label">
                  <Check className="size-3.5 text-success" aria-hidden />
                  {answer
                    ? t("Right answer. Other ways to write it count too.")
                    : t("Right answer, worked out for you")}
                </span>
                <div className="solution-answer">
                  <Tex latex={`\\displaystyle ${withOr(key.answer)}`} />
                </div>
              </div>
            )
          }
        </Checked>
      )}
      {mustWrite && (
        <div>
          <span className="quiz-label">
            {t("Your right answer. Leave it empty and we work it out where we can.")}
          </span>
          <FormulaBox
            label={t("Your right answer")}
            value={answer}
            onChange={(latex) => {
              if (latex !== answer) onChange({ ...question, answer: latex });
            }}
          />
        </div>
      )}
      {(key || own) && (
        <div>
          <span className="quiz-label">
            {t("One way to get there, for students to see afterwards")}
            <button
              type="button"
              className={cn(QUIET_BUTTON, "ml-auto flex items-center gap-1.5")}
              onClick={() => {
                setOwn(!own);
                onChange({
                  ...question,
                  // Starting from ours is less to write.
                  way: own ? [] : (key?.way ?? [""]).slice(0, SOLUTION_MOST.lines),
                });
              }}
            >
              {!own && <Pencil className="size-3.5" aria-hidden />}
              {own ? t("Use ours") : t("Write your own")}
            </button>
          </span>
          {own ? (
            <>
              <WorkedInput
                question={{
                  kind: "solution",
                  goal: question.goal,
                  name: question.name,
                  from,
                  steps: true,
                  follows: null,
                  uses: null,
                }}
                draft={{ kind: "solution", lines: way.length ? way : [""] }}
                onChange={(next) => {
                  if (next.kind === "solution")
                    onChange({
                      ...question,
                      way: next.lines.map((line) => line.slice(0, SOLUTION_MOST.latex)),
                    });
                }}
                found={
                  check?.way ? { followed: false, evidence: check.way } : undefined
                }
              />
              {check?.way &&
                wrongLine({ followed: false, evidence: check.way }) === null && (
                  <p className="mt-1.5 text-xs text-muted-foreground">
                    {t("Every line that we can check is right.")}
                  </p>
                )}
            </>
          ) : (
            key && <SolutionLines from={from} lines={key.way} />
          )}
          <p className="mt-1.5 text-xs text-muted-foreground">
            {t(
              "Any solution whose steps are right counts, also a shorter or a different one.",
            )}
          </p>
        </div>
      )}
      <div className="grid gap-3 border-t pt-3">
        <Toggle
          on={question.steps}
          label={t("They have to show their steps")}
          onChange={(steps) => onChange({ ...question, steps })}
        />
        <Numbers
          question={question}
          uses={before.find(({ id }) => id === follows)}
          check={check}
          onChange={onChange}
        />
      </div>
    </>
  );
}

/** The same formula with other numbers for each student, made by our engine. */
function Numbers({
  question,
  uses,
  check,
  onChange,
}: {
  question: Solution;
  /** The part whose formula it uses. */
  uses: TeacherQuestion | undefined;
  check: QuestionCheckResponse | undefined;
  onChange: (question: TeacherQuestion) => void;
}) {
  const { from, goal, name, versions } = question;
  const on = hasNumbers(question);
  const known = uses?.kind === "equation" && uses.latex ? [uses.latex] : [];
  const asked = JSON.stringify({ from, goal, name, known });
  /** The formula we made numbers for, and how that went when it gave none. */
  const [none, setNone] = useState<{ asked: string; failed: boolean } | null>(null);
  const [seen, setSeen] = useState(false);
  const latest = useRef({ question, onChange });
  useEffect(() => {
    latest.current = { question, onChange };
  });

  const waiting =
    on && from.trim() !== "" && !versions.to.length && none?.asked !== asked;
  const works = check !== undefined && check.problem === null;
  useEffect(() => {
    if (!waiting || !works) return;
    let current = true;
    const timer = setTimeout(async () => {
      try {
        const { to } = await server.ownNumbers(
          JSON.parse(asked) as Parameters<typeof server.ownNumbers>[0],
        );
        if (!current) return;
        if (!to.length) return setNone({ asked, failed: false });
        const { question: own, onChange: change } = latest.current;
        change({ ...own, versions: { from: own.from, to } });
      } catch {
        if (current) setNone({ asked, failed: true });
      }
    }, WAIT_MS);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [waiting, works, asked]);

  const some = check?.versions.slice(1) ?? [];
  return (
    <>
      <div className="flex min-h-8 flex-wrap items-center gap-2">
        <Toggle
          on={on}
          label={t("Each student gets their own numbers")}
          onChange={(next) => {
            setNone(null);
            onChange({
              ...question,
              versions: { from: next ? from || " " : "", to: [] },
            });
          }}
        />
        {on && versions.to.length > 0 && some.length > 0 && (
          <button
            type="button"
            className={cn(BUTTON, "ml-auto flex items-center gap-1.5")}
            aria-expanded={seen}
            onClick={() => setSeen(!seen)}
          >
            <Dices className="size-3.5" aria-hidden />
            {seen ? t("Hide them") : t("See some")}
          </button>
        )}
      </div>
      {on && versions.to.length > 0 && (
        <p className="text-xs text-muted-foreground">
          {tn(
            versions.to.length + 1,
            "There is {count} version. We work out the answer to each one.",
            "There are {count} versions. We work out the answer to each one.",
          )}
          {keepsNumbers(question.prompt, from) && (
            <span className="block text-warning">
              {t(
                "Your question has a formula that doesn't change with the numbers. Write it as students start from it, or leave it out.",
              )}
            </span>
          )}
        </p>
      )}
      {waiting && works && (
        <p
          className="flex items-center gap-1.5 text-xs text-muted-foreground"
          role="status"
        >
          <LoaderCircle className="size-3.5 animate-spin" aria-hidden />
          {t("Making other numbers…")}
        </p>
      )}
      {on && !versions.to.length && none?.asked === asked && (
        <p className="flex flex-wrap items-center gap-2 text-xs text-warning">
          {none.failed
            ? t("Something went wrong. Try again.")
            : t(
                "We found no other numbers with an answer that is as neat. Every student gets this formula.",
              )}
          {none.failed && (
            <button type="button" className={BUTTON} onClick={() => setNone(null)}>
              {t("Try again")}
            </button>
          )}
        </p>
      )}
      {on && seen && some.length > 0 && (
        <ul className="grid gap-2">
          {some.map(
            ({ key }, n) =>
              key.kind === "solution" && (
                <li
                  key={n}
                  className="flex flex-wrap items-center gap-x-6 gap-y-1 rounded-lg border px-3 py-2"
                >
                  <Tex latex={withOr(versions.to[n] ?? "")} />
                  <span className="text-muted-foreground">
                    <Tex latex={withOr(key.answer)} />
                  </span>
                </li>
              ),
          )}
        </ul>
      )}
    </>
  );
}
