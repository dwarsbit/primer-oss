import { describe, expect, it } from "vitest";
import { flashcardsIn, highlightCard, highlightsPath, readHighlights } from "./sources";

describe("card sources", () => {
  it("find the flashcard blocks of Cursive pages", () => {
    const pages = {
      "Lecture 2.md": [
        "# Lecture 2",
        "",
        "```flashcards",
        "cards:",
        "  - front: What is a p-value?",
        "    back: The chance of data this extreme if the null is true.",
        "  - front: Type I error",
        "    back: Rejecting a true null.",
        "```",
        "",
        "```js",
        "flashcards",
        "```",
      ].join("\n"),
      "images/plot.png": "",
    };
    const found = flashcardsIn("p1", pages, () => "Testing");
    expect(found.map((one) => [one.key, one.card.front, one.card.topic])).toEqual([
      ["Lecture 2.md#0.0", "What is a p-value?", "Testing"],
      ["Lecture 2.md#0.1", "Type I error", "Testing"],
    ]);
    expect(found[0].card.source?.link).toEqual({
      app: "cursive",
      project: "p1",
      file: "Lecture 2.md",
      page: null,
    });
  });

  it("read Binder highlights and make cards of them", () => {
    const source = [
      "# Highlights",
      "",
      "- **Definition** · p. 312 · “Homoscedasticity: the residuals have the same variance at each level” · [[topics/Regression.md]] ^a1b2",
      "- **Finding** · “Effects were small” ^c3",
      "- not a highlight",
    ].join("\n");
    const highlights = readHighlights(source);
    expect(highlights).toEqual([
      {
        id: "a1b2",
        category: "Definition",
        place: "p. 312",
        text: "Homoscedasticity: the residuals have the same variance at each level",
        topics: ["Regression"],
      },
      {
        id: "c3",
        category: "Finding",
        place: "",
        text: "Effects were small",
        topics: [],
      },
    ]);
    const card = highlightCard(
      highlights[0],
      { binder: "b1", path: "items/Field 2018.md", title: "Field (2018)" },
      "Regression",
    );
    expect(card.card.front).toBe("Homoscedasticity");
    expect(card.card.source).toMatchObject({
      kind: "binder",
      label: "Field (2018), p. 312",
      link: { app: "binder", project: "b1", file: "items/Field 2018.md", page: 312 },
    });
    expect(highlightsPath("items/Field 2018.md")).toBe(
      "items/Field 2018.highlights.md",
    );
  });
});
