import { msg, t } from "@scholarkit/i18n";
import { drillKinds, type DrillKind, type QuizVerdict } from "@scholarkit/contracts";
import { ServerError } from "@scholarkit/editor/lib/account";
import { nextLevel } from "./quiz-master";

/**
 * Drills: math, truth tables, proofs, automata, charts, tests and molecules made by code, as many as someone
 * wants. They cost no credits, and are on every plan (POST /api/primer/drills and /drills/answer).
 */

export type DrillLevel = 1 | 2 | 3;
export const DRILL_LEVELS: readonly DrillLevel[] = [1, 2, 3];

/** How many we ask for at once. */
export const DRILLS_AT_ONCE = 3;

/** The drills by what they are about (translate with `t()` where shown). */
export const DRILL_WORDS: Record<DrillKind, { title: string; text: string }> = {
  tables: {
    title: msg("Truth tables"),
    text: msg("Fill in a table and say what it shows."),
  },
  arguments: {
    title: msg("Arguments"),
    text: msg("Tell whether an argument is valid, or find a counterexample."),
  },
  proofs: {
    title: msg("Proofs"),
    text: msg("Derive a conclusion from its premises, line by line."),
  },
  automata: {
    title: msg("Draw an automaton"),
    text: msg("Turn a regular expression into an automaton."),
  },
  deterministic: {
    title: msg("Make it deterministic"),
    text: msg("Redraw an automaton with one way to go for each symbol."),
  },
  expressions: {
    title: msg("Regular expressions"),
    text: msg("Write an expression for the words an automaton accepts."),
  },
  words: {
    title: msg("Find a word"),
    text: msg("Find a word that an automaton or an expression accepts."),
  },
  equations: {
    title: msg("Equations"),
    text: msg("Solve an equation or an inequality, line by line."),
  },
  systems: {
    title: msg("Systems of equations"),
    text: msg("Find the values that fit two or three equations."),
  },
  derivatives: {
    title: msg("Derivatives"),
    text: msg("Use the product, quotient and chain rules."),
  },
  integrals: {
    title: msg("Integrals"),
    text: msg("Find an integral, or the area under a curve."),
  },
  matrices: {
    title: msg("Matrices"),
    text: msg("Multiply two matrices, or find a determinant or an inverse."),
  },
  reading: {
    title: msg("Read a chart"),
    text: msg("Read a value, a median or a quartile from a chart."),
  },
  charting: {
    title: msg("Make a chart"),
    text: msg("Choose the chart and the columns that answer a question."),
  },
  testing: {
    title: msg("Choose a test"),
    text: msg("Find the statistical test that answers a question about a table."),
  },
  products: {
    title: msg("Draw the product"),
    text: msg("Work out what a reaction gives, and draw it."),
  },
  stereocenters: {
    title: msg("Stereocenters"),
    text: msg("Find them in a molecule, and say which are R and S."),
  },
  mechanisms: {
    title: msg("Curved arrows"),
    text: msg("Show where the electrons go in a step of a reaction."),
  },
};

/** The drills as the page lists them. */
export const DRILL_GROUPS: ReadonlyArray<{ title: string; drills: DrillKind[] }> = [
  {
    title: msg("Math"),
    drills: ["equations", "systems", "derivatives", "integrals", "matrices"],
  },
  { title: msg("Logic"), drills: ["tables", "arguments", "proofs"] },
  {
    title: msg("Automata and languages"),
    drills: ["words", "automata", "expressions", "deterministic"],
  },
  { title: msg("Charts and tests"), drills: ["reading", "charting", "testing"] },
  { title: msg("Molecules"), drills: ["products", "stereocenters", "mechanisms"] },
];

export const isDrill = (text: string | null): text is DrillKind =>
  (drillKinds as readonly (string | null)[]).includes(text);

export const levelLabel = (level: DrillLevel): string =>
  ({ 1: t("Easier"), 2: t("Medium"), 3: t("Harder") })[level];

/** The answers in a row that move someone to another level. */
const IN_A_ROW = 3;

/**
 * The level someone could try next, or null to stay: harder after three right in a row at this
 * level, easier after three wrong.
 */
export function betterLevel(
  level: DrillLevel,
  verdicts: readonly QuizVerdict[],
): DrillLevel | null {
  const last = verdicts.slice(-IN_A_ROW);
  if (last.length < IN_A_ROW || last.some((one) => one !== last[0])) return null;
  const next = nextLevel(level, last[0]!) as DrillLevel;
  return next === level ? null : next;
}

/** Why a drill couldn't be made or marked, for the person. */
export function drillProblem(error: unknown): string {
  if (error instanceof ServerError)
    switch (error.code) {
      case "rate_limited":
        return t("Too many at once. Wait a moment.");
      case "quiz_expired":
      case "quiz_broken":
        return t("This exercise can't be marked any more. Take the next one.");
      case "offline":
        return t("The server can't be reached. Check your connection.");
      case "not_found":
        return t("There are no drills here yet.");
    }
  return t("Something went wrong. Try again.");
}
