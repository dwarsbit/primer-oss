import { useEffect, useId, useState, type ReactNode } from "react";
import { IdCard, LoaderCircle, UsersRound } from "lucide-react";
import {
  quizReveal,
  type ClassCourse,
  type PrimerClass,
  type PrimerClassesResponse,
  type QuizShare,
  type QuizShareChange,
  type QuizWho,
  type WorkKind,
} from "@scholarkit/contracts";
import {
  agreementMissing,
  AgreementNotice,
  useAgreement,
  useUpgrade,
} from "@scholarkit/account-menu";
import { ConfirmDialog } from "@scholarkit/editor/components/ConfirmDialog";
import { DateField } from "@scholarkit/editor/components/DateField";
import {
  BUTTON,
  Dialog,
  PRIMARY_BUTTON,
  messageOf,
} from "@scholarkit/editor/components/Dialog";
import { Select } from "@scholarkit/editor/components/Select";
import { t, tn } from "@scholarkit/i18n";
import { Switch } from "@scholarkit/settings";
import { server } from "@/lib/server";
import {
  dayAt,
  domainsLine,
  dueOn,
  opensOn,
  readDomains,
  revealLabel,
  shareName,
  shortDay,
} from "@/lib/sharing";
import { classesOffer } from "@/lib/upgrade-offers";
import { FIELD } from "./CardDialog";
import { TopicSelect } from "./ClassCourse";
import { ShareLink } from "./ShareLink";

/** What a teacher sets on a share. */
type ShareSettings = Required<
  Pick<
    QuizShareChange,
    "who" | "askNumber" | "emailDomains" | "reveal" | "opens" | "due" | "topic"
  >
>;

/** Who the dialog is about: a class by its id, everyone with the link, or a class to be made. */
type Who = { class: string | null } | "new";
const LINK = "link";
const NEW = "new";

/**
 * Who a quiz is shared with, one at a time: its address, dates and settings there, and sharing
 * it with one more. Changes to a shared quiz are kept as they are made. An assignment goes to
 * classes only, and always asks for a student account.
 */
