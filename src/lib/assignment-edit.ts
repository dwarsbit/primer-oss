/** What the page of an assignment does to its criteria, and what it still needs, in words. */

import {
  assignmentProblems,
  CRITERION_MOST_POINTS,
  type AssignmentContent,
  type AssignmentCriterion,
  type AssignmentProblem,
} from "@scholarkit/contracts";
import { t } from "@scholarkit/i18n";
import { newId } from "./quiz-edit";

export const newCriterion = (): AssignmentCriterion => ({
  id: newId(),
  text: "",
  points: 1,
});

/** The content with one criterion changed; a criterion keeps its id, as points follow it. */
export const changeCriterion = (
  content: AssignmentContent,
  id: string,
  change: Partial<Omit<AssignmentCriterion, "id">>,
): AssignmentContent => ({
  ...content,
  criteria: content.criteria.map((one) =>
    one.id === id ? { ...one, ...change } : one,
  ),
});

/** The points in what was typed: a whole number, up to the most one criterion gives. */
export const readPoints = (typed: string): number =>
  Math.min(CRITERION_MOST_POINTS, Number(typed.replace(/\D/g, "").slice(0, 4)) || 0);

/** What an assignment still needs before a class can get it, or null. */
export function assignmentWaiting(content: AssignmentContent): string | null {
  const [first] = assignmentProblems(content);
  return first ? needText(first.problem) : null;
}

function needText(problem: AssignmentProblem): string {
  switch (problem) {
    case "no_text":
      return t("Write what to do first.");
    case "no_way":
      return t("Choose how students hand it in first.");
    case "no_criteria":
      return t("Add what you grade on first.");
    case "empty_criterion":
      return t("One of the things you grade on has no text yet.");
    case "no_points":
      return t("One of the things you grade on gives no points yet.");
  }
}
