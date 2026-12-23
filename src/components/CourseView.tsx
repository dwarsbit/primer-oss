import { useEffect, useMemo, useState, type ReactNode } from "react";
import type { CourseWork } from "@scholarkit/contracts";
import { ArrowUpRight, FileText, ListChecks, Zap } from "lucide-react";
import { BUTTON, PRIMARY_BUTTON } from "@scholarkit/editor/components/Dialog";
import { cn } from "@scholarkit/editor/lib/cn";
import { t, tn } from "@scholarkit/i18n";
import { confidenceOf } from "@scholarkit/degree/audit";
import { templateAddress } from "@scholarkit/degree/template";
import type { Course, Day, Topic, Year } from "@scholarkit/degree/year";
import { workByTopic } from "@/lib/class-course";
import { ago, fromToday, lectureLabel } from "@/lib/labels";
import { server } from "@/lib/server";
import { shortDay } from "@/lib/sharing";
import { courseTopics } from "@/lib/today";
import type { View } from "@/lib/views";
import { basedOn, ConfidenceBars, ConfidenceLabel } from "./Confidence";
import { Illustration } from "@scholarkit/illustrations";
import { pointsText } from "@scholarkit/quiz";

/**
 * A course: its next exam with Start rehearsal, then every topic with how sure you are of it
 * and Practice. The topics the next exam covers come first.
 */
export function CourseView({
  header,
  course,
  year,
  today,
  waypoint,
  onOpen,
}: {
  header: ReactNode;
  course: Course;
  year: Year | null;
  today: Day;
  /** The course in Waypoint. */
  waypoint: string;
  onOpen: (view: View) => void;
}) {
  const { exam, covered, other } = courseTopics(course, today);
  const work = useCourseWork(course);
  const { byTopic, rest } = useMemo(
    () => (year ? workByTopic(course, year, work) : { byTopic: new Map(), rest: [] }),
    [course, year, work],
  );
  const practice = (topic: Topic, style: "practice" | "quick" | "exam") =>
    onOpen({ kind: "practice", course: course.path, topic: topic.id, style });

  return (
    <>
      {header}
      <div className="page-body">
        <div
          className={cn(
            "page-column",
            course.topics.length === 0 && !rest.length && "is-empty",
          )}
        >
          {exam && covered.length > 0 && (
            <section className="mb-5 flex flex-wrap items-center gap-3 rounded-xl border bg-card px-4 py-3.5">
              <div className="min-w-0 flex-1">
                <h2 className="text-[13px] font-semibold">
                  {t("{exam} {when}", {
                    exam: exam.title,
                    when: fromToday(exam.due, today),
                  })}
                </h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {tn(
                    covered.length,
                    "It covers one topic. Rehearse it with the clock running, marked like the real thing.",
                    "It covers {count} topics. Rehearse it with the clock running, marked like the real thing.",
                  )}
                </p>
              </div>
              <button
                type="button"
                className={PRIMARY_BUTTON}
                onClick={() => practice(covered[0], "exam")}
              >
                {t("Start rehearsal")}
              </button>
            </section>
          )}

          {rest.length > 0 && (
            <section className="mb-5">
              <h2 className="px-1 pb-1.5 text-xs font-medium text-muted-foreground">
                {t("From your teacher")}
              </h2>
              <div className="grid gap-2">
                {rest.map((one) => (
                  <TeacherWorkRow key={one.id} work={one} />
                ))}
              </div>
            </section>
          )}
          {course.topics.length === 0 ? (
            <div className="page-empty text-[13px] text-muted-foreground">
              <Illustration name="signpost" width={140} className="mb-2" />
              <p>
                {t(
                  "This course has no topics yet. Add what its exams ask about in Waypoint.",
                )}
              </p>
              <a
                href={waypoint}
                className="mt-2 inline-flex items-center gap-1 text-foreground underline-offset-2 hover:underline"
              >
                {t("Open in Waypoint")}
                <ArrowUpRight className="size-3.5" aria-hidden />
              </a>
            </div>
          ) : (
            <>
              <TopicList
                title={exam ? t("For {exam}", { exam: exam.title }) : t("Topics")}
                topics={covered}
                work={byTopic}
                today={today}
                onPractice={practice}
              />
              {other.length > 0 && (
                <TopicList
                  title={t("Other topics")}
                  topics={other}
                  work={byTopic}
                  today={today}
                  onPractice={practice}
                />
              )}
            </>
          )}
        </div>
      </div>
    </>
  );
}

