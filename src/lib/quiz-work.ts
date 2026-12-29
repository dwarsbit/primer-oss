import type { TaskRequest, TaskResult } from "@scholarkit/account-menu";
import type { QuizKind } from "@scholarkit/contracts";
import type { Course, Topic } from "@scholarkit/degree/year";
import { currentLanguage } from "@scholarkit/i18n";
import { quizTopic, type QuizCandidate } from "./quiz";
import { markedWork, type QuizStyle } from "./quiz-master";

/**
 * A quiz our model writes in the background: what its task keeps next to the questions, as it was
 * when it started. Enough to ask it later, on another computer, also when the course has changed.
 */
export interface QuizWork {
  /** Where it was started: the course's path and the topic's id. */
  course: string;
  topic: string;
  style: QuizStyle;
  /** What it is called: the topic, or the exam it rehearses. */
  name: string;
  /** Its topics, and the material picked for each. */
  topics: Topic[];
  sources: QuizCandidate[][];
  /** The kinds of question, for Practice what I missed. */
  kinds: QuizKind[];
}

const KIND = { practice: "practice", exam: "exam", quick: "quick-check" } as const;

/** The task that writes a quiz. */
export function quizTask(
  degree: { id: string; name: string },
  course: Course,
  work: QuizWork,
): TaskRequest {
  const parts = work.topics.map((topic, n) => ({
    topic: quizTopic(course, topic),
    sources: work.sources[n].map((one) => one.source),
  }));
  return {
    app: "primer",
    kind: KIND[work.style],
    name: work.name.slice(0, 300),
    place: { project: degree.id },
    data: { ...work },
    work: {
      kind: "route",
      ...(work.style === "quick"
        ? {
            route: "/api/primer/quiz",
            body: { ...parts[0], language: currentLanguage() },
          }
        : {
            route: "/api/primer/quiz-master/plan",
            body: {
              style: work.style,
              parts,
              kinds: work.kinds,
              language: currentLanguage(),
              degree: degree.name.slice(0, 200),
              subject: course.subject ?? null,
              markedWork: markedWork(course),
            },
          }),
    },
  };
}

/** What a task was started with. */
export const quizWorkOf = ({ data }: Pick<TaskResult, "data">) =>
  data as unknown as QuizWork;

/** The answer of the route a task asked; null while it isn't in. */
export function writtenBy<Answer>({
  answers,
}: Pick<TaskResult, "answers">): Answer | null {
  const [answer] = answers;
  return answer && "body" in answer ? (answer.body as Answer) : null;
}
