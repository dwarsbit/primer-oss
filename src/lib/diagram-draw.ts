// A question's diagram as a drawing in Figure's editor, and back. The question keeps only what
// counts: where the boxes are, what they say, and what joins them. Loads with the editor.

import {
  DIAGRAM_MOST,
  type DiagramArrow,
  type TeacherQuestion,
} from "@scholarkit/contracts";
import {
  EMPTY,
  hasGrid,
  isArrow,
  isPicture,
  newArrow,
  newShape,
  onShape,
  textOf,
  type Arrow,
  type Drawing,
  type Run,
  type Shape,
} from "@scholarkit/diagrams";
import { t } from "@scholarkit/i18n";
import { splitMath } from "@scholarkit/quiz";

type Diagram = Extract<TeacherQuestion, { kind: "diagram" }>;
/** What a drawing says about the question. */
export type Drawn = Pick<Diagram, "boxes" | "arrows" | "wayCounts">;

const runsOf = (text: string): Run[] =>
  splitMath(text).map((part) =>
    part.math ? { text: "", formula: part.text } : { text: part.text },
  );
const says = (item: Shape | Arrow) => textOf(item.text).replace(/\s+/g, " ").trim();

export function drawingOf({ boxes, arrows, wayCounts }: Drawn): Drawing {
  if (!boxes.length) return EMPTY;
  const shapes = boxes.map(({ id, x, y, w, h, text }) => ({
    ...newShape("rounded", { x, y, width: w, height: h }, { text: runsOf(text) }),
    id,
  }));
  const lines = arrows.map(({ from, to, word }) =>
    newArrow(
      { shape: from },
      { shape: to },
      {
        route: "curved",
        text: runsOf(word),
        endHead: wayCounts ? "filled" : "none",
      },
    ),
  );
  return { items: [...shapes, ...lines] };
}

/** The arrows of the question that one line stands for: two when it points both ways. */
function arrowsOf(line: Arrow): DiagramArrow[] {
  const { from, to } = line;
  if (!onShape(from) || !onShape(to))
    throw new Error(
      t("An arrow has a loose end. Join both ends to a box, or remove the arrow."),
    );
  if (from.shape === to.shape)
    throw new Error(t("An arrow goes from a box to itself. Students can't draw that."));
  const word = says(line);
  if (word.length > DIAGRAM_MOST.word)
    throw new Error(
      t("The words on an arrow can have {count} characters. Shorten “{text}”.", {
        count: DIAGRAM_MOST.word,
        text: word,
      }),
    );
  const there = { from: from.shape, to: to.shape, word };
  const back = { from: to.shape, to: from.shape, word };
  if (line.startHead === "none") return [there];
  return line.endHead === "none" ? [back] : [there, back];
}

/**
 * What a drawing asks, or an error that says what doesn't fit. A drawing where no line has a head
 * is one where the way they point doesn't count.
 */
export function drawnIn({ items }: Drawing, before: Pick<Diagram, "wayCounts">): Drawn {
  const lines = items.filter(isArrow);
  const arrows = lines.flatMap(arrowsOf);
  const joined = new Set(arrows.flatMap(({ from, to }) => [from, to]));
  const boxes = items.flatMap((item) => {
    if (isArrow(item)) return [];
    if (isPicture(item) || hasGrid(item) || item.kind === "frame")
      throw new Error(
        t(
          "A question holds boxes with a text, and arrows. Remove pictures, tables and frames.",
        ),
      );
    const text = says(item);
    if (!text && joined.has(item.id))
      throw new Error(t("A box with an arrow is empty. Write something in it."));
    // A shape without a text, or a text without an arrow, is there for looks.
    if (!text || (item.kind === "text" && !joined.has(item.id))) return [];
    if (text.length > DIAGRAM_MOST.text)
      throw new Error(
        t("A box can have {count} characters. Shorten “{text}”.", {
          count: DIAGRAM_MOST.text,
          text,
        }),
      );
    return [
      {
        id: item.id,
        text,
        x: Math.round(item.x),
        y: Math.round(item.y),
        w: Math.min(4000, Math.max(10, Math.round(item.width))),
        h: Math.min(4000, Math.max(10, Math.round(item.height))),
      },
    ];
  });
  if (boxes.length > DIAGRAM_MOST.boxes)
    throw new Error(
      t("A question holds {count} boxes. Remove some of them.", {
        count: DIAGRAM_MOST.boxes,
      }),
    );
  if (arrows.length > DIAGRAM_MOST.arrows)
    throw new Error(
      t("A question holds {count} arrows. Remove some of them.", {
        count: DIAGRAM_MOST.arrows,
      }),
    );
  const headed = lines.some(
    ({ startHead, endHead }) => startHead !== "none" || endHead !== "none",
  );
  return {
    boxes,
    arrows,
    // Lines without a head stay that way; a first head makes it count again.
    wayCounts: lines.length === 0 ? before.wayCounts : headed,
  };
}
