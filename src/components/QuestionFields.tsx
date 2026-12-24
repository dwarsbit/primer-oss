import {
  lazy,
  Suspense,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Braces, Check, GripVertical, MessageSquareText, Plus, X } from "lucide-react";
import type {
  QuestionCheckResponse,
  TeacherExercise,
  TeacherQuestion,
  TeacherQuizItem,
} from "@scholarkit/contracts";
import { quizBlanks } from "@scholarkit/contracts";
import { cn } from "@scholarkit/editor/lib/cn";
import { t } from "@scholarkit/i18n";
import {
  arrayMove,
  Equation,
  parseNumber,
  SortableRows,
  splitMath,
  TextWithMath,
  useSortableRow,
} from "@scholarkit/quiz";

// The engines and editors of Automata and Logic load with the first question that needs them.
const WorkedFields = lazy(() => import("./WorkedFields"));

type Of<K extends TeacherQuestion["kind"]> = Extract<TeacherQuestion, { kind: K }>;

/** A text field that grows with what is in it. */
export function Area({
  label,
  hint,
  value,
  onChange,
  placeholder,
  maxLength,
  rows = 1,
  autoFocus,
  className,
  areaRef,
}: {
  label: string;
  /** Beside the label: how to write something. */
  hint?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  maxLength: number;
  rows?: number;
  autoFocus?: boolean;
  className?: string;
  areaRef?: React.RefObject<HTMLTextAreaElement | null>;
}) {
  const own = useRef<HTMLTextAreaElement>(null);
  const field = areaRef ?? own;
  useLayoutEffect(() => {
    const area = field.current;
    if (!area) return;
    const fit = () => {
      area.style.height = "auto";
      area.style.height = `${area.scrollHeight + 2}px`;
    };
    fit();
    // Beside a picture that loads, or in a window that changes, its lines wrap elsewhere.
    let width = area.clientWidth;
    const watch = new ResizeObserver(() => {
      if (area.clientWidth === width) return;
      width = area.clientWidth;
      fit();
    });
    watch.observe(area);
    return () => watch.disconnect();
  }, [field, value]);
  return (
    <label className={cn("block", className)}>
      <span className="quiz-label">
        {label}
        {hint && <span className="ml-auto max-sm:hidden">{hint}</span>}
      </span>
      <textarea
        ref={field}
        className="quiz-field"
        // The label's own words: not the hint beside them or the math under the field.
        aria-label={label}
        rows={rows}
        autoFocus={autoFocus}
        maxLength={maxLength}
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
      <MathPreview text={value} />
    </label>
  );
}

/** Text with math as students see it, while there is math in it. */
function MathPreview({ text }: { text: string }) {
  if (!splitMath(text).some((part) => part.math)) return null;
  return (
    <span className="mt-1 block text-[13px] whitespace-pre-wrap text-muted-foreground">
      <TextWithMath text={text} />
    </span>
  );
}

function Line({
  label,
  value,
  onChange,
  placeholder,
  maxLength,
  onEnter,
  className,
  invalid,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  maxLength: number;
  onEnter?: () => void;
  className?: string;
  invalid?: boolean;
}) {
  return (
    <input
      className={className}
      aria-label={label}
      aria-invalid={invalid || undefined}
      value={value}
      maxLength={maxLength}
      placeholder={placeholder}
      autoComplete="off"
      onChange={(event) => onChange(event.target.value)}
      onKeyDown={(event) => {
        if (event.key !== "Enter" || event.nativeEvent.isComposing || !onEnter) return;
        event.preventDefault();
        onEnter();
      }}
    />
  );
}

/**
 * Rows of answers, steps or pairs. Enter goes to the next row, and makes one after the last.
 */
function useRows(count: number, most: number, add: () => void) {
  const list = useRef<HTMLDivElement>(null);
  const wanted = useRef<number | null>(null);
  useLayoutEffect(() => {
    if (wanted.current === null || !list.current) return;
    const row = list.current.querySelectorAll("[data-row]")[wanted.current];
    wanted.current = null;
    row?.querySelector("input")?.focus();
  }, [count]);
  const addRow = () => {
    if (count >= most) return;
    wanted.current = count;
    add();
  };
  const next = (n: number) => {
    const row = list.current?.querySelectorAll("[data-row]")[n + 1];
    if (row) row.querySelector("input")?.focus();
    else addRow();
  };
  return { list, addRow, next, full: count >= most };
}

