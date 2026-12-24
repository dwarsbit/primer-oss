import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  Copy,
  FileUp,
  GripVertical,
  ImagePlus,
  LoaderCircle,
  NotebookPen,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import {
  isWorked,
  PRIMER_QUIZ_MOST_QUESTIONS,
  PRIMER_QUIZ_PICTURE_BYTES,
  questionsOf,
  quizPicturePath,
  teacherQuestionKinds,
  type QuizPicture,
  type TeacherQuestion,
  type TeacherQuestionKind,
  type TeacherQuizContent,
  type TeacherQuizItem,
} from "@scholarkit/contracts";
import { useAccountPlan } from "@scholarkit/account-menu";
import { BUTTON, messageOf } from "@scholarkit/editor/components/Dialog";
import { cn } from "@scholarkit/editor/lib/cn";
import { t } from "@scholarkit/i18n";
import { openContextMenu } from "@scholarkit/menu";
import { Switch } from "@scholarkit/settings";
import {
  ASKED_KINDS,
  partLetter,
  SortableRows,
  TextWithMath,
  useSortableRow,
} from "@scholarkit/quiz";
import {
  changeItem,
  copyItem,
  insertItem,
  itemTitle,
  moveItem,
  newExercise,
  newQuestion,
  problemText,
  removeItem,
  spotOf,
  type Spot,
  unfinished,
  type WorkChecks,
} from "@/lib/quiz-edit";
import { useWorked } from "@/lib/worked";
import { Area, ExerciseFields, QuestionFields } from "./QuestionFields";

/** How long a deleted question can be brought back. */
const UNDO_MS = 12_000;

/** What every question on the page can do. */
type Page = {
  content: TeacherQuizContent;
  /** The question or exercise being written, or null. */
  open: string | null;
  /** The one just added. */
  fresh: string | null;
  problems: Map<string, string>;
  /** What our engines say of the questions they mark. */
  checks: WorkChecks;
  /** The kinds that can be added here. */
  kinds: readonly TeacherQuestionKind[];
  full: boolean;
  onOpen: (id: string | null) => void;
  onChange: (id: string, change: (item: TeacherQuizItem) => TeacherQuizItem) => void;
  onAdd: (item: TeacherQuizItem, spot: Spot) => void;
  onRemove: (item: TeacherQuizItem) => void;
  onMove: (exercise: string | null, from: number, to: number) => void;
  addPicture: (file: File) => Promise<string>;
};

/**
 * A quiz on one page: every question a row that opens where it is, exercises with their own
 * questions inside, and what can be added below.
 */
