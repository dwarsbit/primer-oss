// A diagram to draw: arrows between boxes that stand on the sheet, or that a student picks from
// a list. Every arrow can also be added and changed in a list, without drawing.

import type {
  ArrowMark,
  AskedWork,
  DiagramArrow,
  DiagramEvidence,
} from "@scholarkit/contracts";
import { t } from "@scholarkit/i18n";
import { showMenu, type MenuItem } from "@scholarkit/menu";
import {
  ArrowRight,
  Check,
  ChevronDown,
  Minus,
  Move,
  Plus,
  Spline,
  Trash2,
  Undo2,
  X,
} from "lucide-react";
import {
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { TextWithMath } from "../Tex";
import type { DraftOf } from "./answers";
import {
  BOX_HEIGHT,
  freePlace,
  pathOf,
  pointsOf,
  runOf,
  widthOf,
  type Box,
  type Point,
  type Run,
} from "./arrows";
import { arrowWords } from "./diagram-words";
import { useSteps } from "./history";
import { SideSlot } from "./slot";
import type { WorkProps } from "./Worked";

type Asked = Extract<AskedWork, { kind: "diagram" }>;
type Draft = DraftOf<"diagram">;

/** The sheet for boxes a student puts down. */
const SHEET = { w: 700, h: 400 };
const MARGIN = 44;
/** Room beside an arrow that goes around the boxes. */
const LINE_MARGIN = 18;
/** Smaller than this the texts can't be read: then the sheet scrolls. */
const SMALLEST = 0.52;

const picks = (question: Asked) => question.boxes.some(({ at }) => at === null);

/** The boxes on the sheet with their sizes. */
function boxesOn(
  question: Asked,
  placed: Draft["boxes"],
): Array<Box & { text: string }> {
  return placed.flatMap(({ id, x, y }) => {
    const one = question.boxes.find((box) => box.id === id);
    if (!one) return [];
    return [
      {
        id,
        text: one.text,
        x,
        y,
        w: one.at?.w ?? widthOf(one.text),
        h: one.at?.h ?? BOX_HEIGHT,
      },
    ];
  });
}

/**
 * What shows of the sheet: all boxes with room around them and the arrows that go around those, at
 * least its own size to draw on.
 */
function viewOf(boxes: readonly Box[], runs: readonly Run[], open: boolean) {
  if (!boxes.length) return { x: 0, y: 0, ...SHEET };
  const curves = runs.flatMap(pointsOf);
  const least = (own: number[], line: number[]) =>
    Math.min(
      ...own.map((one) => one - MARGIN),
      ...line.map((one) => one - LINE_MARGIN),
    );
  const most = (own: number[], line: number[]) =>
    Math.max(
      ...own.map((one) => one + MARGIN),
      ...line.map((one) => one + LINE_MARGIN),
    );
  const [xs, ys] = [curves.map(({ x }) => x), curves.map(({ y }) => y)];
  const x0 = least(
    boxes.map(({ x }) => x),
    xs,
  );
  const y0 = least(
    boxes.map(({ y }) => y),
    ys,
  );
  const x1 = most(
    boxes.map(({ x, w }) => x + w),
    xs,
  );
  const y1 = most(
    boxes.map(({ y, h }) => y + h),
    ys,
  );
  if (!open) return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  const [x, y] = [Math.min(0, x0), Math.min(0, y0)];
  return { x, y, w: Math.max(SHEET.w, x1) - x, h: Math.max(SHEET.h, y1) - y };
}

/** How many arrows before this one run between the same boxes the same way. */
const before = (arrows: readonly DiagramArrow[], n: number) =>
  arrows
    .slice(0, n)
    .filter(({ from, to }) => from === arrows[n]!.from && to === arrows[n]!.to).length;

/** The arrows with the way they run between the boxes. */
function runsOn(
  question: Asked,
  draft: Pick<Draft, "arrows">,
  boxes: ReturnType<typeof boxesOn>,
) {
  return draft.arrows.flatMap((arrow, n) => {
    const from = boxes.find(({ id }) => id === arrow.from);
    const to = boxes.find(({ id }) => id === arrow.to);
    if (!from || !to) return [];
    const others = boxes.filter((box) => box !== from && box !== to);
    const size = {
      w: question.words.length ? (arrow.word.length || 8) * 7 + 14 : 20,
      h: 24,
    };
    return [
      {
        arrow,
        n,
        run: runOf(from, to, others, size, before(draft.arrows, n)),
        ends: [from.text, to.text] as const,
      },
    ];
  });
}

interface Actions {
  tool: "arrow" | "move";
  /** The box an arrow starts from. */
  start: string | null;
  selected: Selected;
  onBox: (id: string) => void;
  onArrow: (n: number, at: DOMRect) => void;
  onConnect: (from: string, to: string) => void;
  onMove: (id: string, to: Point, last: boolean) => void;
  onRemove: () => void;
  onSelect: (selected: Selected) => void;
}
type Selected = { box: string } | { arrow: number } | null;

/** The drawing, to look at or to draw in. */
function Drawing({
  question,
  draft,
  found,
  actions,
  label,
  children,
}: {
  question: Asked;
  draft: Draft;
  found?: DiagramEvidence | null;
  /** Without them it is a picture. */
  actions?: Actions;
  label: string;
  children?: ReactNode;
}) {
  const boxes = boxesOn(question, draft.boxes);
  const open = picks(question);
  const runs = runsOn(question, draft, boxes);
  // While a box is dragged the sheet stays as it is.
  const [kept, setKept] = useState<ReturnType<typeof viewOf> | null>(null);
  const view =
    kept ??
    viewOf(
      boxes,
      runs.map(({ run }) => run),
      open && Boolean(actions),
    );
  const room = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  useLayoutEffect(() => {
    const own = room.current;
    if (!own) return;
    const fit = () => {
      const { width } = own.getBoundingClientRect();
      if (width) setScale(Math.max(SMALLEST, Math.min(1.15, width / view.w)));
    };
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(own);
    return () => watch.disconnect();
  }, [view.w]);

  const drag = useRef<{ id: string; at: Point; from: Point; moved: boolean } | null>(
    null,
  );
  const [line, setLine] = useState<{ from: string; to: Point } | null>(null);
  const moved = useRef(false);

  const pointOf = (event: PointerEvent): Point => {
    const { left, top } = event.currentTarget
      .closest(".sk-quiz-diagram-sheet")!
      .getBoundingClientRect();
    return {
      x: (event.clientX - left) / scale + view.x,
      y: (event.clientY - top) / scale + view.y,
    };
  };
  const boxAt = (point: Point) =>
    boxes.findLast(
      ({ x, y, w, h }) =>
        point.x >= x && point.x <= x + w && point.y >= y && point.y <= y + h,
    );

  const down = (event: PointerEvent, box: Box) => {
    moved.current = false;
    if (!actions || event.button !== 0) return;
    const at = pointOf(event);
    drag.current = { id: box.id, at, from: { x: box.x, y: box.y }, moved: false };
    event.currentTarget.setPointerCapture(event.pointerId);
    if (actions.tool === "move") setKept(view);
  };
  const move = (event: PointerEvent) => {
    const one = drag.current;
    if (!actions || !one) return;
    const point = pointOf(event);
    if (!one.moved && Math.hypot(point.x - one.at.x, point.y - one.at.y) * scale < 5)
      return;
    one.moved = true;
    moved.current = true;
    if (actions.tool === "arrow") setLine({ from: one.id, to: point });
    else {
      const box = boxes.find(({ id }) => id === one.id)!;
      const keep = (value: number, low: number, size: number, own: number) =>
        Math.round(Math.max(low, Math.min(low + size - own, value)));
      actions.onMove(
        one.id,
        {
          x: keep(one.from.x + point.x - one.at.x, view.x, view.w, box.w),
          y: keep(one.from.y + point.y - one.at.y, view.y, view.h, box.h),
        },
        false,
      );
    }
  };
  const up = (event: PointerEvent, dropped: boolean) => {
    const one = drag.current;
    drag.current = null;
    setLine(null);
    setKept(null);
    if (!actions || !one?.moved || !dropped) return;
    if (actions.tool === "arrow") {
      const to = boxAt(pointOf(event));
      if (to && to.id !== one.id) actions.onConnect(one.id, to.id);
    } else {
      const { x, y } = boxes.find(({ id }) => id === one.id)!;
      actions.onMove(one.id, { x, y }, true);
    }
  };
  const keys = (event: KeyboardEvent) => {
    if (event.key !== "Delete" && event.key !== "Backspace") return;
    event.preventDefault();
    actions?.onRemove();
  };

  const wrongBoxes = new Set(found?.wrongBoxes);
  const place = ({ x, y }: Point) => ({ left: x - view.x, top: y - view.y });
  const isWrong = (n: number) => {
    const mark = found?.arrows[n];
    return mark !== undefined && mark !== "right";
  };
  const start = line && boxes.find(({ id }) => id === line.from);
  return (
    <div className="sk-quiz-diagram-frame" data-tool={actions?.tool}>
      {children}
      <div
        className="sk-quiz-diagram-scroll"
        ref={room}
        style={{ height: Math.ceil(view.h * scale) }}
      >
        <div
          className="sk-quiz-diagram-sheet"
          role="group"
          aria-label={label}
          data-sheet={actions ? "" : undefined}
          style={{ width: view.w, height: view.h, transform: `scale(${scale})` }}
          onPointerDown={(event) => {
            if (event.target === event.currentTarget) actions?.onSelect(null);
          }}
        >
          <svg width={view.w} height={view.h} aria-hidden>
            <g transform={`translate(${-view.x} ${-view.y})`}>
              {runs.map(({ n, run }) => (
                <g
                  key={n}
                  className="sk-quiz-arrow"
                  data-wrong={isWrong(n) || undefined}
                  data-selected={
                    (actions?.selected &&
                      "arrow" in actions.selected &&
                      actions.selected.arrow === n) ||
                    undefined
                  }
                >
                  <path d={pathOf(run)} />
                  {question.way && (
                    <path
                      data-head
                      d="M0 0L-11 -5.5L-11 5.5Z"
                      transform={`translate(${run.end.x} ${run.end.y}) rotate(${run.turn})`}
                    />
                  )}
                  {actions && (
                    <path
                      data-hit
                      d={pathOf(run)}
                      onClick={(event) =>
                        actions.onArrow(
                          n,
                          new DOMRect(event.clientX, event.clientY, 0, 0),
                        )
                      }
                    />
                  )}
                </g>
              ))}
              {line && start && (
                <path
                  className="sk-quiz-arrow-new"
                  d={`M${start.x + start.w / 2} ${start.y + start.h / 2}L${line.to.x} ${line.to.y}`}
                />
              )}
            </g>
          </svg>
          {boxes.map((box) => {
            const own = {
              className: "sk-quiz-box",
              style: { ...place(box), width: box.w, height: box.h },
              "data-wrong": wrongBoxes.has(box.id) || undefined,
            };
            const text = (
              <span>
                <TextWithMath text={box.text} />
              </span>
            );
            if (!actions)
              return (
                <div key={box.id} {...own}>
                  {text}
                </div>
              );
            const chosen =
              actions.start === box.id ||
              (actions.selected !== null &&
                "box" in actions.selected &&
                actions.selected.box === box.id);
            return (
              <button
                key={box.id}
                type="button"
                {...own}
                aria-pressed={chosen}
                onPointerDown={(event) => down(event, box)}
                onPointerMove={move}
                onPointerUp={(event) => up(event, true)}
                onPointerCancel={(event) => up(event, false)}
                onKeyDown={keys}
                onClick={() => {
                  // A drag ends in a click on the box: that click isn't a pick.
                  if (!moved.current) actions.onBox(box.id);
                  moved.current = false;
                }}
              >
                {text}
              </button>
            );
          })}
          {runs.map(({ arrow, n, run, ends }) => {
            const wrong = isWrong(n);
            const name = arrowWords(arrow.word, ...ends, question.way);
            const says = (
              <>
                {wrong && <X aria-label={t("Not right")} role="img" />}
                {arrow.word || (question.words.length > 0 && "…")}
              </>
            );
            const own = {
              className: "sk-quiz-arrow-word",
              style: place(run.middle),
              "data-wrong": wrong || undefined,
              "data-open": (question.words.length > 0 && !arrow.word) || undefined,
            };
            if (!actions)
              return (question.words.length > 0 && arrow.word) || wrong ? (
                <span key={n} {...own}>
                  {says}
                </span>
              ) : null;
            return (
              <button
                key={n}
                type="button"
                {...own}
                data-bare={!question.words.length || undefined}
                aria-label={name}
                onKeyDown={keys}
                onFocus={() => actions.onSelect({ arrow: n })}
                onClick={(event) =>
                  actions.onArrow(n, event.currentTarget.getBoundingClientRect())
                }
              >
                {says}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/** A diagram to look at, such as the right one. */
export const DiagramShown = ({
  question,
  draft,
}: {
  question: Asked;
  draft: Draft;
}) => <Drawing question={question} draft={draft} label={t("The right diagram")} />;

function Pick({
  label,
  value,
  empty,
  entries,
  disabled,
  wrong,
}: {
  label: string;
  value: string;
  empty: string;
  entries: MenuItem[];
  disabled: boolean;
  wrong?: boolean;
}) {
  return (
    <button
      type="button"
      className="sk-quiz-pick"
      aria-haspopup="menu"
      aria-label={`${label}: ${value || empty}`}
      disabled={disabled}
      data-empty={!value || undefined}
      data-wrong={wrong || undefined}
      onClick={(event) => {
        const { left, bottom } = event.currentTarget.getBoundingClientRect();
        showMenu({ x: left, y: bottom + 4, entries });
      }}
    >
      <span>{value ? <TextWithMath text={value} /> : empty}</span>
      <ChevronDown aria-hidden />
    </button>
  );
}

/** The arrows as a list, to change without drawing. */
function List({
  question,
  draft,
  marks,
  disabled,
  onChange,
}: {
  question: Asked;
  draft: Draft;
  marks?: readonly ArrowMark[];
  disabled: boolean;
  onChange: (arrows: DiagramArrow[]) => void;
}) {
  const { arrows } = draft;
  /** The arrow that is being added, until both of its boxes are chosen. */
  const [next, setNext] = useState({ from: "", to: "" });
  const textOf = (id: string) =>
    question.boxes.find((box) => box.id === id)?.text ?? "";
  const boxes = (now: string, not: string, choose: (id: string) => void): MenuItem[] =>
    question.boxes
      .filter(({ id }) => id !== not)
      .map(({ id, text }) => ({
        label: text,
        checked: id === now,
        onSelect: () => choose(id),
      }));
  const put = (n: number, change: Partial<DiagramArrow>) =>
    onChange(arrows.map((one, at) => (at === n ? { ...one, ...change } : one)));
  const extend = (change: Partial<typeof next>) => {
    const own = { ...next, ...change };
    if (own.from && own.to) {
      onChange([...arrows, { ...own, word: "" }]);
      setNext({ from: "", to: "" });
    } else setNext(own);
  };
  const Way = question.way ? ArrowRight : Minus;
  return (
    <ul className="sk-quiz-arrows">
      {arrows.map((arrow, n) => {
        const mark = marks?.[n];
        const wrong = mark !== undefined && mark !== "right";
        return (
          <li key={n}>
            <Pick
              label={t("From box")}
              value={textOf(arrow.from)}
              empty=""
              entries={boxes(arrow.from, arrow.to, (from) => put(n, { from }))}
              disabled={disabled}
            />
            <Way aria-hidden />
            <Pick
              label={t("To box")}
              value={textOf(arrow.to)}
              empty=""
              entries={boxes(arrow.to, arrow.from, (to) => put(n, { to }))}
              disabled={disabled}
            />
            {question.words.length > 0 && (
              <Pick
                label={t("What it does")}
                value={arrow.word}
                empty={t("What it does")}
                wrong={mark === "word"}
                entries={question.words.map((word) => ({
                  label: word,
                  checked: word === arrow.word,
                  onSelect: () => put(n, { word }),
                }))}
                disabled={disabled}
              />
            )}
            {mark !== undefined ? (
              <span className="sk-quiz-arrows-end" data-right={!wrong || undefined}>
                {wrong ? (
                  <X role="img" aria-label={t("Not right")} />
                ) : (
                  <Check role="img" aria-label={t("Right")} />
                )}
              </span>
            ) : (
              !disabled && (
                <button
                  type="button"
                  className="sk-quiz-tool sk-quiz-arrows-end"
                  title={t("Remove the arrow")}
                  aria-label={t("Remove the arrow")}
                  onClick={() => onChange(arrows.filter((_, at) => at !== n))}
                >
                  <X aria-hidden />
                </button>
              )
            )}
          </li>
        );
      })}
      {!disabled && (
        <li data-new>
          <Pick
            label={t("From box")}
            value={textOf(next.from)}
            empty={t("From box")}
            entries={boxes(next.from, next.to, (from) => extend({ from }))}
            disabled={false}
          />
          <Way aria-hidden />
          <Pick
            label={t("To box")}
            value={textOf(next.to)}
            empty={t("To box")}
            entries={boxes(next.to, next.from, (to) => extend({ to }))}
            disabled={false}
          />
          <span className="sk-quiz-muted">
            <Plus aria-hidden /> {t("New arrow")}
          </span>
        </li>
      )}
    </ul>
  );
}

/** Boxes to pick from: click one, or drag it onto the sheet. */
function Tray({
  question,
  used,
  onAdd,
}: {
  question: Asked;
  used: ReadonlySet<string>;
  /** `at`: where on the screen it was let go, or null for any free place. */
  onAdd: (id: string, at: Point | null) => void;
}) {
  const [held, setHeld] = useState<{ id: string; from: Point; at: Point } | null>(null);
  const dragged = useRef(false);
  const lifted =
    held && Math.hypot(held.at.x - held.from.x, held.at.y - held.from.y) > 5;
  return (
    <div className="sk-quiz-tray">
      <p className="sk-quiz-muted">
        {t("Drag what you need onto the sheet. Not everything belongs.")}
      </p>
      <div role="group" aria-label={t("Boxes to pick from")}>
        {question.boxes.map(({ id, text }) => (
          <button
            key={id}
            type="button"
            disabled={used.has(id)}
            style={
              lifted && held.id === id
                ? {
                    translate: `${held.at.x - held.from.x}px ${held.at.y - held.from.y}px`,
                    position: "relative",
                    zIndex: 20,
                  }
                : undefined
            }
            onPointerDown={(event) => {
              if (event.button !== 0) return;
              event.currentTarget.setPointerCapture(event.pointerId);
              dragged.current = false;
              const at = { x: event.clientX, y: event.clientY };
              setHeld({ id, from: at, at });
            }}
            onPointerMove={(event) =>
              setHeld((now) =>
                now ? { ...now, at: { x: event.clientX, y: event.clientY } } : now,
              )
            }
            onPointerUp={() => {
              if (lifted) {
                dragged.current = true;
                onAdd(id, held.at);
              }
              setHeld(null);
            }}
            onPointerCancel={() => setHeld(null)}
            onClick={() => {
              if (!dragged.current) onAdd(id, null);
              dragged.current = false;
            }}
          >
            <TextWithMath text={text} />
          </button>
        ))}
      </div>
    </div>
  );
}

const isNarrow = () =>
  typeof window !== "undefined" && window.matchMedia?.("(max-width: 560px)").matches;

export function DiagramWork({
  question,
  draft,
  onChange,
  disabled = false,
  found,
}: WorkProps<"diagram">) {
  const evidence = found?.evidence?.is === "diagram" ? found.evidence : null;
  const { change, undo } = useSteps<Draft>(draft, onChange);
  const [tool, setTool] = useState<"arrow" | "move">("arrow");
  const [view, setView] = useState<"drawing" | "list">(() =>
    isNarrow() ? "list" : "drawing",
  );
  const [start, setStart] = useState<string | null>(null);
  const [selected, setSelected] = useState<Selected>(null);
  const root = useRef<HTMLDivElement>(null);
  const slot = useContext(SideSlot);
  const pick = picks(question);
  const { boxes, arrows } = draft;
  const used = useMemo(() => new Set(boxes.map(({ id }) => id)), [boxes]);

  /** Changes the arrows; the boxes they go to come on the sheet with them. */
  const withArrows = (next: DiagramArrow[]): Draft => {
    const own = [...boxes];
    for (const id of new Set(next.flatMap(({ from, to }) => [from, to]))) {
      if (own.some((box) => box.id === id)) continue;
      const text = question.boxes.find((box) => box.id === id)?.text ?? "";
      const at = freePlace(
        SHEET,
        { w: widthOf(text), h: BOX_HEIGHT },
        boxesOn(question, own),
      );
      own.push({ id, ...at });
    }
    return { ...draft, boxes: own, arrows: next };
  };
  const remove = (what: Selected) => {
    if (!what) return;
    if ("arrow" in what)
      change({ ...draft, arrows: arrows.filter((_, n) => n !== what.arrow) });
    else if (pick)
      change({
        ...draft,
        boxes: boxes.filter(({ id }) => id !== what.box),
        arrows: arrows.filter(({ from, to }) => from !== what.box && to !== what.box),
      });
    setSelected(null);
    setStart(null);
  };
  /** What an arrow does, to choose where it is. `all` are the arrows with it. */
  const askWord = (all: DiagramArrow[], n: number, at: { x: number; y: number }) =>
    showMenu({
      ...at,
      entries: [
        ...question.words.map((word) => ({
          label: word,
          checked: all[n]!.word === word,
          onSelect: () =>
            change(
              withArrows(all.map((one, i) => (i === n ? { ...one, word } : one))),
              `word-${n}`,
            ),
        })),
        ...(question.words.length ? (["separator"] as const) : []),
        {
          label: t("Remove the arrow"),
          onSelect: () =>
            change({ ...draft, arrows: all.filter((_, i) => i !== n) }, `word-${n}`),
        },
      ],
    });
  const connect = (from: string, to: string) => {
    setStart(null);
    const between = (one: DiagramArrow) =>
      (one.from === from && one.to === to) ||
      (!question.way && one.from === to && one.to === from);
    // One that says nothing yet, or never will, is that arrow already.
    const same = arrows.findIndex((one) => between(one) && !one.word);
    const all = same < 0 ? [...arrows, { from, to, word: "" }] : arrows;
    const n = same < 0 ? all.length - 1 : same;
    if (same < 0) change({ ...draft, arrows: all }, `word-${n}`);
    setSelected({ arrow: n });
    if (!question.words.length) return;
    // Where its word will be, once it is drawn.
    requestAnimationFrame(() => {
      const word = root.current?.querySelectorAll(".sk-quiz-arrow-word")[n];
      if (!word) return;
      const { left, bottom } = word.getBoundingClientRect();
      askWord(all, n, { x: left, y: bottom + 4 });
    });
  };
  const add = (id: string, at: Point | null) => {
    const text = question.boxes.find((box) => box.id === id)?.text ?? "";
    const size = { w: widthOf(text), h: BOX_HEIGHT };
    const sheet = root.current?.querySelector<HTMLElement>("[data-sheet]");
    let to: Point | null = null;
    if (at) {
      const on = sheet?.getBoundingClientRect();
      if (!on || at.x < on.left || at.x > on.right || at.y < on.top || at.y > on.bottom)
        return;
      const scale = on.width / sheet!.offsetWidth;
      const all = boxesOn(question, boxes);
      const runs = runsOn(question, draft, all).map(({ run }) => run);
      const shown = viewOf(all, runs, true);
      const keep = (value: number, low: number, high: number) =>
        Math.round(Math.max(low, Math.min(high, value)));
      to = {
        x: keep(
          (at.x - on.left) / scale + shown.x - size.w / 2,
          shown.x + 4,
          shown.x + shown.w - size.w - 4,
        ),
        y: keep(
          (at.y - on.top) / scale + shown.y - size.h / 2,
          shown.y + 4,
          shown.y + shown.h - size.h - 4,
        ),
      };
    }
    change({
      ...draft,
      boxes: [
        ...boxes,
        { id, ...(to ?? freePlace(SHEET, size, boxesOn(question, boxes))) },
      ],
    });
  };

  const actions: Actions = {
    tool,
    start,
    selected,
    onSelect: (next) => {
      setSelected(next);
      if (!next) setStart(null);
    },
    onBox: (id) => {
      if (tool === "move") setSelected({ box: id });
      else if (start === null) {
        setStart(id);
        setSelected({ box: id });
      } else if (start === id) {
        setStart(null);
        setSelected(null);
      } else connect(start, id);
    },
    onArrow: (n, at) => {
      setStart(null);
      setSelected({ arrow: n });
      askWord(arrows, n, { x: at.left, y: at.bottom + 4 });
    },
    onConnect: connect,
    onMove: (id, to, last) => {
      if (last) return;
      change(
        {
          ...draft,
          boxes: boxes.map((one) => (one.id === id ? { id, ...to } : one)),
        },
        `move-${id}`,
      );
    },
    onRemove: () => remove(selected),
  };
  const removable = selected !== null && ("arrow" in selected || pick);
  const drawing = view === "drawing" && !disabled;
  const tray = pick && !disabled && (
    <Tray question={question} used={used} onAdd={add} />
  );
  const tools = (
    <div className="sk-quiz-tools sk-quiz-diagram-tools">
      {(
        [
          ["arrow", Spline, t("Draw an arrow")],
          ["move", Move, t("Move a box")],
        ] as const
      ).map(([own, Icon, name]) => (
        <button
          key={own}
          type="button"
          className="sk-quiz-tool"
          title={name}
          aria-label={name}
          aria-pressed={tool === own}
          onClick={() => {
            setTool(own);
            setStart(null);
          }}
        >
          <Icon size={16} aria-hidden />
        </button>
      ))}
      <button
        type="button"
        className="sk-quiz-tool"
        title={t("Remove")}
        aria-label={t("Remove")}
        disabled={!removable}
        onClick={() => remove(selected)}
      >
        <Trash2 size={16} aria-hidden />
      </button>
      <button
        type="button"
        className="sk-quiz-tool"
        title={t("Undo")}
        aria-label={t("Undo")}
        disabled={!undo}
        onClick={() => {
          setSelected(null);
          setStart(null);
          undo?.();
        }}
      >
        <Undo2 size={16} aria-hidden />
      </button>
    </div>
  );
  return (
    <div className="sk-quiz-work sk-quiz-drawing" ref={root}>
      {tray && (slot ? createPortal(tray, slot) : tray)}
      <Drawing
        question={question}
        draft={draft}
        found={evidence}
        actions={drawing ? actions : undefined}
        label={t("Your diagram")}
      >
        {drawing && tools}
      </Drawing>
      <div className="sk-quiz-views" role="group" aria-label={t("How you see it")}>
        {(
          [
            ["drawing", t("Drawing")],
            ["list", t("List")],
          ] as const
        ).map(([own, name]) => (
          <button
            key={own}
            type="button"
            aria-pressed={view === own}
            onClick={() => {
              setView(own);
              setSelected(null);
              setStart(null);
            }}
          >
            {name}
          </button>
        ))}
        {drawing && (
          <span className="sk-quiz-muted">
            {start
              ? t("Now click the box it goes to.")
              : t("Drag from one box to another, or click both.")}
          </span>
        )}
      </div>
      {view === "list" && (
        <List
          question={question}
          draft={draft}
          marks={evidence?.arrows}
          disabled={disabled}
          onChange={(next) => change(withArrows(next))}
        />
      )}
    </div>
  );
}
