import { taskProblem } from "@scholarkit/account-menu";
import { ServerError } from "@scholarkit/editor/lib/account";
import { formatNumber, t, tn } from "@scholarkit/i18n";
import type {
  WaypointQuizResponse,
  WaypointQuizSource,
  WaypointQuizSourceState,
  WaypointQuizSourcesRequest,
  WaypointQuizSourcesResponse,
  WaypointQuizTopic,
  QuizMasterAnswerRequest,
  QuizMasterAnswerResponse,
  QuizMasterAskRequest,
  QuizMasterAskResponse,
  QuizNoText,
} from "@scholarkit/contracts";
import { withoutDelimiters } from "@scholarkit/quiz";
import { lectureOf } from "@scholarkit/degree/audit";
import {
  addDays,
  daysBetween,
  mondayOf,
  type BinderRef,
  type Check,
  type Course,
  type Day,
  type Topic,
} from "@scholarkit/degree/year";

/**
 * Practice: our model (Plus and Pro) writes questions on a topic of a course in the degree,
 * from the lecture notes and readings the student picks, and the score becomes a check of
 * the topic in the course file, which Waypoint's Audit reads. The server reads the notes in
 * Cursive and the readings in Binder, and keeps only the questions it finds in them
 * (POST /api/primer/quiz/sources and /api/primer/quiz). Moved here from Waypoint's Quiz me.
 */

/** How many questions a quiz has. */
export const QUIZ_LENGTH = 5;

/** The source a quiz's check names. */
export const QUIZ_SOURCE = "Primer";

export interface QuizQuestion {
  question: string;
  /** Four choices. */
  choices: string[];
  /** The index of the right one. */
  answer: number;
  /** What the question tests, in a few words. */
  point: string;
  /** Why the right choice is right. */
  why: string;
  /** The passage it comes from: the source's place in the quiz's sources, its page and the words. */
  from?: { source: number; page: number | null; quote: string } | null;
}

/** A question with its choices in another order, so the right one isn't always first. */
export function shuffled(question: QuizQuestion, random = Math.random): QuizQuestion {
  const order = question.choices.map((_, index) => index);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return {
    ...question,
    choices: order.map((index) => question.choices[index]),
    answer: order.indexOf(question.answer),
  };
}

/** The check a finished quiz adds: its score, and what was missed. */
export function quizCheck(
  questions: QuizQuestion[],
  answers: number[],
  today: Day,
): Check {
  const missed = questions.filter((question, n) => answers[n] !== question.answer);
  const points = missed.map((question) => question.point).filter(Boolean);
  return {
    on: today,
    source: QUIZ_SOURCE,
    score: { done: questions.length - missed.length, total: questions.length },
    rating: null,
    note:
      points.length > 0
        ? t("Missed: {points}", { points: withoutDelimiters(points.join(", ")) })
        : "",
  };
}

/** The server, for Practice: signed in only. */
export interface QuizServer {
  quizSources(
    request: WaypointQuizSourcesRequest,
  ): Promise<WaypointQuizSourcesResponse>;
  quizMasterAnswer(request: QuizMasterAnswerRequest): Promise<QuizMasterAnswerResponse>;
  quizMasterAsk(request: QuizMasterAskRequest): Promise<QuizMasterAskResponse>;
}

/** The most sources the server looks at, and the most a quiz reads. */
export const MOST_CANDIDATES = 12;
export const MOST_PICKED = 8;

/** The topic as the server needs it: what it covers and where it went wrong before. */
export function quizTopic(course: Course, topic: Topic): WaypointQuizTopic {
  return {
    course: course.title.slice(0, 200),
    title: topic.title.slice(0, 200),
    lecture: topic.lecture.slice(0, 100),
    covers: topic.covers.slice(0, 2000),
    notes: topic.notes.slice(0, 8000),
    missed: topic.checks
      .filter((check) => check.note.trim())
      .slice(-4)
      .map((check) => `${check.source}: ${check.note.trim()}`.slice(0, 500)),
  };
}

/** What a quiz could read: the lecture's notes page, or a reading in Binder. */
export type QuizCandidate =
  | {
      kind: "notes";
      key: string;
      source: WaypointQuizSource & { kind: "notes" };
      /** What Waypoint calls it. */
      title: string;
      /** The lecture it is the notes of. */
      lecture: string;
      /** Ticked to start with: our pick. */
      picked: boolean;
    }
  | {
      kind: "reading";
      key: string;
      source: WaypointQuizSource & { kind: "reading" };
      title: string;
      picked: boolean;
      binder: BinderRef;
    };

/**
 * What a quiz on a topic could read, our pick ticked: the notes page of the topic's
 * lecture, and the course's readings in Binder, those of the lecture's week ticked (or,
 * with no lecture, those for the same exam), the rest nearest the lecture first.
 */
