import { useEffect, useMemo, useState } from "react";
import { BookOpen, FileText, LoaderCircle } from "lucide-react";
import {
  isWorked,
  QUIZ_DRAFT_COUNTS,
  teacherQuestionKinds,
  type TeacherQuestionKind,
} from "@scholarkit/contracts";
import { useBuyCredits, useUpgrade } from "@scholarkit/account-menu";
import type { Course } from "@scholarkit/degree/year";
import type { ServerProject } from "@scholarkit/editor/lib/account";
import { BUTTON, Dialog, PRIMARY_BUTTON } from "@scholarkit/editor/components/Dialog";
import { Select } from "@scholarkit/editor/components/Select";
import { cn } from "@scholarkit/editor/lib/cn";
import { currentLanguage, t, tn } from "@scholarkit/i18n";
import { ASKED_KINDS } from "@scholarkit/quiz";
import {
  draftedQuestions,
  draftProblem,
  likelyTopic,
  type DraftSource,
} from "@/lib/draft-questions";
import type { FoundQuestion } from "@/lib/import/found";
import { useWorked } from "@/lib/worked";
import {
  MOST_PICKED,
  quizCandidates,
  quizNeedsPlan,
  quizTopic,
  quizUsedUp,
  sourceLine,
} from "@/lib/quiz";
import { server } from "@/lib/server";
import { draftQuestionsOffer } from "@/lib/upgrade-offers";
import { FIELD } from "./CardDialog";
import { FoundQuestions, type KeepQuestions } from "./FoundQuestions";

/** From how many sources on the list gets a field to narrow it down. */
const LONG_LIST = 8;

/** What a place has to read, or why it can't be seen. */
type Sources = { of: string; list: DraftSource[]; problem: string | null };

/**
 * Draft questions (Plus and Pro): the assistant writes questions from the teacher's own notes in
 * Cursive and readings in Binder, picked by a course's topic or from any project, each with the
 * passage it rests on. Only the ones the teacher keeps go in the quiz.
 */
