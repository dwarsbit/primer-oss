import { describe, expect, it } from "vitest";
import { pathOf, viewOf, type View } from "./views";

describe("views", () => {
  it("read back the addresses they make", () => {
    const views: View[] = [
      { kind: "today" },
      { kind: "exams" },
      { kind: "review", deck: null },
      { kind: "review", deck: "AbC_12" },
      { kind: "cards", deck: null },
      { kind: "cards", deck: "AbC_12" },
      { kind: "course", course: "Year 2/Statistics & R.md" },
      {
        kind: "practice",
        course: "Year 2/Statistics & R.md",
        topic: "Linear models 2",
        style: "exam",
      },
    ];
    for (const view of views) {
      const [path, search = ""] = pathOf(view).split("?");
      expect(viewOf(path!, search)).toEqual(view);
    }
  });

  it("take Today for an address they don't know, and practice for a style they don't", () => {
    expect(viewOf("/somewhere")).toEqual({ kind: "today" });
    expect(viewOf("/practice", "course=a.md&topic=b&style=loud")).toEqual({
      kind: "practice",
      course: "a.md",
      topic: "b",
      style: "practice",
    });
  });
});