export function ShareDialog({
  quiz,
  kind = "quiz",
  waiting,
  first,
  revision,
  onChanged,
  onClose,
}: {
  quiz: { id: string; title: string };
  kind?: WorkKind;
  /** What it still needs before students can get it, or null. */
  waiting: string | null;
  /** The class to open on; undefined for the one the quiz is shared with. */
  first?: string | null;
  /** Saves what isn't saved yet and gives the revision that is on the server. */
  revision: () => Promise<number>;
  /** A share was made or changed. `published` is the revision students get now. */
  onChanged: (published?: number) => void;
  onClose: () => void;
}) {
  const [shares, setShares] = useState<QuizShare[] | null>(null);
  const [classes, setClasses] = useState<PrimerClassesResponse | null>(null);
  const [picked, setPicked] = useState<Who | null>(
    first === undefined ? null : { class: first },
  );
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [removing, setRemoving] = useState<QuizShare | null>(null);
  const upgrade = useUpgrade();
  /** Student accounts need a processor agreement first. */
  const missing = agreementMissing(useAgreement().standing);
  /** The share the teacher wants student accounts for, before there is an agreement. */
  const [wanted, setWanted] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    Promise.all([server.quizShares(quiz.id), server.classes()]).then(
      ([foundShares, foundClasses]) => {
        if (!live) return;
        setShares(foundShares);
        setClasses(foundClasses);
      },
      (error: unknown) => live && setProblem(messageOf(error)),
    );
    return () => {
      live = false;
    };
  }, [quiz.id]);

  const given = kind === "assignment";
  const title = given
    ? t("Give {name} to a course", { name: quiz.title })
    : t("Share {name}", { name: quiz.title });
  if (!shares || !classes)
    return (
      <Dialog title={title} onClose={onClose} className="share-dialog">
        <div className="grid h-40 place-items-center text-[13px] text-muted-foreground">
          {problem ?? (
            <LoaderCircle className="size-5 animate-spin" aria-label={t("Loading")} />
          )}
        </div>
      </Dialog>
    );

  const shared = (shares.find((one) => one.open) ?? shares[0])?.class?.id ?? null;
  const firstClass = shared ?? (given ? classes.classes[0]?.id : null) ?? null;
  const who: Who =
    picked ?? (given && firstClass === null ? "new" : { class: firstClass });
  const share =
    who === "new"
      ? null
      : (shares.find((one) => (one.class?.id ?? null) === who.class) ?? null);
  const sharedWith = (id: string | null) =>
    shares.some((one) => one.open && (one.class?.id ?? null) === id);
  /** Student accounts, on this server and for this share; null without them. */
  const accounts =
    classes.studentAccounts && who !== "new"
      ? { forClass: who.class !== null, most: classes.mostStudents }
      : null;
  /** The course the class follows, for the topic of the quiz. */
  const waypoint =
    (who !== "new" && classes.classes.find((one) => one.id === who.class)?.waypoint) ||
    null;
  const full = classes.most !== null && classes.classes.length >= classes.most;

  /** Runs one request, and says what went wrong with it. */
  const sending = async (run: () => Promise<void>) => {
    setBusy(true);
    setProblem(null);
    try {
      await run();
    } catch (error) {
      setProblem(messageOf(error));
    } finally {
      setBusy(false);
    }
  };
  const put = (made: QuizShare) =>
    setShares((all) => [...(all ?? []).filter((one) => one.id !== made.id), made]);
  const change = (one: QuizShare, next: QuizShareChange) =>
    sending(async () => {
      put(await server.changeShare(one.id, next));
      onChanged();
    });

  return (
    <Dialog title={title} onClose={onClose} className="share-dialog">
      <div className="mt-3 grid gap-4 text-[13px]">
        <Row label={given ? t("Course") : t("Share with")}>
          <Select
            className={FIELD}
            aria-label={given ? t("Course") : t("Share with")}
            value={who === "new" ? NEW : (who.class ?? LINK)}
            options={[
              ...(given
                ? []
                : [
                    {
                      value: LINK,
                      label: t("Anyone with the link"),
                      note: sharedWith(null) ? t("Shared") : undefined,
                    },
                  ]),
              ...classes.classes.map((one) => ({
                value: one.id,
                label: one.name,
                note: sharedWith(one.id) ? t("Shared") : undefined,
              })),
              { value: NEW, label: t("New course…") },
            ]}
            onChange={(value) => {
              setProblem(null);
              if (value === NEW && full && upgrade) upgrade(classesOffer());
              else
                setPicked(
                  value === NEW ? "new" : { class: value === LINK ? null : value },
                );
            }}
          />
        </Row>
        {who === "new" ? (
          <NewClassForm
            onMade={(made) => {
              setClasses({ ...classes, classes: [...classes.classes, made] });
              setPicked({ class: made.id });
              onChanged();
            }}
          />
        ) : share?.open ? (
          <>
            <ShareLink
              url={share.url}
              note={
                share.class
                  ? t(
                      "It's on the page of {class} too, with the course's other work.",
                      {
                        class: share.class.name,
                      },
                    )
                  : t("Anyone with the link can answer. There is no public list.")
              }
            />
            <Settings
              kind={kind}
              settings={
                missing && wanted === share.id ? { ...share, who: "students" } : share
              }
              missing={missing}
              accounts={accounts}
              waypoint={waypoint}
              answered={share.answered > 0}
              disabled={busy}
              onChange={(next) => {
                // Shows what it needs first; until then the share stays as it is.
                const waits = missing && next.who === "students";
                setWanted(waits ? share.id : null);
                if (!waits && (next.who ?? "") !== share.who) void change(share, next);
              }}
            />
            {problem && <Problem text={problem} />}
            <Footer
              note={`${t("Shared {day}", { day: shortDay(share.sharedAt) })} · ${answeredText(kind, share.answered)}`}
            >
              <button
                type="button"
                className={BUTTON}
                disabled={busy}
                onClick={() => void change(share, { open: false })}
              >
                {t("Stop sharing")}
              </button>
              <button type="button" className={PRIMARY_BUTTON} onClick={onClose}>
                {t("Done")}
              </button>
            </Footer>
          </>
        ) : share ? (
          <>
            <p className="text-muted-foreground">
              {given
                ? t(
                    "You stopped sharing it here. Students can't hand it in, and what they handed in stays for you to grade. Share it again and it's back at the same address.",
                  )
                : t(
                    "You stopped sharing it here. Students can't start it, and what they answered stays in the results. Share it again and it's back at the same address.",
                  )}
            </p>
            {problem && <Problem text={problem} />}
            <Footer note={answeredText(kind, share.answered)}>
              <button
                type="button"
                className={BUTTON}
                disabled={busy}
                onClick={() => setRemoving(share)}
              >
                {given ? t("Delete work…") : t("Delete answers…")}
              </button>
              <button
                type="button"
                className={PRIMARY_BUTTON}
                disabled={busy}
                onClick={() => void change(share, { open: true })}
              >
                {t("Share again")}
              </button>
            </Footer>
          </>
        ) : (
          <NewShare
            key={who.class ?? LINK}
            kind={kind}
            accounts={accounts}
            missing={missing}
            waypoint={waypoint}
            waiting={waiting}
            busy={busy}
            problem={problem}
            onShare={(settings) =>
              void sending(async () => {
                const at = await revision();
                put(
                  await server.shareQuiz(quiz.id, {
                    revision: at,
                    class: who.class,
                    ...settings,
                  }),
                );
                setPicked(who);
                onChanged(at);
              })
            }
          />
        )}
      </div>
      {removing && (
        <ConfirmDialog
          title={
            given
              ? t("Delete the work of {name}?", { name: shareName(removing) })
              : t("Delete the answers of {name}?", { name: shareName(removing) })
          }
          body={
            given
              ? t(
                  "What students handed in here goes, with your points and feedback, and so does the address. The assignment stays. This can't be undone.",
                )
              : t(
                  "What students answered here goes, and so does the address. The quiz stays. This can't be undone.",
                )
          }
          confirmLabel={given ? t("Delete work") : t("Delete answers")}
          onCancel={() => setRemoving(null)}
          onConfirm={() => {
            const { id } = removing;
            setRemoving(null);
            void sending(async () => {
              await server.removeShare(id);
              setPicked(who);
              setShares((all) => (all ?? []).filter((one) => one.id !== id));
              onChanged();
            });
          }}
        />
      )}
    </Dialog>
  );
}

