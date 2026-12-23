import { useCallback, useEffect, useMemo, useState } from "react";
import { Download, Ellipsis, LoaderCircle, UserPlus } from "lucide-react";
import type { ClassStudent, ClassStudentsResponse } from "@scholarkit/contracts";
import { ConfirmDialog } from "@scholarkit/editor/components/ConfirmDialog";
import {
  BUTTON,
  Dialog,
  PRIMARY_BUTTON,
  messageOf,
} from "@scholarkit/editor/components/Dialog";
import { cn } from "@scholarkit/editor/lib/cn";
import { dayOf } from "@scholarkit/degree/year";
import { formatNumber, t, tn } from "@scholarkit/i18n";
import {
  agreementMissing,
  AgreementNotice,
  useAgreement,
} from "@scholarkit/account-menu";
import { Illustration } from "@scholarkit/illustrations";
import { openContextMenu, type MenuItem } from "@scholarkit/menu";
import { classCsv, saveCsv } from "@/lib/csv";
import { ago } from "@/lib/labels";
import { server } from "@/lib/server";
import { readStudents } from "@/lib/student-list";
import { go } from "@/lib/views";
import { FIELD } from "./CardDialog";
import { didText, StudentState } from "./StudentResults";

type Line = ClassStudentsResponse["students"][number];

/** The last moment a student did something in the class. */
const lastOf = ({ did, handedIn }: Line) =>
  [
    ...Object.values(did).flatMap(({ last }) => last ?? []),
    ...Object.values(handedIn).map(({ at }) => at),
  ]
    .sort()
    .at(-1) ?? null;

const doneOf = ({ did, handedIn }: Line) =>
  Object.values(did).filter(({ best }) => best).length + Object.keys(handedIn).length;

/** "8 of 10", or how far an assignment is. */
const handedInText = (work: Line["handedIn"][string] | undefined) =>
  work?.graded
    ? t("{right} of {count}", { right: work.graded.score, count: work.graded.of })
    : work
      ? t("Not graded yet")
      : t("Not handed in");

