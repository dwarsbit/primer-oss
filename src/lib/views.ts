/**
 * Primer's addresses: Today at /, Review at /review (?deck=<id> for one deck), the cards at
 * /cards?deck=<id>, the exams at /exams, the drills at /drills (?drill=<kind>&level=<1|2|3>), a course at /courses?course=<path>, and
 * Practice on a topic at /practice?course=<path>&topic=<id>&style=<practice|exam|quick>, with
 * &quiz=<id> for one that is being written or ready. Waypoint's
 * Practice in Primer links to Practice for a topic, with `degree=<id>` for the degree to open, so
 * its fields are search parameters that a course's path can be in whole.
 *
 * What a student missed in a teacher's quiz, to keep as cards, is at /keep?try=<id>: the quiz's own
 * page links there.
 *
 * On the Create side: the quizzes at /quizzes, one at /quizzes/<id>, as students see it at
 * /quizzes/<id>/try, how they did at /quizzes/<id>/results (?share=<id> for one class, &by=student
 * for each student, &student=<id> for the answers of one), and a class at /classes/<id>, with its
 * students at /classes/<id>/students. The assignments are at /assignments, one at
 * /assignments/<id> and as students see it at /assignments/<id>/try; what waits for a grade is at
 * /to-grade, and what one class handed in at /to-grade/<share>?student=<id>.
 */

import type { DrillKind } from "@scholarkit/contracts";
import { isDrill, type DrillLevel } from "./drills";
import type { QuizStyle } from "./quiz-master";

export type View =
  | { kind: "today" }
  | { kind: "review"; deck: string | null }
  | { kind: "cards"; deck: string | null }
  | { kind: "exams" }
  | { kind: "drills"; drill: DrillKind | null; level: DrillLevel }
  | { kind: "course"; course: string }
  | {
      kind: "practice";
      course: string;
      topic: string;
      style: QuizStyle;
      /** The quiz, by the task that writes it; without one, the page to start one. */
      quiz?: string;
    }
  | { kind: "quizzes" }
  | { kind: "quiz"; quiz: string; page: "write" | "try" }
  | {
      kind: "quiz";
      quiz: string;
      page: "results";
      share: string | null;
      /** How each student did, in place of the totals. */
      by?: "student";
      /** The answers of one student, on the share. */
      student?: string;
    }
  | { kind: "class"; class: string; page?: "students" }
  | { kind: "assignments" }
  | { kind: "assignment"; assignment: string; page: "write" | "try" }
  | { kind: "to-grade" }
  | { kind: "grading"; share: string; student: string | null }
  | { kind: "keep"; attempt: string };

/** Practice is where someone learns, Create where they write and grade for their students. */
export type Side = "practice" | "create";

const CREATE: ReadonlySet<View["kind"]> = new Set([
  "quizzes",
  "quiz",
  "class",
  "assignments",
  "assignment",
  "to-grade",
  "grading",
]);
export const sideOf = (view: View): Side =>
  CREATE.has(view.kind) ? "create" : "practice";

const STYLES: readonly QuizStyle[] = ["practice", "exam", "quick"];