function AddRow({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" className="quiz-add-row" onClick={onClick}>
      <Plus className="size-3.5" aria-hidden />
      {label}
    </button>
  );
}

function RemoveRow({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      className="quiz-icon"
      aria-label={label}
      title={label}
      onClick={onClick}
    >
      <X className="size-3.5" aria-hidden />
    </button>
  );
}

function ChoiceFields({
  question,
  onChange,
}: {
  question: Of<"choice">;
  onChange: (question: TeacherQuestion) => void;
}) {
  const { choices } = question;
  const set = (next: typeof choices) => onChange({ ...question, choices: next });
  const { list, addRow, next, full } = useRows(choices.length, 8, () =>
    set([...choices, { text: "", right: false, note: "" }]),
  );
  // The rows whose note was asked for and is still empty.
  const [noting, setNoting] = useState<number | null>(null);
  const change = (n: number, to: Partial<(typeof choices)[number]>) =>
    set(choices.map((one, at) => (at === n ? { ...one, ...to } : one)));
  return (
    <div>
      <span className="quiz-label">{t("Answers. Tick what's right.")}</span>
      <div ref={list} className="grid gap-1.5">
        {choices.map((choice, n) => (
          <div key={n} data-row className="quiz-row">
            <button
              type="button"
              role="checkbox"
              aria-checked={choice.right}
              aria-label={t("Answer {number} is right", { number: n + 1 })}
              className="quiz-tick"
              onClick={() => change(n, { right: !choice.right })}
            >
              {choice.right && <Check className="size-3" aria-hidden />}
            </button>
            <div className="min-w-0 flex-1">
              <Line
                className="quiz-line"
                label={t("Answer {number}", { number: n + 1 })}
                placeholder={t("Answer {number}", { number: n + 1 })}
                value={choice.text}
                maxLength={500}
                onChange={(text) => change(n, { text })}
                onEnter={() => next(n)}
              />
              <MathPreview text={choice.text} />
              {(choice.note || noting === n) && (
                <span className="flex items-baseline gap-1 text-xs text-muted-foreground">
                  <span className="flex-none">{t("If picked:")}</span>
                  <input
                    className="quiz-line text-xs"
                    aria-label={t("Note for students who pick answer {number}", {
                      number: n + 1,
                    })}
                    placeholder={t("What to tell a student who picks this")}
                    // Asked for with its button.
                    autoFocus={noting === n && !choice.note}
                    maxLength={500}
                    value={choice.note}
                    onChange={(event) => {
                      setNoting(n);
                      change(n, { note: event.target.value });
                    }}
                  />
                </span>
              )}
            </div>
            {!choice.note && noting !== n && (
              <button
                type="button"
                className="quiz-icon"
                aria-label={t("Add a note for students who pick this")}
                title={t("Add a note for students who pick this")}
                onClick={() => setNoting(n)}
              >
                <MessageSquareText className="size-3.5" aria-hidden />
              </button>
            )}
            <RemoveRow
              label={t("Remove answer {number}", { number: n + 1 })}
              onClick={() => {
                setNoting(null);
                set(choices.toSpliced(n, 1));
              }}
            />
          </div>
        ))}
      </div>
      {!full && <AddRow label={t("Add an answer")} onClick={addRow} />}
    </div>
  );
}