export function DraftQuestions({
  courses,
  title,
  asked,
  room,
  onKeep,
  onClose,
}: {
  /** The courses of the study plan in Waypoint, if any. */
  courses: Course[];
  /** The quiz's title: the topic to start with. */
  title: string;
  /** What the quiz asks already. */
  asked: string[];
  room: number;
  onKeep: KeepQuestions;
  onClose: () => void;
}) {
  const [likely] = useState(() => likelyTopic(courses, title));
  const [projects, setProjects] = useState<Array<
    ServerProject & { app: "cursive" | "binder" }
  > | null>(null);
  // Where the material is: "course:<path>" or "project:<id>".
  const [chosen, setChosen] = useState(likely ? `course:${likely.course.path}` : "");
  const from = chosen || (projects?.[0] ? `project:${projects[0].id}` : "");
  const [topicId, setTopicId] = useState(likely?.topic?.id ?? "");
  const [about, setAbout] = useState(title);
  const worked = useWorked();
  const offered = teacherQuestionKinds.filter((kind) => worked || !isWorked({ kind }));
  const [off, setOff] = useState<TeacherQuestionKind[]>([]);
  const kinds = offered.filter((kind) => !off.includes(kind));
  const [count, setCount] = useState<number>(6);
  const [filter, setFilter] = useState("");
  const [sources, setSources] = useState<Sources | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [writing, setWriting] = useState<DraftSource[] | null>(null);
  const [failed, setFailed] = useState<{ problem: string; usedUp: boolean } | null>(
    null,
  );
  const [drafts, setDrafts] = useState<FoundQuestion[] | null>(null);
  const upgrade = useUpgrade();
  const buyCredits = useBuyCredits();

  useEffect(() => {
    let live = true;
    Promise.all(
      (["cursive", "binder"] as const).map((app) =>
        server.projectsIn(app).then(
          (found) => found.map((one) => ({ ...one, app })),
          () => [],
        ),
      ),
    ).then((found) => live && setProjects(found.flat()));
    return () => {
      live = false;
    };
  }, []);

  const course = courses.find((one) => `course:${one.path}` === from) ?? null;
  const topic = course
    ? (course.topics.find((one) => one.id === topicId) ?? course.topics[0] ?? null)
    : null;
  const subject = useMemo(
    () =>
      course && topic
        ? quizTopic(course, topic)
        : {
            course: course?.title.slice(0, 200) ?? "",
            title: about.trim().slice(0, 200),
          },
    [course, topic, about],
  );

  // What there is to read there: a course's by its topic, a project's whole list.
  const place = topic ? `${from} ${topic.id}` : from;
  useEffect(() => {
    if (!from) return;
    let live = true;
    const done = (list: DraftSource[], problem: string | null = null) => {
      if (!live) return;
      setSources({ of: place, list, problem });
      setPicked(
        list
          .filter((one) => one.picked && one.usable)
          .slice(0, MOST_PICKED)
          .map((one) => one.key),
      );
    };
    const load = async () => {
      if (!from.startsWith("project:")) {
        if (!course || !topic) return done([]);
        const candidates = quizCandidates(course, topic);
        if (!candidates.length) return done([]);
        const { sources: states } = await server.quizSources({
          topic: quizTopic(course, topic),
          sources: candidates.map((one) => one.source),
        });
        return done(
          candidates.map((one, n) => ({
            key: one.key,
            source: one.source,
            title: one.title,
            detail: sourceLine(one, states[n], topic),
            usable: states[n]?.state === "ready",
            picked: one.picked,
          })),
        );
      }
      const { sources: list } = await server.material(from.slice("project:".length));
      done(
        list.map((one, n) => ({
          key: `${n}`,
          ...one,
          usable: true,
          // One page is no choice.
          picked: list.length === 1,
        })),
      );
    };
    load().catch((error: unknown) => done([], draftProblem(error)));
    return () => {
      live = false;
    };
    // The topic is named by `place`: a study plan that syncs meanwhile doesn't start over.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [place]);

  useEffect(() => {
    if (!writing) return;
    let live = true;
    server
      .quizDrafts({
        topic: subject,
        sources: writing.map((one) => one.source),
        kinds,
        count: Math.min(count, room),
        language: currentLanguage(),
        asked,
      })
      .then(
        (answer) => {
          if (!live) return;
          setWriting(null);
          setDrafts(draftedQuestions(answer, writing));
        },
        (error: unknown) => {
          if (!live) return;
          setWriting(null);
          setFailed({ problem: draftProblem(error), usedUp: quizUsedUp(error) });
          if (quizNeedsPlan(error)) upgrade?.(draftQuestionsOffer());
        },
      );
    return () => {
      live = false;
    };
    // What was asked for when it started.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [writing]);

  if (drafts)
    return (
      <Dialog
        title={t("Draft questions")}
        className="questions-dialog"
        onBack={() => setDrafts(null)}
        onClose={onClose}
      >
        <FoundQuestions
          intro={tn(
            drafts.length,
            "One draft. Only what you keep goes in the quiz.",
            "{count} drafts. Only what you keep goes in the quiz.",
          )}
          found={{ questions: drafts, left: [] }}
          room={room}
          onKeep={onKeep}
          onClose={onClose}
        />
      </Dialog>
    );

  if (writing)
    return (
      <Dialog
        title={t("Draft questions")}
        className="questions-dialog"
        onClose={onClose}
      >
        <div className="grid h-56 place-items-center content-center gap-3 text-[13px] text-muted-foreground">
          <LoaderCircle className="size-5 animate-spin" aria-hidden />
          <p role="status">
            {t("Writing questions from what you picked. This can take a minute.")}
          </p>
        </div>
        <div className="flex justify-end">
          <button type="button" className={BUTTON} onClick={() => setWriting(null)}>
            {t("Cancel")}
          </button>
        </div>
      </Dialog>
    );

  const list = sources?.of === place ? sources.list : null;
  const narrowed = filter.trim().toLocaleLowerCase();
  const shown = (list ?? []).filter(
    (one) =>
      !narrowed ||
      picked.includes(one.key) ||
      `${one.title} ${one.detail}`.toLocaleLowerCase().includes(narrowed),
  );
  const nowhere = !from && projects !== null;
  const start = () => {
    setFailed(null);
    setWriting(picked.flatMap((key) => (list ?? []).filter((one) => one.key === key)));
  };

  return (
    <Dialog title={t("Draft questions")} className="questions-dialog" onClose={onClose}>
      <p className="mt-1 text-[13px] text-muted-foreground">
        {t(
          "The assistant writes questions from your own notes and readings, each with the passage it rests on. Only what you keep goes in the quiz.",
        )}
      </p>
      {nowhere ? (
        <p className="mt-4 rounded-lg border p-4 text-[13px]">
          {t(
            "There is nothing to draft from yet. Write your lecture notes in Cursive, or add your readings in Binder, and they show up here.",
          )}
        </p>
      ) : (
        <div className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-4 text-[13px]">
          <div className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2">
            <div className="grid gap-1">
              <span className="quiz-label">{t("From")}</span>
              <Select
                className={FIELD}
                aria-label={t("From")}
                value={from}
                options={[
                  ...courses.map((one) => ({
                    value: `course:${one.path}`,
                    label: one.title,
                    note: "Waypoint",
                  })),
                  ...(projects ?? []).map((one) => ({
                    value: `project:${one.id}`,
                    label: one.name,
                    note: one.app === "cursive" ? "Cursive" : "Binder",
                  })),
                ]}
                onChange={(value) => {
                  setChosen(value);
                  setFilter("");
                }}
              />
            </div>
            <label className="grid gap-1">
              <span className="quiz-label">{t("Topic")}</span>
              {course && topic ? (
                <Select
                  className={FIELD}
                  aria-label={t("Topic")}
                  value={topic.id}
                  options={course.topics.map((one) => ({
                    value: one.id,
                    label: one.title,
                  }))}
                  onChange={setTopicId}
                />
              ) : (
                <input
                  className={FIELD}
                  aria-label={t("Topic")}
                  maxLength={200}
                  placeholder={t("What the questions are about")}
                  value={about}
                  onChange={(event) => setAbout(event.target.value)}
                />
              )}
            </label>
          </div>

          <div>
            <div className="quiz-label">
              {t("Read these, up to {count}", { count: MOST_PICKED })}
            </div>
            {(list?.length ?? 0) > LONG_LIST && (
              <input
                type="search"
                className={cn(FIELD, "mt-1")}
                aria-label={t("Find a page or reading")}
                placeholder={t("Find a page or reading")}
                value={filter}
                onChange={(event) => setFilter(event.target.value)}
              />
            )}
            <div className="mt-1 max-h-60 overflow-y-auto rounded-lg border">
              {!list ? (
                <div className="grid h-20 place-items-center text-muted-foreground">
                  <LoaderCircle
                    className="size-5 animate-spin"
                    aria-label={t("Loading")}
                  />
                </div>
              ) : !shown.length ? (
                <p className="p-3 text-muted-foreground">
                  {sources?.problem ??
                    (list.length
                      ? t("Nothing found.")
                      : course
                        ? t(
                            "No notes or readings on this topic in your study plan yet. Pick a Cursive project or a binder instead.",
                          )
                        : t("Nothing in here yet."))}
                </p>
              ) : (
                <ul className="divide-y">
                  {shown.map((one) => {
                    const on = picked.includes(one.key);
                    const Icon = one.source.kind === "notes" ? FileText : BookOpen;
                    return (
                      <li key={one.key}>
                        <label
                          className={cn(
                            "flex items-center gap-3 px-3 py-2",
                            one.usable
                              ? "cursor-pointer hover:bg-muted/50"
                              : "opacity-60",
                          )}
                        >
                          <input
                            type="checkbox"
                            className="size-4 flex-none accent-[var(--primary-fill)]"
                            checked={on}
                            disabled={
                              !one.usable || (!on && picked.length >= MOST_PICKED)
                            }
                            onChange={(event) =>
                              setPicked(
                                event.target.checked
                                  ? [...picked, one.key]
                                  : picked.filter((key) => key !== one.key),
                              )
                            }
                          />
                          <Icon
                            className="size-3.5 flex-none text-muted-foreground"
                            aria-hidden
                          />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-medium">
                              {one.title}
                            </span>
                            {one.detail && (
                              <span className="block truncate text-xs text-muted-foreground">
                                {one.detail}
                              </span>
                            )}
                          </span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>

          <fieldset>
            <legend className="quiz-label">{t("Kinds of question")}</legend>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {offered.map((kind) => {
                const { label, icon: Icon } = ASKED_KINDS[kind];
                const on = kinds.includes(kind);
                return (
                  <button
                    key={kind}
                    type="button"
                    className={cn("quiz-pill", on && "quiz-pill-on")}
                    aria-pressed={on}
                    onClick={() =>
                      setOff(on ? [...off, kind] : off.filter((one) => one !== kind))
                    }
                  >
                    <Icon aria-hidden />
                    {t(label)}
                  </button>
                );
              })}
            </div>
          </fieldset>
        </div>
      )}
      {failed && (
        <p className="mt-3 text-[13px] text-destructive" role="alert">
          {failed.problem}
        </p>
      )}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        {!nowhere && (
          <div
            className="found-count"
            role="group"
            aria-label={t("How many questions")}
          >
            {QUIZ_DRAFT_COUNTS.map((one) => (
              <button
                key={one}
                type="button"
                aria-pressed={count === one}
                onClick={() => setCount(one)}
              >
                {one}
              </button>
            ))}
          </div>
        )}
        <span className="flex-1" />
        <button type="button" className={BUTTON} onClick={onClose}>
          {t("Cancel")}
        </button>
        {failed?.usedUp && buyCredits && (
          <button type="button" className={PRIMARY_BUTTON} onClick={buyCredits}>
            {t("Buy credits")}
          </button>
        )}
        {!(failed?.usedUp && buyCredits) && (
          <button
            type="button"
            className={PRIMARY_BUTTON}
            disabled={!picked.length || !kinds.length || !subject.title}
            onClick={start}
          >
            {tn(Math.min(count, room), "Draft one question", "Draft {count} questions")}
          </button>
        )}
      </div>
    </Dialog>
  );
}
