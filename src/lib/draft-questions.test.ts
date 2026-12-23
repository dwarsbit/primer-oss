import { describe, expect, it } from "vitest";
import { readCourse } from "@scholarkit/degree/year";
import { ServerError } from "@scholarkit/editor/lib/account";
import {
  askedIn,
  draftedQuestions,
  draftProblem,
  likelyTopic,
} from "./draft-questions";
import { newExercise, newQuestion } from "./quiz-edit";

const course = (title: string, ...topics: string[]) =>
  readCourse(
    `2026/${title}.md`,
    `---\ntitle: ${title}\n---\n\n## Topics\n\n${topics.map((one) => `### ${one}\n\n- Lecture: 1\n`).join("\n")}`,
  );

describe("where Draft questions starts", () => {
  const courses = [
    course("Methods"),
    course("Statistics", "Means", "Regression"),
    course("Physics", "Motion"),
  ];
  const at = (title: string) => {
    const found = likelyTopic(courses, title);
    return [found?.course.title, found?.topic?.title];
  };

  it("takes the topic or course a quiz is named after, else the first with topics", () => {
    expect(at(" regression ")).toEqual(["Statistics", "Regression"]);
    expect(at("Physics")).toEqual(["Physics", "Motion"]);
    expect(at("Week 3")).toEqual(["Statistics", "Means"]);
    expect(likelyTopic([], "Week 3")).toBeNull();
    expect(likelyTopic([courses[0]], "Week 3")?.topic).toBeNull();
  });
});

describe("drafts", () => {
  it("knows what the quiz asks already, exercises too", () => {
    const written = { ...newQuestion("number"), prompt: "How many?" };
    const blanks = { ...newQuestion("blanks"), text: "A {{gap}}." };
    expect(
      askedIn({
        description: "",
        items: [newQuestion("short"), written, { ...newExercise(), parts: [blanks] }],
      }),
    ).toEqual(["How many?", "A {{gap}}."]);
  });

  it("say where they come from", () => {
    const source = {
      key: "a",
      source: { kind: "reading", binder: "b", item: "i" } as const,
      title: "Field (2018), chapter 8: The linear model",
      detail: "",
      usable: true,
      picked: true,
    };
    const question = { ...newQuestion("number"), prompt: "How many?" };
    const [draft] = draftedQuestions(
      {
        drafts: [{ question, from: { source: 0, page: 306, quote: "As we saw" } }],
        usedPercent: 1,
      },
      [source],
    );
    expect(draft).toEqual({
      key: "0",
      question,
      where: "Field (2018), chapter 8, page 306",
      quote: "As we saw",
    });
  });

  it("say why they couldn't be written", () => {
    expect(draftProblem(new ServerError(422, "nothing_to_read", ""))).toContain(
      "Pick something else",
    );
    expect(draftProblem(new ServerError(429, "assistant_used_up", ""))).toContain(
      "AI credits",
    );
  });
});
