import {
  isWrongLine,
  type AskedWork,
  type LineMark,
  type SolutionEvidence,
  type WorkedFound,
} from "@scholarkit/contracts";
import { formatNumber, t, tn } from "@scholarkit/i18n";
import { rich } from "@scholarkit/i18n/react";
import type { ReactNode } from "react";
import { withOr } from "../questions/MathField";
import { Tex } from "../Tex";

const tex = (latex: unknown) => <Tex latex={withOr(String(latex))} />;
const bold = (text: unknown) => <b>{String(text)}</b>;

/** What to do, for a drill: it comes without words. */
export function solutionPrompt({
  goal,
  name,
}: Extract<AskedWork, { kind: "solution" }>): string {
  switch (goal) {
    case "solve":
      return name
        ? t("Solve for {name}.", { name: `$${name}$` })
        : t("Find the values that fit every equation.");
    case "calculate":
      return t("Work it out.");
    case "simplify":
      return t("Simplify the formula.");
    case "expand":
      return t("Write the formula without brackets.");
    case "factor":
      return t("Write the formula as a product.");
    case "derive":
      return t("Find the derivative.");
    case "integrate":
      return t("Find the integral.");
  }
}

/** The number a line has where it is shown: line 1 is the one it starts from. */
export const lineNumber = (n: number) => n + 2;

function slipWords(mark: Extract<LineMark, { is: "loses" | "adds" }>): string | null {
  switch (mark.slip) {
    case "other-root":
      return t("What is squared can also be below 0, so there are two answers.");
    case "divided":
      return t("You divided by something that can be 0. Factor instead.");
    case "squared":
      return t("Squaring both sides can add answers. Check each one at the end.");
    case "sign":
      return t("A term that moves to the other side changes its sign.");
    case "turn":
      return t(
        "The sign turns around when you multiply or divide by something below 0.",
      );
    case null:
      return null;
  }
}

const value = (number: number | null) =>
  number === null ? "?" : formatNumber(number, { maximumSignificantDigits: 5 });

/** What is wrong with a line, or why it isn't marked. Null when there is nothing to say. */
export function lineWords(mark: LineMark, n: number): ReactNode {
  const line = lineNumber(n);
  const before = "from" in mark ? lineNumber(mark.from) : 1;
  switch (mark.is) {
    case "empty":
    case "right":
    case "noted":
      return null;
    case "unknown":
      return t("We couldn’t check this line. That doesn’t make it wrong.");
    case "unread":
      return t("We can’t read this line.");
    case "loses":
    case "adds": {
      const more = slipWords(mark);
      const values = { value: mark.value ?? "", before, line };
      return (
        <>
          {mark.is === "adds" ? (
            rich("<0>This line adds an answer.</0>", [bold])
          ) : mark.both ? (
            <b>{t("This line doesn’t follow.")}</b>
          ) : (
            rich("<0>This line loses an answer.</0>", [bold])
          )}{" "}
          {mark.value !== null &&
            (mark.is === "loses"
              ? rich(
                  "<0>{value}</0> fits line {before}, but not line {line}.",
                  [tex],
                  values,
                )
              : rich(
                  "<0>{value}</0> fits line {line}, but not line {before}.",
                  [tex],
                  values,
                ))}
          {more && <> {more}</>}
        </>
      );
    }
    case "extra":
      return mark.value === null
        ? t("One of these answers doesn’t fit line 1. Check each one there.")
        : rich("<0>{value}</0> doesn’t fit line 1. Check each answer there.", [tex], {
            value: mark.value,
          });
    case "differs": {
      const values = {
        at: mark.at ?? "",
        before,
        line,
        was: value(mark.before),
        is: value(mark.after),
      };
      const says = <b>{t("This line doesn’t follow.")}</b>;
      if (Array.isArray(mark.of))
        return (
          <>
            {says}{" "}
            {t("Look again at row {row}, column {column}.", {
              row: mark.of[0],
              column: mark.of[1],
            })}
          </>
        );
      if (mark.at === null)
        return (
          <>
            {says} {t("Line {before} gives {was}, and line {line} gives {is}.", values)}
          </>
        );
      return (
        <>
          {says}{" "}
          {mark.of === "slope"
            ? rich(
                "At <0>{at}</0> the slope is {was}, and line {line} has {is}.",
                [tex],
                values,
              )
            : rich(
                "At <0>{at}</0> line {before} gives {was}, and line {line} gives {is}.",
                [tex],
                values,
              )}
        </>
      );
    }
    case "size":
      return (
        <>
          <b>{t("This line doesn’t follow.")}</b>{" "}
          {t("The matrix has to be {rows} by {columns}.", {
            rows: mark.before[0],
            columns: mark.before[1],
          })}
        </>
      );
  }
}

/** Whether nobody can tell how it went: no line is wrong, and the answer can't be checked. */
export const isOpen = ({ reached, lines }: SolutionEvidence): boolean =>
  reached === null && !lines.some(isWrongLine);

/** The number of the first line with a mistake, to go back to, or null. */
export function wrongLine(found: WorkedFound | null | undefined): number | null {
  if (found?.evidence?.is !== "solution") return null;
  const n = found.evidence.lines.findIndex(isWrongLine);
  return n < 0 ? null : lineNumber(n);
}

/** How the solution went as a whole. The lines say what is with each of them. */
export function SolutionFound({ found }: { found: SolutionEvidence }) {
  const lines = found.lines.filter(({ is }) => is !== "empty");
  const right = lines.filter(({ is }) => is === "right" || is === "noted").length;
  const wrong = lines.some(isWrongLine);
  const says: string[] = [];
  if (wrong)
    says.push(
      tn(
        right,
        "{count} of {all} steps is right.",
        "{count} of {all} steps are right.",
        {
          all: lines.length,
        },
      ),
    );
  if (found.found && found.found.right < found.found.of)
    says.push(
      t("You found {right} of the {all} answers.", {
        right: found.found.right,
        all: found.found.of,
      }),
    );
  else if (found.reached === false && !wrong)
    says.push(
      right
        ? t("Your steps are right, but the last line isn’t the answer yet.")
        : t("There is no step yet that brings you closer to the answer."),
    );
  if (found.reached && !found.shown)
    says.push(t("Your answer is right. Show at least one step before it."));
  if (isOpen(found))
    says.push(
      t("We couldn’t tell whether you got to the answer. That doesn’t make it wrong."),
    );
  if (found.noConstant)
    says.push(t("It counts without + C, but the full answer has it."));
  return says.length ? <p>{says.join(" ")}</p> : null;
}