export function QuizEditor({
  content,
  checks,
  onEdit,
  addPicture,
  shuffle,
  onShuffle,
  onDraft,
  onImport,
}: {
  content: TeacherQuizContent;
  /** What our engines say of the questions they mark. */
  checks: WorkChecks;
  onEdit: (change: (content: TeacherQuizContent) => TeacherQuizContent) => void;
  /** Uploads a picture for this quiz; gives its id. */
  addPicture: (file: File) => Promise<string>;
  /** Whether each student gets the choices in another order. */
  shuffle: boolean;
  onShuffle: (shuffle: boolean) => void;
  /** Opens Draft questions, and Import questions. */
  onDraft: () => void;
  onImport: () => void;
}) {
  const plan = useAccountPlan();
  const [open, setOpen] = useState<string | null>(null);
  const [fresh, setFresh] = useState<string | null>(null);
  const [removed, setRemoved] = useState<{ item: TeacherQuizItem; spot: Spot } | null>(
    null,
  );
  useEffect(() => {
    if (!removed) return;
    const timer = setTimeout(() => setRemoved(null), UNDO_MS);
    return () => clearTimeout(timer);
  }, [removed]);

  const worked = useWorked();
  const problems = useMemo(() => {
    const kinds = new Map<string, TeacherQuizItem["kind"]>(
      [...content.items, ...questionsOf(content.items)].map((one) => [
        one.id,
        one.kind,
      ]),
    );
    const found = new Map<string, string>();
    for (const { id, problem } of unfinished(content, checks))
      if (id && !found.has(id))
        found.set(id, problemText(problem, kinds.get(id) ?? null));
    return found;
  }, [content, checks]);

  const page: Page = {
    content,
    open,
    fresh,
    problems,
    checks,
    kinds: teacherQuestionKinds.filter((kind) => worked || !isWorked({ kind })),
    full: questionsOf(content.items).length >= PRIMER_QUIZ_MOST_QUESTIONS,
    onOpen: (id) => {
      setFresh(null);
      setOpen(id);
    },
    onChange: (id, change) => onEdit((now) => changeItem(now, id, change)),
    onAdd: (item, spot) => {
      onEdit((now) => insertItem(now, item, spot));
      setFresh(item.id);
      setOpen(item.id);
    },
    onRemove: (item) => {
      const spot = spotOf(content, item.id);
      if (!spot) return;
      onEdit((now) => removeItem(now, item.id));
      setRemoved({ item, spot });
      // An exercise stays open when one of its questions goes.
      setOpen(spot.exercise);
    },
    onMove: (exercise, from, to) => onEdit((now) => moveItem(now, exercise, from, to)),
    addPicture,
  };

  return (
    <div className="page-column quiz-page">
      <Area
        label={t("What students read before they start, if anything")}
        value={content.description}
        maxLength={2000}
        onChange={(description) => onEdit((now) => ({ ...now, description }))}
      />
      <Items page={page} items={content.items} exercise={null} />
      <Add page={page} exercise={null} at={content.items.length}>
        <button
          type="button"
          className={cn(BUTTON, "flex items-center gap-1.5")}
          onClick={onImport}
        >
          <FileUp className="size-3.5" aria-hidden />
          {t("Import…")}
        </button>
        <button
          type="button"
          className={cn(BUTTON, "flex items-center gap-1.5")}
          onClick={onDraft}
        >
          <Sparkles className="size-3.5" aria-hidden />
          {t("Draft questions…")}
          {(!plan || plan === "free") && (
            <span className="rounded-full border border-tint-edge bg-tint-soft px-1.5 text-[11px] text-tint-foreground">
              {t("Plus")}
            </span>
          )}
        </button>
      </Add>
      {questionsOf(content.items).some(({ kind }) => kind === "choice") && (
        <div className="flex items-center gap-2.5 px-1">
          <Switch
            checked={shuffle}
            onChange={onShuffle}
            label={t("Shuffle the answers for each student")}
          />
          <span aria-hidden>{t("Shuffle the answers for each student")}</span>
        </div>
      )}
      {removed && (
        <div className="quiz-undo" role="status">
          <span className="min-w-0 truncate">
            {removed.item.kind === "exercise"
              ? t("Exercise deleted.")
              : t("Question deleted.")}
          </span>
          <button
            type="button"
            className="font-medium text-tint-foreground hover:underline"
            onClick={() => {
              onEdit((now) => insertItem(now, removed.item, removed.spot));
              setOpen(removed.item.id);
              setRemoved(null);
            }}
          >
            {t("Undo")}
          </button>
          <button
            type="button"
            className="quiz-icon"
            aria-label={t("Close")}
            onClick={() => setRemoved(null)}
          >
            <X className="size-3.5" aria-hidden />
          </button>
        </div>
      )}
    </div>
  );
}

function Items({
  page,
  items,
  exercise,
}: {
  page: Page;
  items: TeacherQuizItem[];
  exercise: string | null;
}) {
  if (items.length === 0) return null;
  return (
    <SortableRows
      ids={items.map((item) => item.id)}
      nameOf={(id) => {
        const at = items.findIndex((item) => item.id === id);
        return at < 0 ? "" : itemTitle(items[at]) || numberOf(exercise, at);
      }}
      onMove={(from, to) => page.onMove(exercise, from, to)}
    >
      <ol className="grid gap-2">
        {items.map((item, at) => (
          <Item key={item.id} page={page} item={item} spot={{ exercise, at }} />
        ))}
      </ol>
    </SortableRows>
  );
}

/** Questions are 1, 2, 3…; an exercise's are a, b, c…. */
const numberOf = (exercise: string | null, at: number) =>
  exercise === null ? `${at + 1}` : partLetter(at);

