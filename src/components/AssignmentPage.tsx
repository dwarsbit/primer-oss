import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import {
  ArrowLeft,
  Eye,
  GripVertical,
  LoaderCircle,
  Paperclip,
  Plus,
  Send,
  X,
} from "lucide-react";
import {
  ASSIGNMENT_FILE_BYTES,
  ASSIGNMENT_MOST_CRITERIA,
  ASSIGNMENT_MOST_FILES,
  assignmentFilePath,
  pointsOf,
  type Assignment,
  type AssignmentContent,
  type AssignmentCriterion,
} from "@scholarkit/contracts";
import {
  BUTTON,
  PRIMARY_BUTTON,
  messageOf,
} from "@scholarkit/editor/components/Dialog";
import { cn } from "@scholarkit/editor/lib/cn";
import { t, tn } from "@scholarkit/i18n";
import {
  arrayMove,
  AssignmentTask,
  FileChip,
  pointsText,
  SortableRows,
  useSortableRow,
} from "@scholarkit/quiz";
import { Switch } from "@scholarkit/settings";
import {
  assignmentWaiting,
  changeCriterion,
  newCriterion,
  readPoints,
} from "@/lib/assignment-edit";
import { QuizSaver, type SaveState } from "@/lib/quiz-saver";
import { server } from "@/lib/server";
import { go, type View } from "@/lib/views";
import { FIELD } from "./CardDialog";
import { Crumbs } from "./Crumbs";
import { Publish, Saved, SaveNotice, useKeepSaved } from "./DraftParts";
import { Area, mathHint } from "./QuestionFields";
import { ShareDialog } from "./ShareDialog";

type HeaderOf = (
  title: ReactNode,
  detail?: ReactNode,
  children?: ReactNode,
) => ReactNode;
type AssignmentView = Extract<View, { kind: "assignment" }>;
type Edit = (change: (content: AssignmentContent) => AssignmentContent) => void;

/** One assignment: writing it, seeing it as students do, and giving it to a class. */
export function AssignmentPage({
  view,
  header,
  onChanged,
}: {
  view: AssignmentView;
  header: HeaderOf;
  /** It isn't as the list has it any more. */
  onChanged: () => void;
}) {
  const id = view.assignment;
  const [found, setFound] = useState<Assignment | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  // Loaded again after another window changed it.
  const [round, setRound] = useState(0);
  useEffect(() => {
    let live = true;
    server.assignment(id).then(
      (assignment) => live && setFound(assignment),
      (error: unknown) => live && setProblem(messageOf(error)),
    );
    return () => {
      live = false;
    };
  }, [id, round]);

  if (!found)
    return (
      <>
        {header(t("Assignment"))}
        <div className="grid flex-1 place-items-center p-6 text-[13px] text-muted-foreground">
          {problem ?? (
            <LoaderCircle className="size-5 animate-spin" aria-label={t("Loading")} />
          )}
        </div>
      </>
    );
  return (
    <Page
      key={`${found.id} ${round}`}
      assignment={found}
      view={view}
      header={header}
      onChanged={onChanged}
      onReload={() => {
        setFound(null);
        setRound(round + 1);
      }}
    />
  );
}

/** Where its changes are saved, as the saver of a quiz asks for it. */
const drafts = {
  changeQuiz: (id: string, change: Parameters<typeof server.changeAssignment>[1]) =>
    server.changeAssignment(id, change),
  quizDraft: (id: string) => server.assignment(id),
};