/** What teachers gave the classes of this course, for a course added from their template. */
function useCourseWork({ template }: Course): CourseWork[] {
  const address = template ? templateAddress(template.source) : null;
  const path = template?.course ?? null;
  const [found, setFound] = useState<{ of: string; work: CourseWork[] } | null>(null);
  const key = `${address}\n${path}`;
  useEffect(() => {
    if (!address || !path) return;
    let live = true;
    // The topics don't wait for it, and show without it.
    server.courseWork(address, path).then(
      (work) => live && setFound({ of: key, work }),
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [address, path, key]);
  return found?.of === key ? found.work : NO_WORK;
}
const NO_WORK: CourseWork[] = [];

/** A teacher's quiz or assignment: who gave it, how it went, and where it opens. */
function TeacherWorkRow({ work, className }: { work: CourseWork; className?: string }) {
  // As it was when the page was made: a day more or less open is seen on the next visit.
  const [now] = useState(() => Date.now());
  const waiting = work.opens !== null && Date.parse(work.opens) > now;
  const given = work.kind === "assignment";
  const Icon = given ? FileText : ListChecks;
  return (
    <div className={cn("teacher-quiz", className)}>
      <Icon className="size-4 flex-none text-muted-foreground" aria-hidden />
      <p className="min-w-0 flex-1">
        <span className="font-medium">{work.title}</span>{" "}
        <span className="text-muted-foreground">
          {[
            t("from {teacher}", { teacher: work.by }),
            given
              ? pointsText(work.points)
              : tn(work.questions, "One question", "{count} questions"),
            work.due && t("due {day}", { day: shortDay(work.due) }),
          ]
            .filter(Boolean)
            .join(" · ")}
        </span>
      </p>
      {waiting ? (
        <span className="flex-none text-muted-foreground">
          {t("Opens {day}", { day: shortDay(work.opens!) })}
        </span>
      ) : (
        <>
          {work.best ? (
            <span className="flex-none text-muted-foreground tabular-nums">
              {t("{right} of {count}", {
                right: work.best.right,
                count: work.best.of,
              })}
            </span>
          ) : work.tries > 0 ? (
            <span className="flex-none text-muted-foreground">
              {given ? t("Handed in") : t("Answered")}
            </span>
          ) : null}
          <a
            className={cn(BUTTON, "flex flex-none items-center")}
            href={work.url}
            target="_blank"
            rel="noreferrer"
          >
            {work.tries === 0 ? t("Start") : given ? t("Open") : t("Try again")}
          </a>
        </>
      )}
    </div>
  );
}

function TopicList({
  title,
  topics,
  work,
  today,
  onPractice,
}: {
  title: string;
  topics: Topic[];
  /** The teacher's quizzes and assignments, by topic. */
  work: Map<string, CourseWork[]>;
  today: Day;
  onPractice: (topic: Topic, style: "practice" | "quick") => void;
}) {
  if (topics.length === 0) return null;
  return (
    <section className="mb-5">
      <h2 className="px-1 pb-1.5 text-xs font-medium text-muted-foreground">{title}</h2>
      <ul className="divide-y rounded-xl border bg-card px-4">
        {topics.map((topic) => {
          const confidence = confidenceOf(topic);
          const last = confidence.last;
          return (
            <li key={topic.id} className="py-2">
              <div className="flex items-center gap-3">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px]">{topic.title}</p>
                  <p className="mt-0.5 truncate text-xs text-muted-foreground">
                    {[
                      topic.lecture.trim() ? lectureLabel(topic.lecture) : "",
                      basedOn(confidence),
                      last ? ago(last.on, today) : "",
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
                <ConfidenceBars rating={confidence.rating} />
                <span className="hidden w-24 text-xs sm:block">
                  <ConfidenceLabel confidence={confidence} />
                </span>
                <button
                  type="button"
                  className={BUTTON}
                  title={t("Quick check: a few multiple-choice questions")}
                  aria-label={t("Quick check")}
                  onClick={() => onPractice(topic, "quick")}
                >
                  <Zap className="size-3.5" aria-hidden />
                </button>
                <button
                  type="button"
                  className={BUTTON}
                  onClick={() => onPractice(topic, "practice")}
                >
                  {t("Practice")}
                </button>
              </div>
              {work.get(topic.id)?.map((one) => (
                <TeacherWorkRow key={one.id} work={one} className="mt-2" />
              ))}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