const answeredText = (kind: WorkKind, count: number) => {
  if (kind === "assignment")
    return count === 0
      ? t("Nobody handed it in yet")
      : tn(count, "One student handed it in", "{count} students handed it in");
  return count === 0
    ? t("Nobody answered yet")
    : tn(count, "One student answered", "{count} students answered");
};

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="share-row">
      <span>{label}</span>
      <div>{children}</div>
    </div>
  );
}

function Problem({ text }: { text: string }) {
  return (
    <p className="text-xs text-destructive" role="alert">
      {text}
    </p>
  );
}

function Footer({ note, children }: { note: string; children: ReactNode }) {
  return (
    <div className="-mx-4 -mb-4 flex flex-wrap items-center justify-end gap-2 border-t px-4 py-3">
      <span className="mr-auto text-xs text-muted-foreground max-sm:basis-full">
        {note}
      </span>
      {children}
    </div>
  );
}

/** Student accounts on this server, for one share. */
type Accounts = {
  /** Only a class can ask for them. */
  forClass: boolean;
  /** The most students a class has room for; null for no limit. */
  most: number | null;
};

/** Who answers, when they see the right answers, and the days it opens and is due. */
function Settings({
  kind,
  settings,
  accounts,
  missing,
  waypoint,
  answered,
  disabled,
  onChange,
}: {
  kind: WorkKind;
  settings: ShareSettings;
  accounts: Accounts | null;
  /** The teacher has no processor agreement yet, which student accounts need. */
  missing: boolean;
  /** The Waypoint course of the class. */
  waypoint: ClassCourse | null;
  /** Someone answered: who answers can't change, as it was promised to them. */
  answered: boolean;
  disabled: boolean;
  onChange: (change: Partial<ShareSettings>) => void;
}) {
  const named = settings.who === "students";
  const given = kind === "assignment";
  return (
    <div className="grid gap-2.5 border-t pt-4">
      {accounts?.forClass && (
        <>
          {!given && (
            <WhoAnswers
              value={settings.who}
              fixed={answered}
              disabled={disabled}
              onChange={(who) => onChange({ who })}
            />
          )}
          {named && missing && <AgreementNotice about="students" />}
          {named && !missing && (
            <>
              <Row label={t("Ask for the student number")}>
                <div className="flex justify-end">
                  <Switch
                    checked={settings.askNumber}
                    disabled={disabled}
                    onChange={(askNumber) => onChange({ askNumber })}
                    label={t("Ask for the student number")}
                  />
                </div>
              </Row>
              <Domains
                value={settings.emailDomains}
                disabled={disabled}
                onChange={(emailDomains) => onChange({ emailDomains })}
              />
            </>
          )}
        </>
      )}
      {!given && (
        <Row label={t("Show the right answers")}>
          <Select
            className={FIELD}
            aria-label={t("Show the right answers")}
            value={settings.reveal}
            disabled={disabled}
            options={quizReveal.options.map((value) => ({
              value,
              label: revealLabel(value),
              disabled: value === "due" && !settings.due,
            }))}
            onChange={(value) => onChange({ reveal: value })}
          />
        </Row>
      )}
      <Row label={t("Opens")}>
        <DateField
          className={FIELD}
          aria-label={t("Opens")}
          placeholder={t("Right away")}
          clearable
          disabled={disabled}
          value={dayAt(settings.opens)}
          max={dayAt(settings.due) || undefined}
          onChange={(day) => onChange({ opens: opensOn(day) })}
        />
      </Row>
      <Row label={t("Due")}>
        <DateField
          className={FIELD}
          aria-label={t("Due")}
          placeholder={t("No due date")}
          clearable
          disabled={disabled}
          value={dayAt(settings.due)}
          min={dayAt(settings.opens) || undefined}
          onChange={(day) =>
            // Without a due date there is no day for the answers to show after.
            onChange({
              due: dueOn(day),
              ...(!day && settings.reveal === "due" ? { reveal: "end" } : {}),
            })
          }
        />
      </Row>
      {waypoint && (
        <Row label={t("Topic")}>
          <TopicSelect
            waypoint={waypoint}
            value={settings.topic}
            disabled={disabled}
            onChange={(topic) => onChange({ topic })}
          />
        </Row>
      )}
      <p className="text-xs text-muted-foreground">
        {given
          ? t(
              "Students sign in with a code by email. They see their points and your feedback under My courses once you give the work back.",
            )
          : named
            ? t(
                "Students sign in with a code by email and find how they did under My courses. They can still answer after the due date.",
              )
            : t(
                "Students answer without an account. You see totals for each question from 5 students on, never who answered. They can still answer after the due date.",
              )}
        {named && accounts?.most
          ? ` ${t("The course has room for {count} students.", { count: accounts.most })}`
          : null}
        {accounts && !accounts.forClass
          ? ` ${t("To ask for a student account, share it with a course.")}`
          : null}
      </p>
    </div>
  );
}