function Page({
  assignment,
  view,
  header,
  onChanged,
  onReload,
}: {
  assignment: Assignment;
  view: AssignmentView;
  header: HeaderOf;
  onChanged: () => void;
  onReload: () => void;
}) {
  const { id } = assignment;
  const [title, setTitle] = useState(assignment.title);
  const [content, setContent] = useState(assignment.content);
  // Whether a class has it, and whether what they get is behind what is written here.
  const [shared, setShared] = useState(assignment.shared);
  const [behind, setBehind] = useState(assignment.changed);
  const [sharing, setSharing] = useState(false);
  const [state, setState] = useState<SaveState>({ kind: "saved" });
  const [saver] = useState(
    () => new QuizSaver<AssignmentContent>(drafts, id, assignment.revision, setState),
  );
  // The newest content, for changes that come after an upload.
  const now = useRef(assignment.content);
  const edit = useCallback<Edit>(
    (change) => {
      now.current = change(now.current);
      setContent(now.current);
      setBehind(true);
      saver.change({ content: now.current });
    },
    [saver],
  );
  const changed = useKeepSaved(saver, onChanged);
  const waiting = assignmentWaiting(content);

  /** Saves what is waiting, and gives the revision on the server. */
  const revision = async () => {
    if (!(await saver.flush()))
      throw new Error(t("Your last changes aren't saved yet. Try again in a moment."));
    return saver.saved;
  };
  const crumbs = (
    <Crumbs to={{ kind: "assignments" }} label={t("Assignments")}>
      {title.trim() || assignment.title}
    </Crumbs>
  );

  if (view.page === "try")
    return (
      <>
        {header(
          crumbs,
          t("As students see it"),
          <button
            type="button"
            className={cn(BUTTON, "flex items-center gap-1.5")}
            onClick={() => go({ kind: "assignment", assignment: id, page: "write" })}
          >
            <ArrowLeft className="size-3.5" aria-hidden />
            {t("Back to writing")}
          </button>,
        )}
        <div className="page-body">
          <Try title={title.trim() || assignment.title} content={content} />
        </div>
      </>
    );

  return (
    <>
      {header(
        crumbs,
        undefined,
        <>
          <span className="max-sm:hidden">
            <Saved state={state} />
          </span>
          <button
            type="button"
            className={cn(BUTTON, "flex items-center gap-1.5")}
            onClick={() => go({ kind: "assignment", assignment: id, page: "try" })}
          >
            <Eye className="size-3.5" aria-hidden />
            {t("Try it")}
          </button>
          <button
            type="button"
            className={cn(PRIMARY_BUTTON, "flex items-center gap-1.5")}
            onClick={() => setSharing(true)}
          >
            <Send className="size-3.5" aria-hidden />
            {t("Give to a course…")}
          </button>
        </>,
      )}
      {shared && behind && (
        <Publish
          waiting={waiting}
          onPublish={async () => {
            const at = await revision();
            await server.publishAssignment(id, at);
            setBehind(saver.dirty || saver.saved !== at);
          }}
        />
      )}
      <SaveNotice state={state} onReload={onReload} />
      <div className="page-body assignment-page">
        <div className="assignment-main">
          <label className="block">
            <span className="quiz-label">{t("Title")}</span>
            <input
              className={FIELD}
              aria-label={t("Title")}
              maxLength={200}
              value={title}
              onChange={(event) => {
                setTitle(event.target.value);
                // It always has a title: an empty one waits for its new words.
                if (!event.target.value.trim()) return;
                setBehind(true);
                saver.change({ title: event.target.value });
              }}
              onBlur={() => {
                if (title.trim()) return;
                setTitle(assignment.title);
                saver.change({ title: assignment.title });
              }}
            />
          </label>
          <Area
            label={t("What to do")}
            hint={mathHint()}
            value={content.text}
            rows={6}
            maxLength={20_000}
            onChange={(text) => edit((one) => ({ ...one, text }))}
          />
          <Files id={id} content={content} onEdit={edit} />
          <Criteria criteria={content.criteria} onEdit={edit} />
        </div>
        <HandingIn content={content} onEdit={edit} />
      </div>
      {sharing && (
        <ShareDialog
          quiz={{ id, title: title.trim() || assignment.title }}
          kind="assignment"
          waiting={waiting}
          revision={revision}
          onChanged={(published) => {
            if (published !== undefined)
              setBehind(saver.dirty || saver.saved !== published);
            server.quizShares(id).then(
              (shares) => setShared(shares.some((one) => one.open)),
              () => undefined,
            );
            changed.current();
          }}
          onClose={() => setSharing(false)}
        />
      )}
    </>
  );
}

