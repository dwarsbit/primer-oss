import type { ReactNode } from "react";
import { ArrowUpRight, GraduationCap, Target } from "lucide-react";
import type { PrimerDeck, PrimerStatsResponse } from "@scholarkit/contracts";
import { BUTTON, PRIMARY_BUTTON } from "@scholarkit/editor/components/Dialog";
import { cn } from "@scholarkit/editor/lib/cn";
import { formatDate, formatNumber, t, tn } from "@scholarkit/i18n";
import { confidenceOf, type WeakSpot } from "@scholarkit/degree/audit";
import { dateOf, daysBetween, type Course, type Day } from "@scholarkit/degree/year";
import { courseColor, fromToday, lectureLabel, longDay } from "@/lib/labels";
import { EXAM_MINUTES } from "@/lib/quiz-master";
import { reviewMinutes } from "@/lib/cards";
import {
  AHEAD_DAYS,
  type ComingExam,
  examToRehearse,
  practicedTopics,
} from "@/lib/today";
import type { View } from "@/lib/views";
import { basedOn, ConfidenceBars, ConfidenceLabel } from "./Confidence";

/** A card on a page: a rounded box with a title row. */
export function Card({
  icon,
  title,
  aside,
  children,
  className,
}: {
  icon?: ReactNode;
  title: string;
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("rounded-xl border bg-card px-4 py-3.5", className)}>
      <div className="flex items-center gap-2 pb-2">
        {icon}
        <h2 className="text-[13px] font-semibold">{title}</h2>
        {aside && (
          <div className="ml-auto truncate text-xs text-muted-foreground">{aside}</div>
        )}
      </div>
      {children}
    </section>
  );
}

/** The cards to review today, per deck, with Start review; nothing when none are due. */
function ToReview({
  decks,
  courses,
  onOpen,
}: {
  decks: PrimerDeck[];
  courses: Course[];
  onOpen: (view: View) => void;
}) {
  const due = decks.filter((deck) => deck.due + deck.new > 0);
  const count = due.reduce((sum, deck) => sum + deck.due + deck.new, 0);
  if (count === 0) return null;
  return (
    <section className="mt-5 flex flex-wrap items-center gap-4 rounded-xl border bg-card px-4 py-4">
      <span
        className="grid size-12 flex-none place-items-center rounded-lg border border-tint-edge bg-tint-soft text-[17px] font-semibold tabular-nums text-tint-foreground"
        aria-hidden
      >
        {formatNumber(count)}
      </span>
      <div className="min-w-0 flex-1">
        <h2 className="text-[17px] font-semibold tracking-tight">
          {tn(count, "One card to review", "{count} cards to review")}
        </h2>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
          {due.map((deck) => {
            const course = deck.course
              ? courses.find((one) => one.path === deck.course)
              : undefined;
            return (
              <span key={deck.id} className="inline-flex items-center gap-1.5">
                <span
                  className="course-dot"
                  style={{
                    background: course
                      ? courseColor(course.color)
                      : "var(--muted-foreground)",
                  }}
                  aria-hidden
                />
                {course?.title ?? deck.name} {formatNumber(deck.due + deck.new)}
              </span>
            );
          })}
          <span>
            {tn(reviewMinutes(count), "about a minute", "about {count} minutes")}
          </span>
        </p>
      </div>
      <button
        type="button"
        className={PRIMARY_BUTTON}
        onClick={() => onOpen({ kind: "review", deck: null })}
      >
        {t("Start review")}
      </button>
    </section>
  );
}

/** "In Waypoint", with Waypoint's address: where the courses and topics come from. */
function FromWaypoint({ label, href }: { label: string; href: string }) {
  return (
    <a
      href={href}
      className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
    >
      {label}
      <ArrowUpRight className="size-3" aria-hidden />
    </a>
  );
}

/** "Lectures 1 to 6 · 30%": what an exam covers and what it counts for. */
export function examDetail(one: ComingExam): string {
  const parts: string[] = [];
  if (one.lectures)
    parts.push(
      one.lectures.from === one.lectures.to
        ? lectureLabel(String(one.lectures.from))
        : t("Lectures {from} to {to}", one.lectures),
    );
  else if (one.topics.length === one.course.topics.length && one.topics.length > 0)
    parts.push(t("Every topic"));
  if (one.exam.weight.trim()) parts.push(one.exam.weight.trim());
  return parts.join(" · ");
}

/** A day as a calendar sheet: "MAR" over "29". */
export function DayTile({ day, soon }: { day: Day; soon?: boolean }) {
  const date = dateOf(day);
  return (
    <span
      className={cn(
        "flex w-10 flex-none flex-col items-center rounded-md border py-0.5 leading-none",
        soon && "border-tint-edge bg-tint-soft text-tint-foreground",
      )}
      aria-hidden
    >
      <span className="pt-0.5 text-[10px] font-medium uppercase">
        {formatDate(date, { month: "short" })}
      </span>
      <span className="pb-0.5 text-[17px] font-semibold tabular-nums">
        {formatDate(date, { day: "numeric" })}
      </span>
    </span>
  );
}

