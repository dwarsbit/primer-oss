// How arrows between boxes run: a slight curve around what stands in its way, so that one there
// and one back don't lie on each other.

export interface Point {
  x: number;
  y: number;
}
export interface Box extends Point {
  id: string;
  w: number;
  h: number;
}
export interface Run {
  /** The curve as SVG: where it starts, what pulls at it and where it ends. */
  start: Point;
  pull: Point;
  end: Point;
  /** Where its word goes. */
  middle: Point;
  /** The way it points at its end, in degrees. */
  turn: number;
}

/** The room between a box and an arrow. */
const GAP = 3;
const STEPS = 200;
/** How far the middle goes aside, for the length of the arrow. The first that is free is used. */
const BENDS = [0.14, 0.3, -0.3, 0.5, -0.5, 0.75, -0.75];

const middleOf = ({ x, y, w, h }: Box): Point => ({ x: x + w / 2, y: y + h / 2 });

const between = (a: Point, b: Point, t: number): Point => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
});
const at = (a: Point, pull: Point, b: Point, t: number): Point =>
  between(between(a, pull, t), between(pull, b, t), t);

const inside = (point: Point, { x, y, w, h }: Box, room: number): boolean =>
  point.x > x - room &&
  point.x < x + w + room &&
  point.y > y - room &&
  point.y < y + h + room;

/** Whether a word of this size, with its middle here, is over a box. */
const covers = (word: Point, size: { w: number; h: number }, box: Box): boolean =>
  Math.abs(word.x - box.x - box.w / 2) < (size.w + box.w) / 2 &&
  Math.abs(word.y - box.y - box.h / 2) < (size.h + box.h) / 2;

/** The arrow from one box to another. `nth`: how many there are already between the two. */
export function runOf(
  from: Box,
  to: Box,
  others: readonly Box[],
  word: { w: number; h: number },
  nth = 0,
): Run {
  const [a, b] = [middleOf(from), middleOf(to)];
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const curve = (bend: number): Run => {
    // Aside to the left of the way it goes, so that a ring that goes round to the right bulges.
    const pull = {
      x: (a.x + b.x) / 2 + dy * bend * 2,
      y: (a.y + b.y) / 2 - dx * bend * 2,
    };
    let first = 0;
    while (first < STEPS && inside(at(a, pull, b, first / STEPS), from, GAP)) first++;
    let last = STEPS;
    while (last > first && inside(at(a, pull, b, last / STEPS), to, GAP)) last--;
    // Boxes that lie on each other leave nothing to draw between them.
    const [t0, t1] = last > first ? [first / STEPS, last / STEPS] : [0, 1];
    const start = at(a, pull, b, t0);
    const end = at(a, pull, b, t1);
    // The part of a curve is a curve again, pulled where the tangents at its ends meet.
    const own = between(between(a, pull, t0), between(pull, b, t0), t1);
    return {
      start,
      pull: own,
      end,
      middle: at(start, own, end, 0.5),
      turn: (Math.atan2(end.y - own.y, end.x - own.x) * 180) / Math.PI,
    };
  };
  const free = ({ start, pull, end, middle }: Run) =>
    others.every(
      (box) =>
        !covers(middle, word, box) &&
        Array.from({ length: 21 }, (_, n) => at(start, pull, end, n / 20)).every(
          (point) => !inside(point, box, 6),
        ),
    ) &&
    !covers(middle, word, from) &&
    !covers(middle, word, to);
  const runs = BENDS.map(curve);
  const open = runs.filter(free);
  const good = open.length ? open : runs;
  return good[Math.min(nth, good.length - 1)]!;
}

/** Points along an arrow, to see how far it reaches. */
export const pointsOf = ({ start, pull, end }: Run): Point[] =>
  Array.from({ length: 13 }, (_, n) => at(start, pull, end, n / 12));

export const pathOf = ({ start, pull, end }: Run): string =>
  `M${start.x.toFixed(1)} ${start.y.toFixed(1)}Q${pull.x.toFixed(1)} ${pull.y.toFixed(1)} ${end.x.toFixed(1)} ${end.y.toFixed(1)}`;

/** About as wide as a text is in a box, and at most what reads well over two lines. */
export const widthOf = (text: string): number =>
  Math.min(220, Math.max(110, Math.round(text.length * 7.4 + 32)));

/** The size of a box to pick from the list. */
export const BOX_HEIGHT = 46;

/** A free place for a box on the sheet, from the top left on. */
export function freePlace(
  sheet: { w: number; h: number },
  size: { w: number; h: number },
  boxes: readonly Box[],
): Point {
  const room = 24;
  for (let y = room; y + size.h <= sheet.h; y += size.h + room)
    for (let x = room; x + size.w <= sheet.w; x += room)
      if (
        boxes.every(
          (box) =>
            x + size.w + room <= box.x ||
            box.x + box.w + room <= x ||
            y + size.h + room <= box.y ||
            box.y + box.h + room <= y,
        )
      )
        return { x, y };
  // A full sheet: a bit beside the last one.
  const last = boxes.at(-1);
  return { x: Math.min((last?.x ?? 0) + 20, sheet.w - size.w), y: last?.y ?? room };
}