/** The files that come with it, such as the data to work on. */
function Files({
  id,
  content: { files },
  onEdit,
}: {
  id: string;
  content: AssignmentContent;
  onEdit: Edit;
}) {
  const picker = useRef<HTMLInputElement>(null);
  const [adding, setAdding] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const add = async (file: File) => {
    setProblem(null);
    if (file.size > ASSIGNMENT_FILE_BYTES) {
      setProblem(t("This file is too large. It can have at most 10 MB."));
      return;
    }
    setAdding(file.name);
    try {
      const added = await server.addAssignmentFile(id, file);
      onEdit((one) => ({ ...one, files: [...one.files, added] }));
    } catch (error) {
      setProblem(messageOf(error));
    } finally {
      setAdding(null);
    }
  };
  return (
    <div>
      <div className="sk-quiz-files items-center">
        {files.map((file) => (
          <FileChip
            key={file.id}
            name={file.name}
            size={file.size}
            href={assignmentFilePath(file.id)}
            onRemove={() =>
              onEdit((one) => ({
                ...one,
                files: one.files.filter(({ id: other }) => other !== file.id),
              }))
            }
          />
        ))}
        {adding && <FileChip name={adding} size={0} note={t("Uploading…")} />}
        {files.length < ASSIGNMENT_MOST_FILES && (
          <button
            type="button"
            className="quiz-add-row !mt-0"
            disabled={adding !== null}
            onClick={() => picker.current?.click()}
          >
            <Paperclip className="size-3.5" aria-hidden />
            {t("Add a file")}
          </button>
        )}
      </div>
      <input
        ref={picker}
        type="file"
        hidden
        aria-label={t("Add a file")}
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) void add(file);
        }}
      />
      {problem && (
        <p className="mt-1.5 text-xs text-destructive" role="alert">
          {problem}
        </p>
      )}
    </div>
  );
}

/** What the teacher gives points for. */
function Criteria({
  criteria,
  onEdit,
}: {
  criteria: AssignmentCriterion[];
  onEdit: Edit;
}) {
  // The one just added takes the typing.
  const [fresh, setFresh] = useState<string | null>(null);
  const add = () => {
    const one = newCriterion();
    setFresh(one.id);
    onEdit((content) => ({ ...content, criteria: [...content.criteria, one] }));
  };
  const set = (change: (criteria: AssignmentCriterion[]) => AssignmentCriterion[]) =>
    onEdit((content) => ({ ...content, criteria: change(content.criteria) }));
  return (
    <section>
      <h2 className="quiz-label">{t("What you grade on")}</h2>
      <div className="criteria">
        <SortableRows
          ids={criteria.map((one) => one.id)}
          nameOf={(id) => criteria.find((one) => one.id === id)?.text ?? ""}
          onMove={(from, to) => set((all) => arrayMove(all, from, to))}
        >
          {criteria.map((one, n) => (
            <CriterionRow
              key={one.id}
              n={n}
              criterion={one}
              fresh={one.id === fresh}
              onChange={(change) =>
                onEdit((content) => changeCriterion(content, one.id, change))
              }
              onEnter={add}
              onRemove={() => set((all) => all.filter(({ id }) => id !== one.id))}
            />
          ))}
        </SortableRows>
        <div className="criteria-foot">
          {criteria.length < ASSIGNMENT_MOST_CRITERIA ? (
            <button type="button" className="quiz-add-row !mt-0" onClick={add}>
              <Plus className="size-3.5" aria-hidden />
              {t("Add a criterion")}
            </button>
          ) : (
            <span />
          )}
          <b className="font-semibold tabular-nums">{pointsText(pointsOf(criteria))}</b>
        </div>
      </div>
    </section>
  );
}

