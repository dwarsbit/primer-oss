import { describe, expect, it } from "vitest";
import { freePlace, runOf, widthOf, type Box } from "./arrows";

const box = (id: string, x: number, y: number): Box => ({ id, x, y, w: 120, h: 46 });
const word = { w: 80, h: 24 };
const within = (point: { x: number; y: number }, { x, y, w, h }: Box) =>
  point.x > x && point.x < x + w && point.y > y && point.y < y + h;

describe("arrows between boxes", () => {
  const [a, b] = [box("a", 0, 0), box("b", 400, 0)];

  it("start and end at the edges, and point at the box they go to", () => {
    const run = runOf(a, b, [], word);
    expect(within(run.start, a)).toBe(false);
    expect(within(run.end, b)).toBe(false);
    expect(run.start.x).toBeLessThan(150);
    expect(run.end.x).toBeGreaterThan(380);
    expect(Math.abs(run.turn)).toBeLessThan(45);
  });

  it("bend apart when there is one each way, or more than one", () => {
    const there = runOf(a, b, [], word).middle;
    const back = runOf(b, a, [], word).middle;
    const second = runOf(a, b, [], word, 1).middle;
    expect(Math.abs(there.y - back.y)).toBeGreaterThan(24);
    expect(Math.abs(there.y - second.y)).toBeGreaterThan(24);
  });

  it("go around a box in between, with their word beside it", () => {
    const wall = box("c", 200, 0);
    const { middle } = runOf(a, b, [wall], word);
    expect(
      Math.abs(middle.x - 260) > (word.w + wall.w) / 2 ||
        Math.abs(middle.y - 23) > (word.h + wall.h) / 2,
    ).toBe(true);
  });

  it("are still drawn between boxes that lie on each other", () => {
    const run = runOf(a, box("b", 4, 4), [], word);
    expect(Number.isFinite(run.middle.x) && Number.isFinite(run.turn)).toBe(true);
  });
});

describe("boxes on the sheet", () => {
  it("get a free place, also when the sheet is full", () => {
    const sheet = { w: 400, h: 200 };
    const boxes: Box[] = [];
    for (let n = 0; n < 12; n++) {
      const size = { w: widthOf("Cortisol"), h: 46 };
      const at = freePlace(sheet, size, boxes);
      expect(at.x + size.w).toBeLessThanOrEqual(sheet.w);
      boxes.push({ id: String(n), ...size, ...at });
    }
    const [first, second] = boxes;
    expect(second!.x).toBeGreaterThan(first!.x + first!.w);
  });
});
