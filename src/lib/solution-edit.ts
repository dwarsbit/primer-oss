/**
 * What a teacher can ask about a formula in a worked solution, by what is in it: an equation is
 * solved for one of its letters, a formula is worked out, rewritten or differentiated.
 */

import type { SolutionGoal, TeacherQuestion } from "@scholarkit/contracts";
import { t } from "@scholarkit/i18n";

type Solution = Extract<TeacherQuestion, { kind: "solution" }>;

/** What students do, with the letter they solve for. */
export type Task = Pick<Solution, "goal" | "name">;

const RELATION = /[=<>]|\\(?:le|ge|lt|gt|leq|geq)(?![a-z])/;
/** f(x) = …, which is a formula with a name rather than something to solve. */
const NAMED = /^\s*[a-zA-Z]\s*(?:\\left)?\([a-zA-Z](?:\\right)?\)\s*=/;
const GREEK =
  /\\(?:alpha|beta|gamma|delta|epsilon|theta|lambda|mu|rho|sigma|tau|phi|omega)(?![a-z])/g;

/** The letters in a formula that can be solved for, x first. */
export function lettersIn(latex: string): string[] {
  const plain = latex
    // The words in a formula, and the names of its functions, aren't letters.
    .replace(/\\(?:text|operatorname|mathrm)\s*\{[^{}]*\}/g, " ")
    .replace(/\\begin\{[^{}]*\}|\\end\{[^{}]*\}/g, " ");
  const greek = plain.match(GREEK) ?? [];
  const latin =
    plain
      .replace(/\\[a-zA-Z]+/g, " ")
      .match(/[a-zA-Z](?:_(?:[a-zA-Z0-9]|\{[a-zA-Z0-9]+\}))?/g) ?? [];
  return [...new Set([...latin, ...greek])]
    .filter((one) => one !== "e")
    .sort((a, b) => Number(b === "x") - Number(a === "x"));
}

/** Whether it is several equations: with a line or a comma between them. */
export const isSystem = (latex: string): boolean =>
  latex
    .replace(/\\(?:begin|end)\{(?:cases|aligned|array)\}/g, " ")
    .split(/\\\\|[,;]/)
    .filter((part) => RELATION.test(part)).length > 1;

/** What can be done with a formula. */
export function tasksFor(from: string): Task[] {
  const solve = (name: string): Task => ({ goal: "solve", name });
  const plain = (goal: SolutionGoal): Task => ({ goal, name: "" });
  if (isSystem(from)) return [solve("")];
  const rewrites = (["calculate", "simplify", "expand", "factor"] as const).map(plain);
  const calculus = (["derive", "integrate"] as const).map(plain);
  if (!from.trim()) return [solve("x"), ...rewrites, ...calculus];
  if (NAMED.test(from)) return calculus;
  return RELATION.test(from) ? lettersIn(from).map(solve) : [...rewrites, ...calculus];
}

/** What a task is called; its letter is a formula, so it is shown as it is typed. */
export function taskLabel({ goal, name }: Task): string {
  switch (goal) {
    case "solve":
      return name
        ? t("Solve for {name}", { name: name.replace(/^\\/, "") })
        : t("Find every value");
    case "calculate":
      return t("Work it out");
    case "simplify":
      return t("Simplify");
    case "expand":
      return t("Write without brackets");
    case "factor":
      return t("Write as a product");
    case "derive":
      return t("Find the derivative");
    case "integrate":
      return t("Find the integral");
  }
}

export const taskKey = ({ goal, name }: Task): string => `${goal}:${name}`;

/**
 * The question with another formula to start from. What students do goes along as far as it fits:
 * a letter that isn't there any more becomes one that is. The numbers of other students are made
 * again.
 */
export function startFrom(question: Solution, from: string): Solution {
  const tasks = tasksFor(from);
  const same = tasks.some((one) => taskKey(one) === taskKey(question));
  const other =
    question.goal === "solve" ? tasks.find(({ goal }) => goal === "solve") : undefined;
  return withNumbers({
    ...question,
    from,
    ...(!same && other ? { goal: other.goal, name: other.name } : {}),
  });
}

/** Whether each student gets their own numbers. */
export const hasNumbers = ({ versions }: Solution): boolean => versions.from !== "";

/** The question whose other numbers still have to be made, when students get their own. */
export const withNumbers = (question: Solution): Solution =>
  hasNumbers(question)
    ? { ...question, versions: { from: question.from || " ", to: [] } }
    : question;

/** Whether the question's text has a formula with numbers that stays the same for everyone. */
export function keepsNumbers(prompt: string, from: string): boolean {
  const bare = (text: string) => text.replace(/\s+/g, "");
  return [...prompt.matchAll(/\$([^$\n]+)\$/g)].some(
    ([, latex]) =>
      /\d/.test(latex!) &&
      /[a-zA-Z=]/.test(latex!) &&
      !bare(latex!).includes(bare(from)),
  );
}
