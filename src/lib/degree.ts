import { useEffect, useMemo, useState } from "react";
import * as Y from "yjs";
import {
  coursesOf,
  currentYear,
  dayOf,
  readCourse,
  writeCourse,
  yearsOf,
  type Check,
  type Course,
  type Day,
  type Year,
} from "@scholarkit/degree/year";
import { messageOf } from "@scholarkit/editor/components/Dialog";
import { readPages, writeDocPage } from "@scholarkit/editor/lib/project-doc";
import { connectToServer, type Connect } from "@scholarkit/editor/lib/sync";

/**
 * A Waypoint degree as Primer opens it: the project's document, kept in step with the server
 * while the page is open, as Waypoint keeps it (apps/waypoint/src/lib/store.ts). Primer reads the
 * courses of the year that runs today, and writes one thing back: a check line under a topic's
 * `#### Checks`, as Waypoint writes a self-rating, so Waypoint's Audit counts it.
 */
export type OpenDegree =
  | { state: "loading" }
  | { state: "failed"; problem: string }
  | {
      state: "open";
      year: Year | null;
      courses: Course[];
      /** Adds checks to topics of a course, in the course file. */
      addChecks(course: string, checks: Array<{ topic: string; check: Check }>): void;
    };

/** The degree's files, by path, as they are now. */
function usePages(id: string | null, connect: Connect) {
  const [pages, setPages] = useState<Record<string, string> | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [doc, setDoc] = useState<Y.Doc | null>(null);

  useEffect(() => {
    if (!id) return;
    const opened = new Y.Doc();
    let connection: Awaited<ReturnType<Connect>> | null = null;
    let closed = false;
    const read = () => setPages(readPages(opened));
    opened.on("update", read);
    connect(id, opened).then(
      (made) => {
        if (closed) {
          made.close();
          return;
        }
        connection = made;
        setDoc(opened);
        read();
      },
      (error: unknown) => {
        if (!closed) setProblem(messageOf(error));
      },
    );
    return () => {
      closed = true;
      connection?.close();
      opened.destroy();
      setDoc(null);
      setPages(null);
      setProblem(null);
    };
  }, [id, connect]);

  return { pages, problem, doc };
}

/** A course with the year it is in. */
export type YearCourse = { year: Year; course: Course };

/** Every course of a study plan, the newest year first; for linking a class to one. */
export function useAllCourses(
  id: string | null,
  connect: Connect = connectToServer,
): { state: "loading" | "failed" | "open"; courses: YearCourse[] } {
  const { pages, problem, doc } = usePages(id, connect);
  return useMemo(() => {
    if (problem) return { state: "failed", courses: [] };
    if (!pages || !doc) return { state: "loading", courses: [] };
    return {
      state: "open",
      courses: yearsOf(pages)
        .sort((a, b) => b.starts.localeCompare(a.starts))
        .flatMap((year) =>
          coursesOf(pages, year.folder).map((course) => ({ year, course })),
        ),
    };
  }, [pages, problem, doc]);
}

export function useWaypointDegree(
  id: string | null,
  today: Day = dayOf(new Date()),
  connect: Connect = connectToServer,
): OpenDegree {
  const { pages, problem, doc } = usePages(id, connect);
  return useMemo<OpenDegree>(() => {
    if (problem) return { state: "failed", problem };
    if (!pages || !doc) return { state: "loading" };
    const year = currentYear(yearsOf(pages), today);
    return {
      state: "open",
      year,
      courses: year ? coursesOf(pages, year.folder) : [],
      addChecks: (path, checks) => {
        const source = readPages(doc)[path];
        if (source === undefined) return;
        const course = readCourse(path, source);
        writeDocPage(doc, path, writeCourse(withChecks(course, checks)));
      },
    };
  }, [pages, problem, doc, today]);
}

/** A course with checks added to its topics; a topic that is gone gets none. */
export function withChecks(
  course: Course,
  checks: Array<{ topic: string; check: Check }>,
): Course {
  return {
    ...course,
    topics: course.topics.map((topic) => {
      const mine = checks
        .filter((one) => one.topic === topic.id)
        .map((one) => one.check);
      return mine.length ? { ...topic, checks: [...topic.checks, ...mine] } : topic;
    }),
  };
}
