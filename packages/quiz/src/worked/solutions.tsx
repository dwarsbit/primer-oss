import { SOLUTION_MOST, isWrongLine, type LineMark } from "@scholarkit/contracts";
import { t } from "@scholarkit/i18n";
import { Check, CircleDashed, Plus, X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import {
  focusOn,
  MathField,
  MathKeys,
  withOr,
  type Field,
  type Key,
} from "../questions/MathField";
import { Tex } from "../Tex";
import { lineNumber, lineWords } from "./solution-words";
import type { WorkProps } from "./Worked";

/** The keys for these steps: what the formula has and is hard to type. */
export function solutionKeys(from: string): Key[] {
  const matrix = /\\begin\{[bpv]?matrix\}/.test(from);
  const order = /[<>]|\\(?:le|ge|lt|gt)(?![a-z])|\\[lg]eq/.test(from);
  return [
    { insert: "\\frac{#@}{#?}", show: "\\frac{a}{b}", name: t("Fraction") },
    { insert: "#@^{#?}", show: "x^n", name: t("Power") },
    { insert: "\\sqrt{#0}", show: "\\sqrt{x}", name: t("Square root") },
    { insert: "\\pm", show: "\\pm", name: t("Plus or minus") },
    { insert: "\\lor", show: `\\text{${t("or")}}`, name: t("or") },
    { insert: "\\cdot", show: "\\cdot", name: t("Times") },
    { insert: "\\pi", show: "\\pi", name: t("Pi") },
    ...(matrix
      ? [
          {
            insert: "\\begin{pmatrix}#?&#?\\\\#?&#?\\end{pmatrix}",
            show: "(\\,\\cdot\\,)",
            name: t("Matrix"),
          },
        ]
      : []),
    ...(order
      ? [
          { insert: "\\le", show: "\\le", name: t("At most") },
          { insert: "\\ge", show: "\\ge", name: t("At least") },
        ]
      : []),
    { insert: "\\int #0\\,dx", show: "\\int", name: t("Integral") },
    {
      insert: "\\frac{d}{dx}\\left(#0\\right)",
      show: "\\frac{d}{dx}",
      name: t("Derivative"),
    },
    { insert: "\\infty", show: "\\infty", name: t("Infinity") },
  ];
}

function Sign({ mark }: { mark: LineMark }) {
  if (mark.is === "empty") return null;
  if (mark.is === "right" || mark.is === "noted")
    return <Check role="img" aria-label={t("Right")} />;
  if (isWrongLine(mark)) return <X role="img" aria-label={t("Not right")} />;
  return <CircleDashed role="img" aria-label={t("Not decided")} />;
}

function Line({
  number,
  mark,
  source,
  note,
  empty = false,
  children,
}: {
  number: number;
  mark?: LineMark;
  /** Where it comes from, such as "Given". */
  source?: string;
  note?: ReactNode;
  /** Still to be written. */
  empty?: boolean;
  children: ReactNode;
}) {
  const state = !mark
    ? undefined
    : isWrongLine(mark)
      ? "wrong"
      : mark.is === "unread" || mark.is === "unknown"
        ? "open"
        : "right";
  return (
    <li data-mark={state} data-empty={empty || undefined}>
      <div className="sk-quiz-line">
        <span className="sk-quiz-line-number">{number}</span>
        <span className="sk-quiz-line-formula">{children}</span>
        {source && <span className="sk-quiz-line-source">{source}</span>}
        {mark && <Sign mark={mark} />}
      </div>
      {note && <p className="sk-quiz-line-note">{note}</p>}
    </li>
  );
}

/** A formula in a line, as wide as it is: a long one scrolls. */
const Shown = ({ latex }: { latex: string }) => (
  <Tex latex={`\\displaystyle ${withOr(latex)}`} />
);

/** What it starts from and the steps from there, to read. */
export function SolutionLines({ from, lines }: { from: string; lines: string[] }) {
  return (
    <ol className="sk-quiz-lines">
      {[from, ...lines].map((latex, n) => (
        <Line key={n} number={n + 1}>
          <Shown latex={latex} />
        </Line>
      ))}
    </ol>
  );
}

/** A worked solution: a step on each line. Enter goes on to the next. */
export function SolutionWork({
  question,
  draft,
  onChange,
  disabled = false,
  found,
}: WorkProps<"solution">) {
  const { lines } = draft;
  const evidence = found?.evidence?.is === "solution" ? found.evidence : null;
  const fields = useRef<Array<Field | null>>([]);
  /** The line that gets the cursor once it is there. */
  const wanted = useRef<number | null>(null);
  const last = useRef<Field | null>(null);
  /** The first line that was wrong, to go back to when someone tries again. */
  const wrong = useRef(-1);

  const go = () => {
    const field = wanted.current === null ? null : fields.current[wanted.current];
    if (!field) return;
    wanted.current = null;
    focusOn(field);
  };
  useEffect(() => {
    // Marks that show while someone writes, as for a teacher, leave the cursor alone.
    if (evidence && disabled) wrong.current = evidence.lines.findIndex(isWrongLine);
    else if (wrong.current >= 0 && !disabled) {
      wanted.current = wrong.current;
      wrong.current = -1;
    }
    go();
  });

  const change = (next: string[]) => onChange({ kind: "solution", lines: next });
  const full = lines.length >= SOLUTION_MOST.lines;
  const add = (after: number, latex = lines[after] ?? "") => {
    const next = lines.map((line, n) => (n === after ? latex : line));
    if (next[after + 1] !== "" && !full) next.splice(after + 1, 0, "");
    wanted.current = after + 1;
    change(next);
    go();
  };
  const remove = (at: number) => {
    if (lines.length === 1) return;
    wanted.current = Math.max(0, at - 1);
    change(lines.filter((_, n) => n !== at));
  };

  /** Lines at the end that were never written don't show in what was handed in. */
  const written = lines.findLastIndex((line) => line.trim()) + 1;
  const shown = disabled ? lines.slice(0, written) : lines;
  return (
    <div className="sk-quiz-work sk-quiz-solution">
      <ol className="sk-quiz-lines">
        <Line number={1} source={t("Given")}>
          <Shown latex={question.from} />
        </Line>
        {shown.map((latex, n) => {
          const mark = evidence?.lines[n];
          return (
            <Line
              key={n}
              number={lineNumber(n)}
              mark={mark}
              source={mark?.is === "right" && mark.rounded ? t("Rounded") : undefined}
              note={mark && lineWords(mark, n)}
              empty={!latex.trim()}
            >
              {disabled ? (
                <Shown latex={latex} />
              ) : (
                <MathField
                  value={latex}
                  onChange={(next) =>
                    change(lines.map((line, at) => (at === n ? next : line)))
                  }
                  label={t("Line {number}", { number: lineNumber(n) })}
                  onEnter={(now) => {
                    if (now.trim()) add(n, now);
                  }}
                  onRemove={() => remove(n)}
                  onLeave={(way) => {
                    const next = fields.current[way === "up" ? n - 1 : n + 1];
                    if (next) focusOn(next);
                  }}
                  onFocus={(field) => {
                    last.current = field;
                  }}
                  onReady={(field) => {
                    // One that goes with the cursor in it can come back right away.
                    if (!field && fields.current[n] === document.activeElement)
                      wanted.current ??= n;
                    fields.current[n] = field;
                    if (field) go();
                  }}
                />
              )}
            </Line>
          );
        })}
      </ol>
      {!disabled && (
        <>
          <button
            type="button"
            className="sk-quiz-line-add"
            disabled={full}
            onClick={() => add(lines.length - 1)}
          >
            <Plus aria-hidden />
            <span data-typed>{t("Enter adds a line")}</span>
            <span data-tapped>{t("Add a line")}</span>
          </button>
          <MathKeys
            keys={solutionKeys(question.from)}
            field={() =>
              last.current?.isConnected
                ? last.current
                : (fields.current.findLast(Boolean) ?? null)
            }
          />
        </>
      )}
    </div>
  );
}