/**
 * Today: what to practice now. The weak spots before the exams of the coming weeks, as
 * Waypoint's Audit finds them, the next exam to rehearse, the exams coming up and the last week.
 */
export function Today({
  header,
  courses,
  spots,
  exams,
  today,
  stats,
  decks,
  waypoint,
  onOpen,
}: {
  header: ReactNode;
  courses: Course[];
  spots: WeakSpot[];
  exams: ComingExam[];
  today: Day;
  /** Reviews of the last week; null while it loads or when it couldn't. */
  stats: PrimerStatsResponse | null;
  /** The decks, with their cards due now; null while they load. */
  decks: PrimerDeck[] | null;
  /** The degree in Waypoint. */
  waypoint: string;
  onOpen: (view: View) => void;
}) {
  const rehearse = examToRehearse(courses, today);
  const first = spots[0];
  const shown = spots.slice(0, 6);
  const practiced = practicedTopics(courses, today);

  const soon = exams.some((one) => daysBetween(today, one.exam.due) <= AHEAD_DAYS);
  const title =
    spots.length > 0
      ? tn(
          spots.length,
          "One weak spot before your exams",
          "{count} weak spots before your exams",
        )
      : soon
        ? t("You're on top of your exams")
        : t("No exams in the next four weeks");
  const line = first
    ? `${t("{exam} for {course} is {when}.", {
        exam: first.exam.title,
        course: first.course.title,
        when: fromToday(first.exam.due, today),
      })} ${
        first.confidence.rating === null
          ? t("{topic} hasn't been checked yet.", { topic: first.topic.title })
          : first.confidence.rating === "shaky"
            ? t("{topic} is still shaky.", { topic: first.topic.title })
            : t("{topic} is getting there.", { topic: first.topic.title })
      }`
    : soon
      ? t(
          "Every topic of the coming exams is fairly sure or solid. Practice any topic from its course.",
        )
      : exams.length > 0
        ? t("Practice any topic from its course.")
        : t("Practice any topic from its course, or add your exams in Waypoint.");

  return (
    <>
      {header}
      <div className="page-body">
        <div className="today">
          <div className="min-w-0">
            <h2 className="text-[19px] font-semibold tracking-tight">{title}</h2>
            <p className="mt-1 text-[13px] text-muted-foreground">{line}</p>

            {decks && <ToReview decks={decks} courses={courses} onOpen={onOpen} />}

            {shown.length > 0 && (
              <Card
                className={
                  decks?.some((deck) => deck.due + deck.new > 0) ? "mt-4" : "mt-5"
                }
                icon={<Target className="size-4" aria-hidden />}
                title={t("Practice the weak spots")}
                aside={
                  <FromWaypoint
                    label={t("From your Audit in Waypoint")}
                    href={waypoint}
                  />
                }
              >
                <ul className="divide-y">
                  {shown.map((spot) => (
                    <SpotRow
                      key={`${spot.course.path}\n${spot.topic.id}`}
                      spot={spot}
                      onPractice={() =>
                        onOpen({
                          kind: "practice",
                          course: spot.course.path,
                          topic: spot.topic.id,
                          style: "practice",
                        })
                      }
                    />
                  ))}
                </ul>
                {spots.length > shown.length && (
                  <p className="pt-2 text-xs text-muted-foreground">
                    {tn(
                      spots.length - shown.length,
                      "And one more in your courses.",
                      "And {count} more in your courses.",
                    )}
                  </p>
                )}
              </Card>
            )}

            {rehearse && (
              <Card
                className="mt-4"
                icon={<GraduationCap className="size-4" aria-hidden />}
                title={t("Rehearse: {exam}", { exam: rehearse.exam.title })}
              >
                <div className="flex flex-wrap items-center gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px]">
                      {t("{course} · {day}", {
                        course: rehearse.course.title,
                        day: longDay(rehearse.exam.due, rehearse.exam.time),
                      })}
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                      {tn(
                        rehearse.topics.length,
                        "One topic, {minutes} minutes on the clock, no hints, marked at the end.",
                        "{count} topics mixed, {minutes} minutes on the clock, no hints, marked at the end.",
                        { minutes: EXAM_MINUTES },
                      )}
                    </p>
                  </div>
                  <button
                    type="button"
                    className={PRIMARY_BUTTON}
                    onClick={() =>
                      onOpen({
                        kind: "practice",
                        course: rehearse.course.path,
                        topic: (rehearse.topics[0] ?? rehearse.course.topics[0]).id,
                        style: "exam",
                      })
                    }
                  >
                    {t("Start rehearsal")}
                  </button>
                </div>
              </Card>
            )}
          </div>

          <div className="flex min-w-0 flex-col gap-4">
            <Card title={t("Exams coming up")}>
              {exams.length === 0 ? (
                <p className="pb-1 text-xs text-muted-foreground">
                  {t("No exams this year. Add them to your courses in Waypoint.")}
                </p>
              ) : (
                <ul className="divide-y">
                  {exams.slice(0, 4).map((one) => (
                    <ExamRow
                      key={`${one.course.path}\n${one.exam.id}`}
                      one={one}
                      today={today}
                      onOpen={() => onOpen({ kind: "course", course: one.course.path })}
                    />
                  ))}
                </ul>
              )}
              <div className="pt-2">
                <FromWaypoint
                  label={t("From your study plan in Waypoint")}
                  href={waypoint}
                />
              </div>
            </Card>
            <LastWeek stats={stats} practiced={practiced} />
          </div>
        </div>
      </div>
    </>
  );
}