export function quizCandidates(course: Course, topic: Topic): QuizCandidate[] {
  const lecture = lectureOf(course, topic)?.item ?? null;
  const found: QuizCandidate[] = [];
  if (lecture && course.notes && lecture.page)
    found.push({
      kind: "notes",
      key: `notes:${lecture.page.id}`,
      source: {
        kind: "notes",
        project: course.notes,
        page: lecture.page.id,
        path: lecture.page.path,
      },
      title: t("Your notes on {lecture}", { lecture: lecture.title }),
      lecture: lecture.title,
      picked: true,
    });
  const monday = lecture ? mondayOf(lecture.on) : null;
  const readings = course.items
    .filter((item) => item.kind === "reading" && item.binder)
    .map((item) => ({
      item,
      picked:
        monday !== null
          ? item.on >= monday && item.on <= addDays(monday, 6)
          : !!topic.for.trim() && item.for === topic.for,
      distance: lecture ? Math.abs(daysBetween(lecture.on, item.on)) : 0,
    }))
    .sort((a, b) => Number(b.picked) - Number(a.picked) || a.distance - b.distance);
  for (const { item, picked } of readings) {
    const ref = item.binder!;
    found.push({
      kind: "reading",
      key: `reading:${ref.binder}/${ref.item}`,
      source: { kind: "reading", binder: ref.binder, item: ref.item, path: ref.path },
      title: item.title,
      picked,
      binder: ref,
    });
  }
  return found.slice(0, MOST_CANDIDATES);
}

/** Why a reading has no text, for the person. */
function noTextReason(reason: QuizNoText): string {
  switch (reason) {
    case "no file":
      return t("no PDF or notes to read: add them in Binder");
    case "no text":
      return t("no text yet: run Recognize the text in Binder");
    case "locked":
      return t("the PDF is locked");
    case "broken":
      return t("the file can't be read");
    case "too large":
      return t("the file is too large to read");
    default:
      return t("its file can't be reached right now");
  }
}

/** The line under a source: where it is and what a quiz would read of it. */
export function sourceLine(
  candidate: QuizCandidate,
  state: WaypointQuizSourceState | undefined,
  topic: Topic,
): string {
  const app = candidate.kind === "notes" ? "Cursive" : "Binder";
  if (!state) return app;
  switch (state.state) {
    case "missing":
      return [
        app,
        candidate.kind === "notes"
          ? t("the page is gone, or you can't open it")
          : t("the item is gone, or you can't open it"),
      ].join(" · ");
    case "no_text":
      return [app, noTextReason(state.reason)].join(" · ");
    case "nothing_on_topic":
      return [app, t("nothing on this topic")].join(" · ");
    case "ready": {
      const words = tn(state.words, "{count} word", "{count} words", {
        count: formatNumber(state.words),
      });
      if (state.part === "section")
        return [
          app,
          t("the part under “{heading}”", { heading: topic.title }),
          words,
        ].join(" · ");
      if (state.part === "page") return [app, t("the whole page"), words].join(" · ");
      const passages = tn(
        state.passages,
        "{count} passage on this topic",
        "{count} passages on this topic",
      );
      const pages = !state.pages
        ? null
        : state.pages.first === state.pages.last
          ? t("page {page}", { page: state.pages.first })
          : t("pages {first} to {last}", state.pages);
      return [app, pages ? `${passages}, ${pages}` : passages].join(" · ");
    }
  }
}

/** Where a question comes from, in a few words: "Field (2018), page 312". */
export function fromLabel(title: string, page: number | null): string {
  // "Field (2018), chapter 8.3: Assumptions of the linear model" is "Field (2018), chapter 8.3".
  const short = title.split(/:\s/)[0].trim();
  const source = short.length >= 8 ? short : title;
  return page === null ? source : t("{source}, page {page}", { source, page });
}

/** The questions of the server's quiz, their choices shuffled. */
export const quizQuestions = (answer: WaypointQuizResponse): QuizQuestion[] =>
  answer.questions.map((question) => shuffled(question));

/** The code of a refusal: the server's own, or that of a task in the background. */
const codeOf = (error: unknown): string | null => {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === "string" ? code : null;
};

/** Whether a quiz failed because the plan has no Practice: Free. */
export const quizNeedsPlan = (error: unknown) => codeOf(error) === "plus_needed";

/** Why a quiz couldn't be written, for the person. */
export function quizProblem(error: unknown): string {
  if (error instanceof ServerError && error.status === 401)
    return t("Sign in to your Scholarkit account to practice.");
  switch (codeOf(error)) {
    case "plus_needed":
      return t("Practice comes with Plus and Pro.");
    case "assistant_used_up":
      return t(
        "You've used this month's AI credits. You get new ones on the 1st, or buy extra credits to keep going.",
      );
    case "rate_limited":
      return t("Too many quizzes at once. Wait a moment.");
    case "too_many_tasks":
      return taskProblem({ problem: error as { code: string; message: string } });
    case "unreadable_answer":
      return t("The assistant's quiz couldn't be read. Try again.");
    case "offline":
      return t("The server can't be reached. Check your connection.");
    case "quiz_expired":
      return t("This quiz has run out of time. Start a new one.");
    case "quiz_broken":
      return t("This quiz can't be read any more. Start a new one.");
    case "asks_used_up":
      return t("That's all the questions about this one. Go on to the next.");
    case "assistant_off":
    case "model_unavailable":
      return t("The assistant isn't available right now. Try again later.");
    default:
      return t("The assistant stopped. Try again.");
  }
}

/** Whether a quiz failed because this month's AI credits are used: extra credits, or Pro on Plus. */
export const quizUsedUp = (error: unknown) => codeOf(error) === "assistant_used_up";
