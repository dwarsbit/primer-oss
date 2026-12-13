/**
 * Primer's addresses: Today at /, Review at /review (?deck=<id> for one deck), the cards at
 * /cards?deck=<id>, the exams at /exams, a course at /courses?course=<path>, and
 * Practice on a topic at /practice?course=<path>&topic=<id>&style=<practice|exam|quick>. Waypoint's
 * Practice in Primer links to Practice for a topic, with `degree=<id>` for the degree to open, so
 * its fields are search parameters that a course's path can be in whole.
 */

import type { QuizStyle } from "./quiz-master";

export type View =
  | { kind: "today" }
  | { kind: "review"; deck: string | null }
  | { kind: "cards"; deck: string | null }
  | { kind: "exams" }
  | { kind: "course"; course: string }
  | { kind: "practice"; course: string; topic: string; style: QuizStyle };

const STYLES: readonly QuizStyle[] = ["practice", "exam", "quick"];

export function viewOf(path: string, search = ""): View {
  const query = new URLSearchParams(search);
  const course = query.get("course") ?? "";
  const first = path.split("/")[1] ?? "";
  if (first === "exams") return { kind: "exams" };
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
    };
  }
  return { kind: "today" };
}

export function pathOf(view: View): string {
  switch (view.kind) {
    case "exams":
      return "/exams";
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