/** Everyone in a class: who they are, and how far each is with its work. */
export function ClassStudents({
  group,
  canAdd,
  onLink,
  onChanged,
}: {
  group: { id: string; name: string };
  /** Whether this server has student accounts, so a list has a use. */
  canAdd: boolean;
  /** Shows the class's link. */
  onLink: () => void;
  onChanged: () => void;
}) {
  const [found, setFound] = useState<ClassStudentsResponse | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const missing = agreementMissing(useAgreement().standing);
  const [opened, setOpened] = useState<string | null>(null);
  const [removing, setRemoving] = useState<ClassStudent | null>(null);
  const load = useCallback(
    () =>
      server
        .classStudents(group.id)
        .then(setFound, (error: unknown) => setProblem(messageOf(error))),
    [group.id],
  );
  useEffect(() => void load(), [load]);

  if (!found)
    return (
      <div className="grid h-40 place-items-center px-6 text-[13px] text-muted-foreground">
        {problem ?? (
          <LoaderCircle className="size-5 animate-spin" aria-label={t("Loading")} />
        )}
      </div>
    );

  const { students, work, most } = found;
  const menuOf = ({ student }: Line): MenuItem[] => [
    { label: t("Results"), onSelect: () => setOpened(student.id) },
    "separator",
    {
      label: t("Remove…"),
      destructive: true,
      onSelect: () => setRemoving(student),
    },
  ];
  const add = canAdd && !missing && (
    <button
      type="button"
      className={cn(BUTTON, "flex items-center gap-1.5")}
      onClick={() => setAdding(true)}
    >
      <UserPlus className="size-3.5" aria-hidden />
      {t("Add students…")}
    </button>
  );
  const shown = students.find(({ student }) => student.id === opened);

  return (
    <>
      {students.length === 0 ? (
        <div className="is-empty px-5">
          <div className="page-empty">
            <Illustration name="easel" width={160} className="mb-3" />
            <h2 className="text-[15px] font-semibold">{t("No students yet")}</h2>
            <p className="mt-1 mb-4 text-[13px] text-muted-foreground">
              {t(
                "Students join by themselves from the class link, once a quiz or assignment asks for a student account. You can also put them on the list first, to see who hasn't started.",
              )}
            </p>
            {canAdd && missing && (
              <div className="mb-4 max-w-[480px] text-left">
                <AgreementNotice about="students" />
              </div>
            )}
            <div className="flex flex-wrap justify-center gap-2">
              {add}
              <button
                type="button"
                className={canAdd && missing ? BUTTON : PRIMARY_BUTTON}
                onClick={onLink}
              >
                {t("Class link")}
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="px-5 pt-3 pb-10">
          <div className="flex flex-wrap items-center gap-2 pb-2">
            <p className="min-w-0 flex-1 basis-60 text-[13px] text-muted-foreground">
              {most === null
                ? tn(students.length, "One student", "{count} students")
                : t("{count} of {most} students", { count: students.length, most })}
            </p>
            {add}
            {work.length > 0 && (
              <button
                type="button"
                className={cn(BUTTON, "flex items-center gap-1.5")}
                title={t("Results as a file for Excel and other spreadsheets")}
                onClick={() => saveCsv(group.name, classCsv(found))}
              >
                <Download className="size-3.5" aria-hidden />
                {t("Results (.csv)")}
              </button>
            )}
          </div>
          {problem && <p className="pb-2 text-[13px] text-destructive">{problem}</p>}
          {canAdd && missing && (
            <div className="mb-3 max-w-[560px]">
              <AgreementNotice about="students" />
            </div>
          )}
          <table className="cards-table class-table w-full text-[13px]">
            <thead>
              <tr>
                <th>{t("Student")}</th>
                <th className="w-36 max-md:hidden">{t("Student number")}</th>
                <th className="w-24">{t("Done")}</th>
                <th className="w-32 max-sm:hidden">{t("Last active")}</th>
                <th className="w-40 max-sm:hidden">
                  <span className="sr-only">{t("Email")}</span>
                </th>
                <th className="w-12">
                  <span className="sr-only">{t("More")}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {students.map((line) => {
                const { student } = line;
                const last = lastOf(line);
                return (
                  <tr
                    key={student.id}
                    tabIndex={0}
                    onClick={() => setOpened(student.id)}
                    onContextMenu={(event) => openContextMenu(event, menuOf(line))}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" && event.target === event.currentTarget)
                        setOpened(student.id);
                    }}
                  >
                    <td className="max-w-0">
                      <div className="truncate font-medium">{student.name}</div>
                      <div className="truncate text-xs text-muted-foreground">
                        {student.email}
                      </div>
                    </td>
                    <td className="truncate text-muted-foreground max-md:hidden">
                      {student.number}
                    </td>
                    <td className="text-muted-foreground">
                      {work.length
                        ? t("{done} of {count}", {
                            done: formatNumber(doneOf(line)),
                            count: formatNumber(work.length),
                          })
                        : "–"}
                    </td>
                    <td className="text-muted-foreground max-sm:hidden">
                      {last ? ago(dayOf(new Date(last)), dayOf(new Date())) : null}
                    </td>
                    <td className="max-sm:hidden">
                      <StudentState student={student} />
                    </td>
                    <td>
                      <button
                        type="button"
                        className="quiz-icon"
                        aria-label={t("More for {name}", { name: student.name })}
                        aria-haspopup="menu"
                        onClick={(event) => openContextMenu(event, menuOf(line))}
                      >
                        <Ellipsis className="size-4" aria-hidden />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {adding && (
        <AddStudents
          group={group}
          onClose={() => setAdding(false)}
          onAdded={(now) => {
            setFound(now);
            setAdding(false);
            onChanged();
          }}
        />
      )}
      {shown && (
        <Dialog title={shown.student.name} onClose={() => setOpened(null)}>
          <p className="mt-1 flex flex-wrap gap-x-1.5 text-[13px] text-muted-foreground">
            <span>
              {[shown.student.number, shown.student.email].filter(Boolean).join(" · ")}
            </span>
            <StudentState student={shown.student} />
          </p>
          {work.length ? (
            <ul className="-mx-2 mt-3 max-h-80 overflow-y-auto">
              {work.map(({ share, kind, quiz, title }) => {
                const did = shown.did[share];
                const handedIn = shown.handedIn[share];
                const done = did?.best ?? handedIn?.graded;
                return (
                  <li key={share}>
                    <button
                      type="button"
                      className="flex min-h-9 w-full items-center gap-2.5 rounded-md px-2 py-1 text-left text-[13px] enabled:hover:bg-accent"
                      disabled={!did?.last && !handedIn}
                      onClick={() =>
                        go(
                          kind === "assignment"
                            ? { kind: "grading", share, student: shown.student.id }
                            : {
                                kind,
                                quiz,
                                page: "results",
                                share,
                                by: "student",
                                student: shown.student.id,
                              },
                        )
                      }
                    >
                      <span className="min-w-0 flex-1 truncate">{title}</span>
                      <span
                        className={cn(
                          "flex-none tabular-nums",
                          !done && "text-muted-foreground",
                        )}
                      >
                        {kind === "assignment" ? handedInText(handedIn) : didText(did)}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="mt-3 text-[13px] text-muted-foreground">
              {t("Nothing in this class asks for a student account yet.")}
            </p>
          )}
          <div className="mt-4 flex justify-between gap-2">
            <button
              type="button"
              className={cn(BUTTON, "text-destructive")}
              onClick={() => {
                setOpened(null);
                setRemoving(shown.student);
              }}
            >
              {t("Remove…")}
            </button>
            <button
              type="button"
              className={PRIMARY_BUTTON}
              onClick={() => setOpened(null)}
            >
              {t("Done")}
            </button>
          </div>
        </Dialog>
      )}
      {removing && (
        <ConfirmDialog
          title={t("Remove {name} from {class}?", {
            name: removing.name,
            class: group.name,
          })}
          body={
            removing.listed
              ? t("They haven't joined yet. With the class link, they still can.")
              : t(
                  "What they answered in this class goes too. With the class link, they can join again. This can't be undone.",
                )
          }
          confirmLabel={t("Remove")}
          onCancel={() => setRemoving(null)}
          onConfirm={() => {
            const { id } = removing;
            setRemoving(null);
            setProblem(null);
            server.removeStudent(group.id, id).then(
              () => {
                void load();
                onChanged();
              },
              (error: unknown) => setProblem(messageOf(error)),
            );
          }}
        />
      )}
    </>
  );
}

/** Puts students on the class's list, from a list the teacher pastes. */
function AddStudents({
  group,
  onAdded,
  onClose,
}: {
  group: { id: string; name: string };
  onAdded: (now: ClassStudentsResponse) => void;
  onClose: () => void;
}) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const { students, unread } = useMemo(() => readStudents(text), [text]);
  return (
    <Dialog
      title={t("Add students to {name}", { name: group.name })}
      className="share-dialog"
      onClose={onClose}
    >
      <form
        className="mt-3 grid gap-3 text-[13px]"
        onSubmit={async (event) => {
          event.preventDefault();
          if (!students.length) return;
          setBusy(true);
          setProblem(null);
          try {
            onAdded(await server.listStudents(group.id, students));
          } catch (error) {
            setProblem(messageOf(error));
            setBusy(false);
          }
        }}
      >
        <p className="text-muted-foreground">
          {t(
            "Paste a name, an email address and, if you have it, a student number for each. Copy the columns from a spreadsheet, or put commas between them.",
          )}
        </p>
        <textarea
          autoFocus
          rows={7}
          className={cn(FIELD, "h-auto resize-y py-2 leading-relaxed")}
          aria-label={t("Students")}
          placeholder={t("Such as Noor El Amrani, noor@student.example.edu, 5550142")}
          spellCheck={false}
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
        {students.length > 0 && (
          <div className="student-list">
            <table>
              <tbody>
                {students.map(({ email, name, number }) => (
                  <tr key={email}>
                    <td>{name}</td>
                    <td>{email}</td>
                    <td>{number}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {unread.length > 0 && (
          <p className="text-warning">
            {tn(
              unread.length,
              "One line has no email address we can read: {line}",
              "{count} lines have no email address we can read, such as: {line}",
              { line: unread[0]!.slice(0, 80) },
            )}
          </p>
        )}
        <p className="text-xs text-muted-foreground">
          {t(
            "They get no email from us. Share the class link with them. Who hasn't joined yet shows as Not joined yet.",
          )}
        </p>
        {problem && (
          <p className="text-xs text-destructive" role="alert">
            {problem}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <button type="button" className={BUTTON} onClick={onClose}>
            {t("Cancel")}
          </button>
          <button
            type="submit"
            className={PRIMARY_BUTTON}
            disabled={busy || !students.length}
          >
            {students.length
              ? tn(students.length, "Add one student", "Add {count} students")
              : t("Add students")}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