function Item({ page, item, spot }: { page: Page; item: TeacherQuizItem; spot: Spot }) {
  const { row, handle } = useSortableRow(item.id);
  const card = useRef<HTMLLIElement | null>(null);
  const open =
    page.open === item.id ||
    (item.kind === "exercise" && item.parts.some((part) => part.id === page.open));
  const fresh = page.fresh === item.id;
  useEffect(() => {
    if (fresh) card.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [fresh]);
  const { label, icon: Icon } = ASKED_KINDS[item.kind];
  const number = numberOf(spot.exercise, spot.at);
  const problem = page.problems.get(item.id);
  const title = itemTitle(item);
  const change = (next: TeacherQuizItem) => page.onChange(item.id, () => next);

  const grip = (
    <button
      type="button"
      className="quiz-icon quiz-grip"
      {...handle}
      aria-label={t("Move question {number}", { number })}
      title={t("Drag to move")}
    >
      <GripVertical className="size-4" aria-hidden />
    </button>
  );
  const ref = (element: HTMLLIElement | null) => {
    card.current = element;
    row.ref(element);
  };

  if (!open) {
    const siblings =
      spot.exercise === null
        ? page.content.items.length
        : (
            page.content.items.find((one) => one.id === spot.exercise) as {
              parts: TeacherQuestion[];
            }
          ).parts.length;
    return (
      <li
        {...row}
        ref={ref}
        className="quiz-card quiz-closed"
        onContextMenu={(event) =>
          openContextMenu(event, [
            { label: t("Edit"), onSelect: () => page.onOpen(item.id) },
            {
              label: t("Duplicate"),
              disabled: page.full,
              onSelect: () => page.onAdd(copyItem(item), { ...spot, at: spot.at + 1 }),
            },
            {
              label: t("Move up"),
              disabled: spot.at === 0,
              onSelect: () => page.onMove(spot.exercise, spot.at, spot.at - 1),
            },
            {
              label: t("Move down"),
              disabled: spot.at === siblings - 1,
              onSelect: () => page.onMove(spot.exercise, spot.at, spot.at + 1),
            },
            "separator",
            {
              label: t("Delete"),
              destructive: true,
              onSelect: () => page.onRemove(item),
            },
          ])
        }
      >
        <button
          type="button"
          className="quiz-open"
          aria-expanded={false}
          onClick={() => page.onOpen(item.id)}
        >
          <span className="quiz-number">{number}</span>
          <Icon className="size-4 flex-none text-muted-foreground" aria-hidden />
          <span
            className={cn("min-w-0 flex-1 truncate", !title && "text-muted-foreground")}
          >
            {title ? <TextWithMath text={title} /> : t("Nothing written yet")}
          </span>
          <Unfinished item={item} page={page} problem={problem} />
          <span className="flex-none text-xs text-muted-foreground max-sm:hidden">
            {t(label)}
          </span>
        </button>
        {grip}
      </li>
    );
  }

  const picture = (
    <PictureFields
      picture={item.picture}
      onChange={(next) => page.onChange(item.id, (now) => ({ ...now, picture: next }))}
    />
  );
  return (
    <li {...row} ref={ref} className="quiz-card quiz-opened">
      <div className="flex h-8 items-center gap-2">
        <button
          type="button"
          className="quiz-close"
          aria-expanded
          title={t("Close")}
          onClick={() => page.onOpen(spot.exercise)}
        >
          <span className="quiz-number">{number}</span>
          <Icon className="size-4 flex-none" aria-hidden />
          {t(label)}
        </button>
        <span className="flex-1" />
        <AddPicture page={page} item={item} />
        <button
          type="button"
          className="quiz-icon"
          aria-label={t("Duplicate")}
          title={t("Duplicate")}
          disabled={page.full}
          onClick={() => page.onAdd(copyItem(item), { ...spot, at: spot.at + 1 })}
        >
          <Copy className="size-4" aria-hidden />
        </button>
        {grip}
        <button
          type="button"
          className="quiz-icon"
          aria-label={t("Delete")}
          title={t("Delete")}
          onClick={() => page.onRemove(item)}
        >
          <Trash2 className="size-4" aria-hidden />
        </button>
      </div>
      {item.kind === "exercise" ? (
        <>
          <ExerciseFields
            exercise={item}
            picture={picture}
            fresh={fresh}
            onChange={change}
          />
          <div className="mt-3 grid gap-2">
            <Items page={page} items={item.parts} exercise={item.id} />
            <Add page={page} exercise={item.id} at={item.parts.length} />
          </div>
        </>
      ) : (
        <QuestionFields
          question={item}
          before={page.content.items
            .flatMap((one) =>
              one.kind === "exercise" && one.id === spot.exercise ? one.parts : [],
            )
            .slice(0, spot.at)}
          check={page.checks.get(item.id)}
          picture={picture}
          fresh={fresh}
          onChange={change}
        />
      )}
    </li>
  );
}

/** What a closed question still needs; an exercise counts its questions'. */
function Unfinished({
  item,
  page,
  problem,
}: {
  item: TeacherQuizItem;
  page: Page;
  problem: string | undefined;
}) {
  const inside =
    item.kind === "exercise"
      ? item.parts.map((part) => page.problems.get(part.id)).find(Boolean)
      : undefined;
  const text = problem ?? inside;
  if (!text) return null;
  return <span className="quiz-unfinished">{text}</span>;
}

/** The kinds of question to add, and an exercise unless this is in one. */
function Add({
  page,
  exercise,
  at,
  children,
}: {
  page: Page;
  exercise: string | null;
  at: number;
  /** Other ways to add, beside the heading. */
  children?: ReactNode;
}) {
  const spot = { exercise, at };
  return (
    <section className={cn("quiz-add", exercise && "quiz-add-inside")}>
      <div className="flex flex-wrap items-center gap-1.5">
        <h2 className="mr-auto text-[13px] font-semibold">
          {exercise ? t("Add a question to this exercise") : t("Add")}
        </h2>
        {!page.full && children}
      </div>
      {page.full ? (
        <p className="mt-1 text-xs text-muted-foreground">
          {t("A quiz has up to {count} questions. Start another for the rest.", {
            count: PRIMER_QUIZ_MOST_QUESTIONS,
          })}
        </p>
      ) : (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {page.kinds.map((kind) => {
            const { label, icon: Icon } = ASKED_KINDS[kind];
            return (
              <button
                key={kind}
                type="button"
                className="quiz-pill"
                onClick={() => page.onAdd(newQuestion(kind), spot)}
              >
                <Icon aria-hidden />
                {t(label)}
              </button>
            );
          })}
          {!exercise && (
            <button
              type="button"
              className="quiz-pill"
              title={t("A text with questions a, b and c under it")}
              onClick={() => page.onAdd(newExercise(), spot)}
            >
              <NotebookPen aria-hidden />
              {t("Exercise")}
            </button>
          )}
        </div>
      )}
    </section>
  );
}

/** The button that puts a picture with a question, or another in its place. */
function AddPicture({ page, item }: { page: Page; item: TeacherQuizItem }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const label = item.picture ? t("Change the picture") : t("Add a picture");
  return (
    <>
      {problem && (
        <span className="min-w-0 truncate text-xs text-destructive" role="alert">
          {problem}
        </span>
      )}
      <button
        type="button"
        className="quiz-icon"
        aria-label={label}
        title={label}
        disabled={busy}
        onClick={() => input.current?.click()}
      >
        {busy ? (
          <LoaderCircle className="size-4 animate-spin" aria-hidden />
        ) : (
          <ImagePlus className="size-4" aria-hidden />
        )}
      </button>
      <input
        ref={input}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
        className="hidden"
        aria-label={label}
        onChange={async (event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (!file) return;
          setProblem(null);
          if (file.size > PRIMER_QUIZ_PICTURE_BYTES)
            return setProblem(
              t("That picture is over {size} MB.", {
                size: PRIMER_QUIZ_PICTURE_BYTES / 1024 / 1024,
              }),
            );
          setBusy(true);
          try {
            const id = await page.addPicture(file);
            page.onChange(item.id, (now) => ({ ...now, picture: { id, alt: "" } }));
          } catch (error) {
            setProblem(messageOf(error));
          } finally {
            setBusy(false);
          }
        }}
      />
    </>
  );
}

function PictureFields({
  picture,
  onChange,
}: {
  picture: QuizPicture | null;
  onChange: (picture: QuizPicture | null) => void;
}): ReactNode {
  if (!picture) return null;
  return (
    <div className="flex flex-wrap items-end gap-3">
      <img
        src={quizPicturePath(picture.id)}
        alt={picture.alt}
        className="max-h-44 max-w-full rounded-lg border"
      />
      <div className="min-w-56 flex-1">
        <Area
          label={t("What it shows, for students who can't see it")}
          value={picture.alt}
          maxLength={500}
          onChange={(alt) => onChange({ ...picture, alt })}
        />
        <button
          type="button"
          className={cn(BUTTON, "mt-2")}
          onClick={() => onChange(null)}
        >
          {t("Remove picture")}
        </button>
      </div>
    </div>
  );
}
