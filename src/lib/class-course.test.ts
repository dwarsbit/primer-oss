import type { CourseWork } from "@scholarkit/contracts";
import { readCourse, type Year } from "@scholarkit/degree/year";
import { describe, expect, it } from "vitest";
import { weekLabel, workByTopic } from "./class-course";

const year: Year = {
  folder: "Year 1",
  name: "Year 1",
  starts: "2026-09-01",
  ends: "2027-07-04",
  periods: [{ name: "Semester 2", starts: "2027-02-01", ends: "2027-06-20" }],
};
const course = readCourse(
  "Year 1/Statistics.md",
  "---\ntitle: Statistics\nperiods: Semester 2\n---\n\n## Topics\n\n### ANOVA\n\n- Lecture: Week 4\n- Template: k3f9\n",
);
const at = (day: string) => new Date(`${day}T12:00:00`).toISOString();
const topic = { id: "k3f9", title: "One-way ANOVA" };

describe("a class's course", () => {
  it("gives the week a quiz is due, opens, or its topic is taught", () => {
    const on = { year, course };
    const none = { due: null, opens: null, topic: null };
    expect(weekLabel({ ...none, due: at("2027-02-16") }, on)).toBe("Week 3");
    expect(weekLabel({ ...none, opens: at("2027-02-01") }, on)).toBe("Week 1");
    expect(weekLabel({ ...none, topic }, on)).toBe("Week 4");
    expect(weekLabel({ ...none, due: at("2026-10-01"), topic }, on)).toBe("Week 4");
    expect(weekLabel(none, on)).toBe("");
  });

  it("puts a student's quizzes under their topics", () => {
    const work = (id: string, more: Partial<CourseWork>): CourseWork => ({
      id,
      kind: "quiz",
      title: id,
      by: "Sam Jansen",
      class: "Group 2",
      url: "https://example.org/a",
      questions: 3,
      points: 0,
      handedIn: null,
      topic: null,
      opens: null,
      due: null,
      tries: 0,
      best: null,
      last: null,
      ...more,
    });
    const found = workByTopic(course, year, [
      work("a", { topic }),
      work("b", {}),
      work("last year", { due: at("2026-03-01") }),
    ]);
    expect(found.byTopic.get(course.topics[0]!.id)?.map(({ id }) => id)).toEqual(["a"]);
    expect(found.rest.map(({ id }) => id)).toEqual(["b"]);
  });
});
