import {
  covers,
  lectureRange,
  nextExam,
  topicsFor,
  weakSpots,
  type WeakSpot,
} from "@scholarkit/degree/audit";
import {
  addDays,
  daysBetween,
  type Course,
  type Day,
  type Deadline,
  type Topic,
} from "@scholarkit/degree/year";
import { QUIZ_SOURCE } from "./quiz";

/** How far ahead Today looks for exams to practice for. */
export const AHEAD_DAYS = 28;

/** An exam still to come, with its course and the topics it covers. */
export interface ComingExam {
  course: Course;
  exam: Deadline;
  topics: Topic[];
  /** The lectures the topics were taught in, lowest and highest. */
  lectures: { from: number; to: number } | null;
}

/** Every exam not handed in, today or later, the soonest first. */
export function comingExams(courses: Course[], today: Day): ComingExam[] {
  return courses
    .flatMap((course) =>
      course.deadlines
        .filter(
          (deadline) =>
            deadline.kind === "exam" &&
            deadline.status !== "handed-in" &&
            deadline.due >= today,
        )
        .map((exam) => {
          const topics = course.topics.filter((topic) => covers(exam, topic));
          return { course, exam, topics, lectures: lectureRange(topics) };
        }),
    )
    .sort(
      (a, b) =>
        a.exam.due.localeCompare(b.exam.due) ||
        a.course.title.localeCompare(b.course.title),
    );
}

/** The exam to rehearse: the soonest within the coming weeks that covers a topic. */
export function examToRehearse(courses: Course[], today: Day): ComingExam | null {
  return (
    comingExams(courses, today).find(
      (one) => one.topics.length > 0 && daysBetween(today, one.exam.due) <= AHEAD_DAYS,
    ) ?? null
  );
}

/** The weak spots before the exams of the coming weeks, as Waypoint's Audit finds them. */
export const spotsFor = (courses: Course[], today: Day): WeakSpot[] =>
  weakSpots(courses, today, AHEAD_DAYS);

/** How many weak spots each course has before its next exam, by the course's path. */
export function spotsByCourse(spots: WeakSpot[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const spot of spots)
    counts.set(spot.course.path, (counts.get(spot.course.path) ?? 0) + 1);
  return counts;
}

/** How many times topics were practiced in the last `days` days: the checks Primer wrote. */
export function practicedTopics(courses: Course[], today: Day, days = 7): number {
  const from = addDays(today, -(days - 1));
  let count = 0;
  for (const course of courses)
    for (const topic of course.topics)
      for (const check of topic.checks)
        if (check.source === QUIZ_SOURCE && check.on >= from && check.on <= today)
          count++;
  return count;
}

/** The course's next exam and the topics it covers first, then the rest. */
export function courseTopics(course: Course, today: Day) {
  const exam = nextExam(course, today);
  return { exam, ...topicsFor(course, exam) };
}