function WhoAnswers({
  value,
  fixed,
  disabled,
  onChange,
}: {
  value: QuizWho;
  fixed: boolean;
  disabled: boolean;
  onChange: (who: QuizWho) => void;
}) {
  const name = useId();
  const options = [
    {
      who: "anyone",
      icon: UsersRound,
      label: t("Anonymous"),
      note: t("No name and no account. You see totals for each question."),
    },
    {
      who: "students",
      icon: IdCard,
      label: t("With a student account"),
      note: t("Name and university email. Students find their results back."),
    },
  ] as const;
  return (
    <fieldset className="share-who" disabled={disabled || fixed}>
      <legend>{t("Who answers")}</legend>
      <div>
        {options.map(({ who, icon: Icon, label, note }) => (
          <label key={who}>
            <input
              type="radio"
              name={name}
              checked={value === who}
              onChange={() => onChange(who)}
            />
            <span className="flex items-center gap-2 font-medium">
              <Icon className="size-3.5 flex-none text-muted-foreground" aria-hidden />
              {label}
            </span>
            <span className="text-xs text-muted-foreground">{note}</span>
          </label>
        ))}
      </div>
      {fixed && (
        <p className="mt-1.5 text-xs text-muted-foreground">
          {t("This can't change anymore, because students answered already.")}
        </p>
      )}
    </fieldset>
  );
}

