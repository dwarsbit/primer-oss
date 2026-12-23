import type { CourseWork, QuizShare, QuizTopic } from "@scholarkit/contracts";
import { inYear, topicOf } from "@scholarkit/degree/class-work";
import {
  courseSpan,
  dayOf,
  weekOf,
  type Course,
  type Topic,
  type Year,
} from "@scholarkit/degree/year";
import { t } from "@scholarkit/i18n";
import type { YearCourse } from "./degree";
import { lectureLabel } from "./labels";

/** What a class has to do with a course in Waypoint: weeks and topics, and a student's quizzes. */

/**
 * The week a quiz belongs to: of the day it is due, else opens. Without a day in the course, what
 * its topic says, such as "Week 3" or "Lecture 5". Empty for neither.
 */
export function weekLabel(
  { due, opens, topic }: Pick<QuizShare, "due" | "opens" | "topic">,
  { year, course }: YearCourse,
): string {
  const moment = due ?? opens;
  if (moment) {
    const day = dayOf(new Date(moment));
    const span = courseSpan(course, year);
    if (span.starts <= day && day <= span.ends)
      return t("Week {number}", { number: weekOf(span, day) });
  }
  const lecture = topicOf(course, topic)?.lecture.trim();
  return lecture ? lectureLabel(lecture) : "";
}

/** A topic as a quiz keeps it: by its id in the template, which students' copies have too. */
export const quizTopicOf = (topic: Topic): QuizTopic => ({
  id: topic.template?.id ?? "",
  title: topic.title,
});

/** A teacher's quizzes in a student's course: by the topic they are about, and the rest. */
export function workByTopic(course: Course, year: Year, work: CourseWork[]) {
  const byTopic = new Map<string, CourseWork[]>();
  const rest: CourseWork[] = [];
  for (const one of work) {
    if (!inYear(one, year)) continue;
    const topic = topicOf(course, one.topic);
    if (topic) byTopic.set(topic.id, [...(byTopic.get(topic.id) ?? []), one]);
    else rest.push(one);
  }
  return { byTopic, rest };
}