function ShortFields({
  question,
  onChange,
}: {
  question: Of<"short">;
  onChange: (question: TeacherQuestion) => void;
}) {
  const { points } = question;
  const set = (next: string[]) => onChange({ ...question, points: next });
  const { list, addRow, next, full } = useRows(points.length, 10, () =>
    set([...points, ""]),
  );
  return (
    <>
      <Area
        label={t("A good answer, for students to compare theirs with")}
        value={question.answer}
        maxLength={4000}
        rows={2}
        onChange={(answer) => onChange({ ...question, answer })}
      />
      <div>
        <span className="quiz-label">
          {t("What a good answer has. Students tick what theirs has.")}
        </span>
        <div ref={list} className="grid gap-1.5">
          {points.map((point, n) => (
            <div key={n} data-row className="quiz-row">
              <Line
                className="quiz-line flex-1"
                label={t("Point {number}", { number: n + 1 })}
                placeholder={t("Such as names a follow-up test")}
                value={point}
                maxLength={300}
                onChange={(text) => set(points.with(n, text))}
                onEnter={() => next(n)}
              />
              <RemoveRow
                label={t("Remove point {number}", { number: n + 1 })}
                onClick={() => set(points.toSpliced(n, 1))}
              />
            </div>
          ))}
        </div>
        {!full && <AddRow label={t("Add a point")} onClick={addRow} />}
      </div>
    </>
  );
}

function BlanksFields({
  question,
  onChange,
}: {
  question: Of<"blanks">;
  onChange: (question: TeacherQuestion) => void;
}) {
  const area = useRef<HTMLTextAreaElement>(null);
  const { parts, gaps } = quizBlanks(question.text);
  /** Turns the words picked in the text into a blank, or puts one in to type its answer. */
  const blank = () => {
    const field = area.current;
    if (!field) return;
    const { selectionStart: from, selectionEnd: to, value } = field;
    const picked = value.slice(from, to).replace(/[{}]/g, "");
    onChange({
      ...question,
      text: `${value.slice(0, from)}{{${picked}}}${value.slice(to)}`,
    });
    requestAnimationFrame(() => {
      field.focus();
      const at = from + 2;
      field.setSelectionRange(at, at + picked.length);
    });
  };
  return (
    <div>
      <Area
        areaRef={area}
        label={t("Text")}
        value={question.text}
        maxLength={4000}
        rows={2}
        placeholder={t("Independence is about how the data were {blank}.", {
          blank: `{{${t("collected")}}}`,
        })}
        onChange={(text) => onChange({ ...question, text })}
      />
      <div className="mt-1.5 flex flex-wrap items-center gap-2">
        <button
          type="button"
          className="quiz-pill"
          // The words stay picked in the text.
          onMouseDown={(event) => event.preventDefault()}
          onClick={blank}
        >
          <Braces aria-hidden />
          {t("Make a blank")}
        </button>
        <span className="text-xs text-muted-foreground">
          {t("Select a word first. A bar gives a blank more right answers:")}{" "}
          <code>{"{{collected|gathered}}"}</code>
        </span>
      </div>
      {gaps.length > 0 && (
        <p className="mt-2 text-[13px] leading-6 whitespace-pre-wrap text-muted-foreground">
          {parts.map((part, n) => (
            <span key={n}>
              <TextWithMath text={part} />
              {gaps[n] && (
                <span className="rounded border border-tint-edge bg-tint-soft px-1.5 py-0.5 text-tint-foreground">
                  {gaps[n].join(" / ")}
                </span>
              )}
            </span>
          ))}
        </p>
      )}
    </div>
  );
}

/** A number as it is typed, and its value once it reads as one. */
function NumberLine({
  label,
  value,
  empty,
  onChange,
}: {
  label: string;
  value: number | null;
  /** What an empty field stands for. */
  empty: number | null;
  onChange: (value: number | null) => void;
}) {
  const [text, setText] = useState(value === null || value === empty ? "" : `${value}`);
  const read = text.trim() ? parseNumber(text) : empty;
  return (
    <label className="block w-32">
      <span className="quiz-label">{label}</span>
      <Line
        className="quiz-field"
        label={label}
        value={text}
        maxLength={40}
        placeholder={empty === null ? "" : `${empty}`}
        invalid={text.trim() !== "" && read === null}
        onChange={(next) => {
          setText(next);
          onChange(next.trim() ? parseNumber(next) : empty);
        }}
      />
    </label>
  );
}

