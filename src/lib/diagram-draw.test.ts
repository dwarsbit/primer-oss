import { describe, expect, it } from "vitest";
import { newArrow, newShape, type Drawing } from "@scholarkit/diagrams";
import { drawingOf, drawnIn, type Drawn } from "./diagram-draw";

const box = (
  text: string,
  x: number,
  kind: "rounded" | "text" | "frame" = "rounded",
) => ({
  ...newShape(
    kind,
    { x, y: 0, width: 120, height: 48 },
    { text: text ? [{ text }] : [] },
  ),
  id: `box${x}`,
});
const read = (...items: Drawing["items"]) => drawnIn({ items }, { wayCounts: true });

const drawn: Drawn = {
  boxes: [
    { id: "a", text: "Insulin", x: 0, y: 0, w: 140, h: 60 },
    { id: "b", text: "Level of $C_6H_{12}O_6$", x: 260, y: 0, w: 180, h: 60 },
  ],
  arrows: [{ from: "a", to: "b", word: "lowers" }],
  wayCounts: true,
};

describe("a question's diagram as a drawing", () => {
  it("comes back from the editor the same, formulas too", () => {
    expect(drawnIn(drawingOf(drawn), drawn)).toEqual(drawn);
    const lines = { ...drawn, wayCounts: false };
    expect(drawnIn(drawingOf(lines), lines)).toEqual(lines);
  });

  it("takes two arrows from one that points both ways, and turns one with a head at its start", () => {
    const [a, b] = [box("A", 0), box("B", 200)];
    const [from, to] = [{ shape: a.id }, { shape: b.id }];
    expect(read(a, b, newArrow(from, to, { startHead: "filled" })).arrows).toHaveLength(
      2,
    );
    expect(
      read(a, b, newArrow(from, to, { startHead: "filled", endHead: "none" })).arrows,
    ).toEqual([{ from: b.id, to: a.id, word: "" }]);
  });

  it("leaves out what is only there for looks", () => {
    const items = [box("A", 0), box("", 200), box("A title", 400, "text")];
    expect(read(...items).boxes.map(({ text }) => text)).toEqual(["A"]);
  });

  it("says what a question can't hold", () => {
    const [a, b, none] = [box("A", 0), box("B", 200), box("", 400)];
    const loose = newArrow({ shape: a.id }, { x: 300, y: 0 });
    expect(() => read(a, b, loose)).toThrow(/loose end/);
    expect(() => read(a, none, newArrow({ shape: a.id }, { shape: none.id }))).toThrow(
      /empty/,
    );
    expect(() => read(a, newArrow({ shape: a.id }, { shape: a.id }))).toThrow(/itself/);
    expect(() => read(box("Group", 0, "frame"))).toThrow(/frames/);
    expect(() => read(box("A".repeat(81), 0))).toThrow(/80 characters/);
    expect(() =>
      read(...Array.from({ length: 17 }, (_, n) => box(`${n}`, n * 200))),
    ).toThrow(/16 boxes/);
  });
});
