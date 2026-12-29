import type { TaskRequest } from "@scholarkit/account-menu";
import type { WaypointQuizResponse } from "@scholarkit/contracts";
import { currentLanguage, t } from "@scholarkit/i18n";
import type { Course, Topic } from "@scholarkit/degree/year";
import { MOST_PICKED, quizCandidates, quizTopic, type QuizCandidate } from "./quiz";
import type { FoundCard } from "./sources";

/**
 * Draft cards from my notes (Plus and Pro): Practice's quick check writes questions on a topic
 * from the lecture's notes and the readings Primer picks for it, with the passage each rests on.
 * Each question becomes a card to check: the question on the front, the right answer and why on
 * the back, the passage as its source.
 */
export function cardsTask(deck: string, course: Course, topic: Topic): TaskRequest {
  const sources = quizCandidates(course, topic)
    .filter((one) => one.picked)
    .slice(0, MOST_PICKED);
  return {
    app: "primer",
    kind: "cards",
    name: topic.title.slice(0, 300),
    place: { path: `cards/${deck}` },
    data: { deck, topic: topic.title, sources } satisfies CardsWork,
    work: {
      kind: "route",
      route: "/api/primer/quiz",
      body: {
        topic: quizTopic(course, topic),
        language: currentLanguage(),
        sources: sources.map((one) => one.source),
      },
    },
  };
}

/** What the cards' task keeps. */
export interface CardsWork {
  deck: string;
  topic: string;
  sources: QuizCandidate[];
}

/** The questions of a quick check as cards: drafted ones, or those kept from a practice. */
export function cardsOf(
  quiz: {
    questions: Array<
      Omit<WaypointQuizResponse["questions"][number], "from"> & {
        from?: WaypointQuizResponse["questions"][number]["from"];
      }
    >;
  },
  sources: QuizCandidate[],
  topic: string,
  kind: "drafted" | "practice" = "drafted",
): FoundCard[] {
  return quiz.questions.map((question, n) => {
    const from = question.from ? sources[question.from.source] : undefined;
    const answer = question.choices[question.answer] ?? "";
    return {
      key: `drafted:${n}`,
      where: from?.title ?? topic,
      card: {
        front: question.question,
        back: [answer, question.why].filter((part) => part.trim()).join("\n\n"),
        topic,
        source: {
          kind,
          label: from
            ? [
                from.title,
                question.from?.page ? t("p. {page}", { page: question.from.page }) : "",
              ]
                .filter(Boolean)
                .join(", ")
            : "",
          quote: question.from?.quote.slice(0, 2000) ?? "",
          link: from ? linkOf(from) : null,
        },
      },
    };
  });
}

/** Where a source is, for Open from the card. */
export function linkOf(source: QuizCandidate) {
  return source.kind === "reading"
    ? {
        app: "binder" as const,
        project: source.binder.binder,
        file: source.binder.path,
        page: null,
      }
    : source.source.path
      ? {
          app: "cursive" as const,
          project: source.source.project,
          file: source.source.path,
          page: null,
        }
      : null;
}
