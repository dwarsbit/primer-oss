import type { ReactNode } from "react";
import { ArrowUpRight, Zap } from "lucide-react";
import { BUTTON, PRIMARY_BUTTON } from "@scholarkit/editor/components/Dialog";
import { cn } from "@scholarkit/editor/lib/cn";
import { t, tn } from "@scholarkit/i18n";
import { confidenceOf } from "@scholarkit/degree/audit";
import type { Course, Day, Topic } from "@scholarkit/degree/year";
import { ago, fromToday, lectureLabel } from "@/lib/labels";
import { courseTopics } from "@/lib/today";
import type { View } from "@/lib/views";
import { basedOn, ConfidenceBars, ConfidenceLabel } from "./Confidence";
import { Illustration } from "@scholarkit/illustrations";

/**
 * A course: its next exam with Start rehearsal, then every topic with how sure you are of it
 * and Practice. The topics the next exam covers come first.
 */
export function CourseView({
  header,
  course,
  today,
  waypoint,
  onOpen,
}: {
  header: ReactNode;
  course: Course;
  today: Day;
  /** The course in Waypoint. */
  waypoint: string;
  onOpen: (view: View) => void;
}) {
  const { exam, covered, other } = courseTopics(course, today);
  const practice = (topic: Topic, style: "practice" | "quick" | "exam") =>
    onOpen({ kind: "practice", course: course.path, topic: topic.id, style });

  return (
    <>
      {header}
      <div className="page-body">
        <div className={cn("page-column", course.topics.length === 0 && "is-empty")}>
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
                today={today}
                onPractice={practice}
              />
              {other.length > 0 && (
                <TopicList
                  title={t("Other topics")}
                  topics={other}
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

function TopicList({
  title,
  topics,
  today,
  onPractice,
}: {
  title: string;
  topics: Topic[];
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
            <li key={topic.id} className="flex items-center gap-3 py-2">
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
            </li>
          );
        })}
      </ul>
    </section>
  );
}