export function viewOf(path: string, search = ""): View {
  const query = new URLSearchParams(search);
  const course = query.get("course") ?? "";
  const first = path.split("/")[1] ?? "";
  if (first === "quizzes") {
    const [, , quiz, page] = path.split("/");
    if (!quiz) return { kind: "quizzes" };
    return page === "results"
      ? {
          kind: "quiz",
          quiz: decoded(quiz),
          page,
          share: query.get("share") || null,
          ...(query.get("by") === "student" ? { by: "student" as const } : {}),
          ...(query.get("share") && query.get("student")
            ? { by: "student" as const, student: query.get("student")! }
            : {}),
        }
      : { kind: "quiz", quiz: decoded(quiz), page: page === "try" ? page : "write" };
  }
  if (first === "classes") {
    const [, , id, page] = path.split("/");
    if (!id) return { kind: "quizzes" };
    return page === "students"
      ? { kind: "class", class: decoded(id), page }
      : { kind: "class", class: decoded(id) };
  }
  if (first === "assignments") {
    const [, , id, page] = path.split("/");
    return id
      ? {
          kind: "assignment",
          assignment: decoded(id),
          page: page === "try" ? page : "write",
        }
      : { kind: "assignments" };
  }
  if (first === "to-grade") {
    const share = path.split("/")[2];
    return share
      ? {
          kind: "grading",
          share: decoded(share),
          student: query.get("student") || null,
        }
      : { kind: "to-grade" };
  }
  if (first === "keep" && query.get("try"))
    return { kind: "keep", attempt: query.get("try")! };
  if (first === "exams") return { kind: "exams" };
  if (first === "drills") {
    const drill = query.get("drill");
    const level = Number(query.get("level"));
    return {
      kind: "drills",
      drill: isDrill(drill) ? drill : null,
      level: level === 2 || level === 3 ? level : 1,
    };
  }
  if (first === "review") return { kind: "review", deck: query.get("deck") || null };
  if (first === "cards") return { kind: "cards", deck: query.get("deck") || null };
  if (first === "courses" && course) return { kind: "course", course };
  if (first === "practice" && course) {
    const style = query.get("style") as QuizStyle | null;
    return {
      kind: "practice",
      course,
      topic: query.get("topic") ?? "",
      style: style && STYLES.includes(style) ? style : "practice",
      ...(query.get("quiz") ? { quiz: query.get("quiz")! } : {}),
    };
  }
  return { kind: "today" };
}

/** A part of an address as it was before it was put in there; a broken one as it is. */
function decoded(part: string): string {
  try {
    return decodeURIComponent(part);
  } catch {
    return part;
  }
}

function resultsQuery({
  share,
  by,
  student,
}: Extract<View, { page: "results" }>): string {
  const query = new URLSearchParams({
    ...(share ? { share } : {}),
    ...(student ? { student } : by ? { by } : {}),
  }).toString();
  return query && `?${query}`;
}

export function pathOf(view: View): string {
  switch (view.kind) {
    case "exams":
      return "/exams";
    case "drills":
      return view.drill
        ? `/drills?${new URLSearchParams({
            drill: view.drill,
            level: String(view.level),
          }).toString()}`
        : "/drills";
    case "quizzes":
      return "/quizzes";
    case "quiz":
      return `/quizzes/${encodeURIComponent(view.quiz)}${
        view.page === "results"
          ? `/results${resultsQuery(view)}`
          : view.page === "try"
            ? "/try"
            : ""
      }`;
    case "class":
      return `/classes/${encodeURIComponent(view.class)}${view.page ? `/${view.page}` : ""}`;
    case "assignments":
      return "/assignments";
    case "assignment":
      return `/assignments/${encodeURIComponent(view.assignment)}${view.page === "try" ? "/try" : ""}`;
    case "to-grade":
      return "/to-grade";
    case "grading":
      return `/to-grade/${encodeURIComponent(view.share)}${
        view.student
          ? `?${new URLSearchParams({ student: view.student }).toString()}`
          : ""
      }`;
    case "keep":
      return `/keep?${new URLSearchParams({ try: view.attempt }).toString()}`;
    case "review":
    case "cards":
      return view.deck
        ? `/${view.kind}?${new URLSearchParams({ deck: view.deck }).toString()}`
        : `/${view.kind}`;
    case "course":
      return `/courses?${new URLSearchParams({ course: view.course }).toString()}`;
    case "practice":
      return `/practice?${new URLSearchParams({
        course: view.course,
        topic: view.topic,
        style: view.style,
        ...(view.quiz ? { quiz: view.quiz } : {}),
      }).toString()}`;
    default:
      return "/";
  }
}

export const subscribeToAddress = (listener: () => void) => {
  window.addEventListener("popstate", listener);
  return () => window.removeEventListener("popstate", listener);
};

/** The address as Primer reads it: its path and search. */
export const currentAddress = () => window.location.pathname + window.location.search;

export function go(view: View) {
  window.history.pushState(null, "", pathOf(view));
  window.dispatchEvent(new PopStateEvent("popstate"));
}

/** Goes to a view in place of this one, so Back skips it. */
export function replaceView(view: View) {
  window.history.replaceState(null, "", pathOf(view));
  window.dispatchEvent(new PopStateEvent("popstate"));
}
