import { lazy, Suspense, useState } from "react";
import { Pencil, Plus, Workflow, X } from "lucide-react";
import {
  DIAGRAM_MOST,
  type QuestionCheckResponse,
  type TeacherQuestion,
} from "@scholarkit/contracts";
import { BUTTON } from "@scholarkit/editor/components/Dialog";
import { cn } from "@scholarkit/editor/lib/cn";
import { t } from "@scholarkit/i18n";
import { DiagramShown, TextWithMath } from "@scholarkit/quiz";
import { Checked, Pick, Toggle } from "./WorkedPick";

const DiagramEdit = lazy(() => import("./DiagramEdit"));

type Diagram = Extract<TeacherQuestion, { kind: "diagram" }>;

const same = (one: string, other: string) =>
  one.trim().toLowerCase() === other.trim().toLowerCase();

/** The words or boxes that are in the drawing, and wrong ones to add to them. */
function Extras({
  label,
  right,
  extra,
  most,
  length,
  add,
  onChange,
}: {
  label: string;
  /** Those from the drawing, which only change there. */
  right: string[];
  extra: string[];
  most: number;
  length: number;
  add: string;
  onChange: (extra: string[]) => void;
}) {
  const [typed, setTyped] = useState("");
  const keep = () => {
    const text = typed.trim();
    if (text && ![...right, ...extra].some((one) => same(one, text)))
      onChange([...extra, text]);
    setTyped("");
  };
  return (
    <div>
      <span className="quiz-label">{label}</span>
      <ul className="worked-chips">
        {right.map((text) => (
          <li key={text}>
            <TextWithMath text={text} />
          </li>
        ))}
        {extra.map((text) => (
          <li key={text} data-wrong>
            <TextWithMath text={text} />
            <button
              type="button"
              className="icon-button size-6"
              aria-label={t("Remove {name}", { name: text })}
              onClick={() => onChange(extra.filter((one) => one !== text))}
            >
              <X className="size-3.5" aria-hidden />
            </button>
          </li>
        ))}
        {extra.length < most && (
          <li data-new>
            <input
              className="quiz-line"
              aria-label={add}
              placeholder={add}
              value={typed}
              maxLength={length}
              onChange={(event) => setTyped(event.target.value)}
              onKeyDown={(event) => {
                if (event.key !== "Enter") return;
                event.preventDefault();
                keep();
              }}
              onBlur={keep}
            />
            <button
              type="button"
              className="icon-button size-6"
              aria-label={t("Add")}
              onClick={keep}
            >
              <Plus className="size-3.5" aria-hidden />
            </button>
          </li>
        )}
      </ul>
    </div>
  );
}

/** What a teacher makes for a diagram to draw: the right one, and what students get to start. */
export default function DiagramFields({
  question,
  check,
  onChange,
}: {
  question: Diagram;
  check: QuestionCheckResponse | undefined;
  onChange: (question: TeacherQuestion) => void;
}) {
  const [open, setOpen] = useState(false);
  const { boxes, arrows, extraWords, extraBoxes, pick, wordsCount, wayCounts } =
    question;
  const words = [
    ...new Map(
      arrows
        .map(({ word }) => word.trim())
        .filter(Boolean)
        .map((word) => [word.toLowerCase(), word]),
    ).values(),
  ];
  const headless = arrows.length > 0 && !wayCounts;
  return (
    <>
      <div>
        <span className="quiz-label">
          {t("Right answer, as you draw it")}
          <button
            type="button"
            className={cn(BUTTON, "ml-auto flex items-center gap-1.5")}
            onClick={() => setOpen(true)}
          >
            {boxes.length ? (
              <Pencil className="size-3.5" aria-hidden />
            ) : (
              <Workflow className="size-3.5" aria-hidden />
            )}
            {boxes.length ? t("Edit the diagram") : t("Draw the diagram")}
          </button>
        </span>
        {boxes.length > 0 && (
          <DiagramShown
            question={{
              kind: "diagram",
              boxes: boxes.map(({ id, text, x, y, w, h }) => ({
                id,
                text,
                at: { x, y, w, h },
              })),
              words,
              way: wayCounts,
            }}
            draft={{
              kind: "diagram",
              boxes: boxes.map(({ id, x, y }) => ({ id, x, y })),
              arrows,
            }}
          />
        )}
      </div>
      {boxes.length > 0 && <Checked question={question} check={check} />}
      <Pick
        label={t("Students get")}
        value={pick ? "list" : "place"}
        options={[
          ["place", t("The boxes in place")],
          ["list", t("A list to pick from")],
        ]}
        onChange={(next) => onChange({ ...question, pick: next === "list" })}
      />
      {pick && boxes.length > 0 && (
        <Extras
          label={t("Boxes in the list, from your drawing")}
          right={boxes.map(({ text }) => text)}
          extra={extraBoxes}
          most={DIAGRAM_MOST.extraBoxes}
          length={DIAGRAM_MOST.text}
          add={t("One that doesn't belong")}
          onChange={(next) => onChange({ ...question, extraBoxes: next })}
        />
      )}
      {words.length > 0 && wordsCount && (
        <Extras
          label={t("Words for the arrows, from your drawing")}
          right={words}
          extra={extraWords}
          most={DIAGRAM_MOST.words}
          length={DIAGRAM_MOST.word}
          add={t("One that's wrong")}
          onChange={(next) => onChange({ ...question, extraWords: next })}
        />
      )}
      <div className="grid gap-3 border-t pt-3">
        {words.length > 0 && (
          <Toggle
            on={wordsCount}
            label={t("The words on the arrows count")}
            onChange={(next) => onChange({ ...question, wordsCount: next })}
          />
        )}
        <Toggle
          on={wayCounts}
          label={t("The way an arrow points counts")}
          onChange={(next) => onChange({ ...question, wayCounts: next })}
        />
        {headless && (
          <p className="text-xs text-muted-foreground">
            {t("Students draw lines without a head.")}
          </p>
        )}
      </div>
      {open && (
        <Suspense fallback={null}>
          <DiagramEdit
            drawn={question}
            onSave={(drawn) => onChange({ ...question, ...drawn })}
            onClose={() => setOpen(false)}
          />
        </Suspense>
      )}
    </>
  );
}
