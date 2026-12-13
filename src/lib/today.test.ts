import { describe, expect, it } from "vitest";
import { readCourse, type Course } from "@scholarkit/degree/year";
import {
  comingExams,
  examToRehearse,
  practicedTopics,
  spotsByCourse,
  spotsFor,
} from "./today";

const course = (path: string, source: string): Course => readCourse(path, source);

const stats = course(
  "Year 2/Statistics.md",
  `---
title: Statistics
color: blue
---

## Deadlines

### Midterm exam

- Kind: exam
- Due: 2027-03-29
- Weight: 30%

### Final exam

- Kind: exam
- Due: 2027-06-14
- Status: not started

## Topics

### Regression

- Lecture: 6
- For: Midterm exam

#### Checks

- 2027-03-10 · Problem set 3 · 1 of 5

### ANOVA

- Lecture: 3

#### Checks

- 2027-03-14 · Primer · 5 of 5
- 2027-03-15 · Primer · 4 of 5
`,
);

describe("Today", () => {
  it("lists the exams to come, the soonest first", () => {
    const exams = comingExams([stats], "2027-03-16");
    expect(exams.map((one) => one.exam.title)).toEqual(["Midterm exam", "Final exam"]);
    expect(exams[0].topics.map((topic) => topic.title)).toEqual([
      "Regression",
      "ANOVA",
    ]);
    expect(exams[0].lectures).toEqual({ from: 3, to: 6 });
    expect(comingExams([stats], "2027-03-30").map((one) => one.exam.title)).toEqual([
      "Final exam",
    ]);
  });

  it("rehearses the soonest exam of the coming weeks", () => {
    expect(examToRehearse([stats], "2027-03-16")?.exam.title).toBe("Midterm exam");
    expect(examToRehearse([stats], "2027-01-04")).toBeNull();
  });

  it("finds the weak spots and counts them by course", () => {
    const spots = spotsFor([stats], "2027-03-16");
    expect(spots.map((spot) => spot.topic.title)).toEqual(["Regression"]);
    expect(spotsByCourse(spots).get("Year 2/Statistics.md")).toBe(1);
  });

  it("counts the topics Primer checked in the last week", () => {
    expect(practicedTopics([stats], "2027-03-16")).toBe(2);
    expect(practicedTopics([stats], "2027-03-22")).toBe(0);
  });
});