/** The email addresses that are let in, kept once the field is left. */
function Domains({
  value,
  disabled,
  onChange,
}: {
  value: string[];
  disabled: boolean;
  onChange: (domains: string[]) => void;
}) {
  const [text, setText] = useState(domainsLine(value));
  const [wrong, setWrong] = useState(false);
  const keep = () => {
    const read = readDomains(text);
    setWrong(!read);
    if (!read) return;
    setText(domainsLine(read));
    if (read.join() !== value.join()) onChange(read);
  };
  return (
    <>
      <Row label={t("Only emails that end in")}>
        <input
          className={FIELD}
          aria-label={t("Only emails that end in")}
          aria-invalid={wrong || undefined}
          placeholder={t("Any address")}
          disabled={disabled}
          value={text}
          onChange={(event) => setText(event.target.value)}
          onBlur={keep}
          onKeyDown={(event) => event.key === "Enter" && keep()}
        />
      </Row>
      {wrong && (
        <Problem
          text={t("Write it as @student.example.edu, with commas between more.")}
        />
      )}
    </>
  );
}

/** Sharing with one more: its settings, and what it still needs first. */
function NewShare({
  kind,
  accounts,
  missing,
  waypoint,
  waiting,
  busy,
  problem,
  onShare,
}: {
  kind: WorkKind;
  accounts: Accounts | null;
  missing: boolean;
  waypoint: ClassCourse | null;
  waiting: string | null;
  busy: boolean;
  problem: string | null;
  onShare: (settings: ShareSettings) => void;
}) {
  const [settings, setSettings] = useState<ShareSettings>({
    who: kind === "assignment" ? "students" : "anyone",
    askNumber: false,
    emailDomains: [],
    reveal: kind === "assignment" ? "end" : "each",
    opens: null,
    due: null,
    topic: null,
  });
  const needsAgreement = missing && settings.who === "students";
  return (
    <>
      <Settings
        kind={kind}
        settings={settings}
        accounts={accounts}
        missing={missing}
        waypoint={waypoint}
        answered={false}
        disabled={busy}
        onChange={(next) => setSettings({ ...settings, ...next })}
      />
      {problem && <Problem text={problem} />}
      <Footer
        note={
          waiting ??
          (needsAgreement
            ? kind === "assignment"
              ? t("Assignments need the agreement first.")
              : t("Accept the agreement first, or share it anonymously.")
            : kind === "assignment"
              ? t("Students get the assignment as it is now.")
              : t("Students get the quiz as it is now."))
        }
      >
        <button
          type="button"
          className={PRIMARY_BUTTON}
          disabled={busy || waiting !== null || needsAgreement}
          onClick={() => onShare(settings)}
        >
          {kind === "assignment" ? t("Give to the course") : t("Share")}
        </button>
      </Footer>
    </>
  );
}

const EMPTY = "";

/** Making a class: its name, and an earlier class to start from. */
export function NewClassForm({
  earlier = [],
  onMade,
}: {
  earlier?: PrimerClass[];
  onMade: (made: PrimerClass) => void;
}) {
  const [name, setName] = useState("");
  const [from, setFrom] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  return (
    <form
      className="grid gap-3"
      onSubmit={async (event) => {
        event.preventDefault();
        if (!name.trim()) return;
        setBusy(true);
        setProblem(null);
        try {
          onMade(await server.newClass({ name: name.trim(), from: from || null }));
        } catch (error) {
          setProblem(messageOf(error));
          setBusy(false);
        }
      }}
    >
      <input
        autoFocus
        className={FIELD}
        aria-label={t("Name of the course")}
        placeholder={t("Such as Statistics with R, group 2")}
        maxLength={120}
        value={name}
        onChange={(event) => setName(event.target.value)}
      />
      {earlier.length > 0 && (
        <Row label={t("Start from")}>
          <Select
            className={FIELD}
            aria-label={t("Start from")}
            value={from}
            options={[
              { value: EMPTY, label: t("An empty course") },
              ...earlier.map((one) => ({ value: one.id, label: one.name })),
            ]}
            onChange={setFrom}
          />
        </Row>
      )}
      <p className="text-xs text-muted-foreground">
        {from
          ? t(
              "The new course gets the same work, not shared yet and without dates. Students and what they did stay in the course they were in.",
            )
          : t(
              "A course has a page with everything you share with it. Students need its link once.",
            )}
      </p>
      {problem && <Problem text={problem} />}
      <div className="flex justify-end">
        <button
          type="submit"
          className={PRIMARY_BUTTON}
          disabled={busy || !name.trim()}
        >
          {t("Make course")}
        </button>
      </div>
    </form>
  );
}
