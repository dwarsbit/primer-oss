import {
  questionsOf,
  type QuizDraftsResponse,
  type TeacherQuizContent,
  type WaypointQuizSource,
} from "@scholarkit/contracts";
import type { Course, Topic } from "@scholarkit/degree/year";
import { ServerError } from "@scholarkit/editor/lib/account";
import { t } from "@scholarkit/i18n";
import type { FoundQuestion } from "./import/found";
import { fromLabel, quizProblem } from "./quiz";

/** Something to draft questions from: a page of notes, or a reading. */
export interface DraftSource {
  key: string;
  source: WaypointQuizSource;
  title: string;
  /** Under the title: where it is, or why it can't be read. */
  detail: string;
  usable: boolean;
  /** Ticked to start with. */
  picked: boolean;
}

/** The drafts as questions to check, each with its passage and where that is. */
export const draftedQuestions = (
  { drafts }: QuizDraftsResponse,
  sources: DraftSource[],
): FoundQuestion[] =>
  drafts.map(({ question, from }, n) => ({
    key: `${n}`,
    question,
    where: fromLabel(sources[from.source]?.title ?? "", from.page),
    quote: from.quote,
  }));

/** What a quiz asks already, for the server to ask something else. */
export const askedIn = (content: TeacherQuizContent): string[] =>
  questionsOf(content.items)
    .map((question) =>
      [question.prompt, question.kind === "blanks" ? question.text : ""]
        .join(" ")
        .trim()
        .slice(0, 300),
    )
    .filter(Boolean)
    .slice(0, 100);

/** The course and topic a quiz is probably on: the topic it is named after, else the first. */
export function likelyTopic(
  courses: Course[],
  title: string,
): { course: Course; topic: Topic | null } | null {
  const named = title.trim().toLocaleLowerCase();
  for (const course of courses)
    for (const topic of course.topics)
      if (topic.title.trim().toLocaleLowerCase() === named) return { course, topic };
  const course =
    courses.find((one) => one.title.trim().toLocaleLowerCase() === named) ??
    courses.find((one) => one.topics.length) ??
    courses[0];
  return course ? { course, topic: course.topics[0] ?? null } : null;
}

/** Why questions couldn't be drafted, for the person. */
export function draftProblem(error: unknown): string {
  if (error instanceof ServerError)
    switch (error.code) {
      case "plus_needed":
        return t("Draft questions comes with Plus and Pro.");
      case "nothing_to_read":
        return t(
          "Nothing you picked has text on this topic. Pick something else, or change the topic.",
        );
      case "unreadable_answer":
        return t("The assistant's questions couldn't be read. Try again.");
      case "rate_limited":
        return t("Too many at once. Wait a moment.");
    }
  return quizProblem(error);
}