function NumberFields({
  question,
  onChange,
}: {
  question: Of<"number">;
  onChange: (question: TeacherQuestion) => void;
}) {
  return (
    <div className="flex flex-wrap gap-3">
      <NumberLine
        label={t("Answer")}
        value={question.value}
        empty={null}
        onChange={(value) => onChange({ ...question, value })}
      />
      <label className="block w-32">
        <span className="quiz-label">{t("Unit, if any")}</span>
        <Line
          className="quiz-field"
          label={t("Unit, if any")}
          value={question.unit}
          maxLength={40}
          onChange={(unit) => onChange({ ...question, unit })}
        />
      </label>
      <NumberLine
        label={t("Give or take")}
        value={question.tolerance}
        empty={0}
        onChange={(value) => onChange({ ...question, tolerance: Math.abs(value ?? 0) })}
      />
    </div>
  );
}

function OrderFields({
  question,
  onChange,
}: {
  question: Of<"order">;
  onChange: (question: TeacherQuestion) => void;
}) {
  const { items } = question;
  const set = (next: string[]) => onChange({ ...question, items: next });
  const { list, addRow, next, full } = useRows(items.length, 10, () =>
    set([...items, ""]),
  );
  return (
    <div>
      <span className="quiz-label">
        {t("Steps, in the right order. Students get them shuffled.")}
      </span>
      <SortableRows
        ids={items.map((_, n) => `step-${n}`)}
        nameOf={(id) => items[Number(id.slice(5))] ?? ""}
        onMove={(from, to) => set(arrayMove(items, from, to))}
      >
        <div ref={list} className="grid gap-1.5">
          {items.map((item, n) => (
            <StepRow
              key={n}
              n={n}
              value={item}
              onChange={(text) => set(items.with(n, text))}
              onEnter={() => next(n)}
              onRemove={() => set(items.toSpliced(n, 1))}
            />
          ))}
        </div>
      </SortableRows>
      {!full && <AddRow label={t("Add a step")} onClick={addRow} />}
    </div>
  );
}

function StepRow({
  n,
  value,
  onChange,
  onEnter,
  onRemove,
}: {
  n: number;
  value: string;
  onChange: (value: string) => void;
  onEnter: () => void;
  onRemove: () => void;
}) {
  const { row, handle } = useSortableRow(`step-${n}`);
  return (
    <div {...row} data-row className="quiz-row">
      <button
        type="button"
        className="quiz-icon quiz-grip"
        {...handle}
        aria-label={t("Move step {number}", { number: n + 1 })}
      >
        <GripVertical className="size-3.5" aria-hidden />
      </button>
      <span className="w-4 flex-none text-center text-muted-foreground tabular-nums">
        {n + 1}
      </span>
      <Line
        className="quiz-line flex-1"
        label={t("Step {number}", { number: n + 1 })}
        value={value}
        maxLength={500}
        onChange={onChange}
        onEnter={onEnter}
      />
      <RemoveRow
        label={t("Remove step {number}", { number: n + 1 })}
        onClick={onRemove}
      />
    </div>
  );
}

function MatchFields({
  question,
  onChange,
}: {
  question: Of<"match">;
  onChange: (question: TeacherQuestion) => void;
}) {
  const { pairs } = question;
  const set = (next: typeof pairs) => onChange({ ...question, pairs: next });
  const { list, addRow, next, full } = useRows(pairs.length, 10, () =>
    set([...pairs, { left: "", right: "" }]),
  );
  return (
    <div>
      <span className="quiz-label">
        {t("Pairs. Students get the right side shuffled.")}
      </span>
      <div ref={list} className="grid gap-1.5">
        {pairs.map((pair, n) => (
          <div key={n} data-row className="quiz-row">
            <Line
              className="quiz-line flex-1"
              label={t("Left side of pair {number}", { number: n + 1 })}
              placeholder={t("Left")}
              value={pair.left}
              maxLength={300}
              onChange={(left) => set(pairs.with(n, { ...pair, left }))}
            />
            <span className="h-4 w-px flex-none bg-border" aria-hidden />
            <Line
              className="quiz-line flex-1"
              label={t("Right side of pair {number}", { number: n + 1 })}
              placeholder={t("Goes with it")}
              value={pair.right}
              maxLength={300}
              onChange={(right) => set(pairs.with(n, { ...pair, right }))}
              onEnter={() => next(n)}
            />
            <RemoveRow
              label={t("Remove pair {number}", { number: n + 1 })}
              onClick={() => set(pairs.toSpliced(n, 1))}
            />
          </div>
        ))}
      </div>
      {!full && <AddRow label={t("Add a pair")} onClick={addRow} />}
    </div>
  );
}