function CriterionRow({
  n,
  criterion: { id, text, points },
  fresh,
  onChange,
  onEnter,
  onRemove,
}: {
  n: number;
  criterion: AssignmentCriterion;
  fresh: boolean;
  onChange: (change: Partial<Omit<AssignmentCriterion, "id">>) => void;
  onEnter: () => void;
  onRemove: () => void;
}) {
  const { row, handle } = useSortableRow(id);
  // Empty while its new number is typed.
  const [cleared, setCleared] = useState(false);
  const number = { number: n + 1 };
  return (
    <div {...row} className="criterion">
      <button
        type="button"
        className="quiz-icon quiz-grip"
        {...handle}
        aria-label={t("Move criterion {number}", number)}
      >
        <GripVertical className="size-3.5" aria-hidden />
      </button>
      <input
        className="quiz-line flex-1"
        aria-label={t("Criterion {number}", number)}
        placeholder={t("Such as Checks the assumptions before the test")}
        autoFocus={fresh}
        maxLength={300}
        value={text}
        onChange={(event) => onChange({ text: event.target.value })}
        onKeyDown={(event) => event.key === "Enter" && onEnter()}
      />
      <input
        className="criterion-points"
        inputMode="numeric"
        aria-label={t("Points for criterion {number}", number)}
        value={cleared ? "" : points}
        onFocus={(event) => event.target.select()}
        onChange={(event) => {
          setCleared(event.target.value.trim() === "");
          if (event.target.value.trim())
            onChange({ points: readPoints(event.target.value) });
        }}
        onBlur={() => setCleared(false)}
        onKeyDown={(event) => event.key === "Enter" && onEnter()}
      />
      <span className="w-10 flex-none text-muted-foreground max-sm:sr-only">
        {tn(points, "point", "points")}
      </span>
      <button
        type="button"
        className="quiz-icon"
        aria-label={t("Remove criterion {number}", number)}
        onClick={onRemove}
      >
        <X className="size-3.5" aria-hidden />
      </button>
    </div>
  );
}

/** Beside it: how and when students hand in, and what happens then. */
function HandingIn({ content, onEdit }: { content: AssignmentContent; onEdit: Edit }) {
  const id = useId();
  const row = (key: "byText" | "byFile" | "late", label: string, detail?: string) => (
    <div className="flex items-center justify-between gap-3 py-1.5">
      <span>
        {label}
        {detail && (
          <span className="block text-xs text-muted-foreground">{detail}</span>
        )}
      </span>
      <Switch
        checked={content[key]}
        label={label}
        onChange={(on) => onEdit((one) => ({ ...one, [key]: on }))}
      />
    </div>
  );
  return (
    <aside className="assignment-side" aria-labelledby={`${id}-how`}>
      <section>
        <h2 id={`${id}-how`}>{t("How students hand in")}</h2>
        {row("byText", t("Text, written in Primer"))}
        {row("byFile", t("A file, up to 10 MB"))}
        {row(
          "late",
          t("After the due date"),
          content.late ? t("Marked as late") : t("Not taken any more"),
        )}
        {!content.byText && !content.byFile && (
          <p className="text-xs text-destructive" role="alert">
            {t("Turn on text, a file or both.")}
          </p>
        )}
      </section>
      <section>
        <h2>{t("Who can hand in")}</h2>
        <p>
          {t(
            "Students with a student account, so you can grade their work and give it back.",
          )}
        </p>
      </section>
      <section>
        <h2>{t("Grading")}</h2>
        <p>
          {t(
            "You give every point yourself. Students see their points and your feedback once you give the work back.",
          )}
        </p>
      </section>
    </aside>
  );
}

/** The assignment as students see it, before they sign in to hand it in. */
function Try({ title, content }: { title: string; content: AssignmentContent }) {
  const how =
    content.byText && content.byFile
      ? t("Under this, students write their work, add a file, or both.")
      : content.byFile
        ? t("Under this, students add their work as a file.")
        : t("Under this, students write their work.");
  return (
    <div className="practice-page text-[13px]">
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="mt-1 mb-4 text-muted-foreground">
        {t("Assignment")} · {pointsText(pointsOf(content.criteria))}
      </p>
      {content.text.trim() ? (
        <AssignmentTask
          text={content.text}
          files={content.files.map((file) => ({
            ...file,
            url: assignmentFilePath(file.id),
          }))}
          criteria={content.criteria}
        />
      ) : (
        <p>{t("Write what to do first, and see it here.")}</p>
      )}
      <p className="mt-6 border-t pt-4 text-muted-foreground">
        {how} {t("They sign in with their student account first.")}
      </p>
    </div>
  );
}