/** A weak spot: the topic, its course and what its confidence rests on, the bars, Practice. */
function SpotRow({ spot, onPractice }: { spot: WeakSpot; onPractice: () => void }) {
  return (
    <li className="flex items-center gap-3 py-2">
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px]">{spot.topic.title}</p>
        <p className="mt-0.5 flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
          <span
            className="status-dot"
            style={{ background: courseColor(spot.course.color) }}
            aria-hidden
          />
          <span className="truncate">{spot.course.title}</span>
          <span className="truncate">{basedOn(spot.confidence)}</span>
        </p>
      </div>
      <ConfidenceBars rating={spot.confidence.rating} />
      <span className="hidden w-24 text-xs sm:block">
        <ConfidenceLabel confidence={spot.confidence} />
      </span>
      <button type="button" className={BUTTON} onClick={onPractice}>
        {t("Practice")}
      </button>
    </li>
  );
}

/** An exam to come: its day, its name, its course and what it covers, how far off it is. */
function ExamRow({
  one,
  today,
  onOpen,
}: {
  one: ComingExam;
  today: Day;
  onOpen: () => void;
}) {
  const days = daysBetween(today, one.exam.due);
  const weak = one.topics.filter((topic) => {
    const rating = confidenceOf(topic).rating;
    return rating === null || rating === "shaky" || rating === "getting-there";
  }).length;
  const detail = examDetail(one);
  return (
    <li>
      <button
        type="button"
        className="flex w-full items-start gap-2.5 py-2 text-left"
        onClick={onOpen}
      >
        <DayTile day={one.exam.due} soon={days <= 14} />
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline gap-2">
            <span className="min-w-0 flex-1 truncate text-[13px]">
              {one.exam.title}
            </span>
            <span
              className={cn(
                "flex-none text-xs",
                days <= 14
                  ? "font-medium text-tint-foreground"
                  : "text-muted-foreground",
              )}
            >
              {fromToday(one.exam.due, today)}
            </span>
          </span>
          <span className="mt-0.5 flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
            <span
              className="status-dot"
              style={{ background: courseColor(one.course.color) }}
              aria-hidden
            />
            <span className="truncate">{one.course.title}</span>
          </span>
          {(detail || weak > 0) && (
            <span className="mt-0.5 block truncate text-xs text-muted-foreground">
              {[detail, weak > 0 ? tn(weak, "One weak spot", "{count} weak spots") : ""]
                .filter(Boolean)
                .join(" · ")}
            </span>
          )}
        </span>
      </button>
    </li>
  );
}

/** The last seven days: cards reviewed a day, how many were remembered, topics practiced. */
function LastWeek({
  stats,
  practiced,
}: {
  stats: PrimerStatsResponse | null;
  practiced: number;
}) {
  const days = stats?.days ?? [];
  const reviewed = days.reduce((sum, day) => sum + day.reviewed, 0);
  const remembered = days.reduce((sum, day) => sum + day.remembered, 0);
  if (reviewed === 0 && practiced === 0) return null;
  const most = Math.max(1, ...days.map((day) => day.reviewed));
  return (
    <Card title={t("Last 7 days")}>
      {reviewed > 0 && (
        <div className="flex h-20 items-end gap-1.5" aria-hidden>
          {days.map((day, n) => (
            <div key={day.day} className="flex flex-1 flex-col items-center gap-1">
              <div
                className={cn(
                  "w-full rounded-sm",
                  n === days.length - 1 ? "bg-primary-fill" : "bar-past",
                )}
                style={{ height: `${Math.max(2, (day.reviewed / most) * 56)}px` }}
              />
              <span className="text-[10px] text-muted-foreground">
                {formatDate(dateOf(day.day), { weekday: "short" })}
              </span>
            </div>
          ))}
        </div>
      )}
      <dl className="mt-2 grid grid-cols-3 gap-2">
        {reviewed > 0 && (
          <>
            <Figure value={formatNumber(reviewed)} label={t("cards reviewed")} />
            <Figure
              value={formatNumber(remembered / reviewed, { style: "percent" })}
              label={t("remembered")}
            />
          </>
        )}
        <Figure value={formatNumber(practiced)} label={t("topics practiced")} />
      </dl>
    </Card>
  );
}

function Figure({ value, label }: { value: string; label: string }) {
  return (
    <div className="flex flex-col">
      <dt className="order-2 text-xs leading-snug text-muted-foreground">{label}</dt>
      <dd className="order-1 text-[17px] font-semibold tabular-nums">{value}</dd>
    </div>
  );
}