/** A question's answer, in its kind's own fields. */
function AnswerFields({
  question,
  before,
  check,
  onChange,
}: {
  question: TeacherQuestion;
  before: readonly TeacherQuestion[];
  check: QuestionCheckResponse | undefined;
  onChange: (question: TeacherQuestion) => void;
}): ReactNode {
  switch (question.kind) {
    case "choice":
      return <ChoiceFields question={question} onChange={onChange} />;
    case "short":
      return <ShortFields question={question} onChange={onChange} />;
    case "blanks":
      return <BlanksFields question={question} onChange={onChange} />;
    case "number":
      return <NumberFields question={question} onChange={onChange} />;
    case "equation":
      return (
        <div>
          <span className="quiz-label">
            {t("Right answer. Other ways to write it count too.")}
          </span>
          <Equation
            latex={question.latex}
            onChange={(latex) => onChange({ ...question, latex: latex.slice(0, 600) })}
          />
        </div>
      );
    case "order":
      return <OrderFields question={question} onChange={onChange} />;
    case "match":
      return <MatchFields question={question} onChange={onChange} />;
    default:
      return (
        <Suspense
          fallback={
            <p className="text-xs text-muted-foreground" role="status">
              {t("Loading…")}
            </p>
          }
        >
          <WorkedFields
            question={question}
            before={before}
            check={check}
            onChange={onChange}
          />
        </Suspense>
      );
  }
}

export const mathHint = () =>
  t("Math goes between dollar signs: {example}", { example: "$x^2$" });

/** Everything to write for one question. */
export function QuestionFields({
  question,
  before,
  check,
  picture,
  fresh,
  onChange,
}: {
  question: TeacherQuestion;
  /** The questions before it in its exercise. */
  before: readonly TeacherQuestion[];
  /** What our engines say of it, when they mark it. */
  check: QuestionCheckResponse | undefined;
  /** The question's picture, under its text. */
  picture: ReactNode;
  /** Just added: the first field takes the focus. */
  fresh: boolean;
  onChange: (question: TeacherQuestion) => void;
}) {
  return (
    <div className="grid gap-3">
      <Area
        label={question.kind === "blanks" ? t("Question, if any") : t("Question")}
        hint={mathHint()}
        autoFocus={fresh}
        value={question.prompt}
        maxLength={4000}
        placeholder={question.kind === "blanks" ? t("Fill in the blanks.") : undefined}
        onChange={(prompt) => onChange({ ...question, prompt })}
      />
      {picture}
      <AnswerFields
        question={question}
        before={before}
        check={check}
        onChange={onChange}
      />
      <div className="grid gap-3 sm:grid-cols-2">
        <Area
          label={t("Why it's right, shown after answering")}
          value={question.solution}
          maxLength={4000}
          rows={2}
          onChange={(solution) => onChange({ ...question, solution })}
        />
        <Area
          label={t("Hint, shown when asked for")}
          value={question.hint}
          maxLength={1000}
          rows={2}
          onChange={(hint) => onChange({ ...question, hint })}
        />
      </div>
    </div>
  );
}

/** What an exercise's questions are about. */
export function ExerciseFields({
  exercise,
  picture,
  fresh,
  onChange,
}: {
  exercise: TeacherExercise;
  picture: ReactNode;
  fresh: boolean;
  onChange: (exercise: TeacherQuizItem) => void;
}) {
  return (
    <div className="grid gap-3">
      <label className="block">
        <span className="quiz-label">{t("Title, if any")}</span>
        <Line
          className="quiz-field"
          label={t("Title, if any")}
          value={exercise.title}
          maxLength={200}
          onChange={(title) => onChange({ ...exercise, title })}
        />
      </label>
      <Area
        label={t("Text the questions are about")}
        hint={mathHint()}
        autoFocus={fresh}
        value={exercise.text}
        maxLength={8000}
        rows={3}
        onChange={(text) => onChange({ ...exercise, text })}
      />
      {picture}
    </div>
  );
}
