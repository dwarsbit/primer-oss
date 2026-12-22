import type { ReactNode } from "react";
import { BUTTON, PRIMARY_BUTTON } from "@scholarkit/editor/components/Dialog";
import { cn } from "@scholarkit/editor/lib/cn";
import { formatList, t, tn } from "@scholarkit/i18n";
import { standing } from "@scholarkit/degree/audit";
import type { Day, Rating } from "@scholarkit/degree/year";
import { courseColor, fromToday, longDay, ratingLabel, ratingTone } from "@/lib/labels";
import type { ComingExam } from "@/lib/today";
import type { View } from "@/lib/views";
import { TONE_FILL } from "./Confidence";
import { DayTile, examDetail } from "./Today";

const ORDER: Array<Rating | "unchecked"> = [
  "solid",
  "fairly-sure",
  "getting-there",
  "shaky",
  "unchecked",
];

/** The exams still to come, each with how its topics stand and Start rehearsal. */
export function Exams({
  header,
  exams,
  today,
  onOpen,
}: {
  header: ReactNode;
  exams: ComingExam[];
  today: Day;
  onOpen: (view: View) => void;
}) {
  return (
    <>
      {header}
      <div className="page-body">
        <div className={cn("page-column", exams.length === 0 && "is-empty")}>
          {exams.length === 0 ? (
            <p className="page-empty text-[13px] text-muted-foreground">
              {t("No exams to come this year. Add them to your courses in Waypoint.")}
            </p>
          ) : (
            <ul className="flex flex-col gap-3">
              {exams.map((one) => (
                <ExamCard
                  key={`${one.course.path}\n${one.exam.id}`}
                  one={one}
                  today={today}
                  onOpen={onOpen}
                />
              ))}
            </ul>
          )}
        </div>
      </div>
    </>
  );
}

function ExamCard({
  one,
  today,
  onOpen,
}: {
  one: ComingExam;
  today: Day;
  onOpen: (view: View) => void;
}) {
  const counts = standing(one.topics);
  const total = one.topics.length;
  const said = ORDER.filter((key) => counts[key] > 0).map((key) =>
    key === "unchecked"
      ? t("{count} not checked", { count: counts[key] })
      : t("{count} {rating}", {
          count: counts[key],
          rating: ratingLabel(key).toLocaleLowerCase(),
        }),
  );
  return (
    <li className="rounded-xl border bg-card px-4 py-3.5">
      <div className="flex items-start gap-3">
        <DayTile day={one.exam.due} />
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-2">
            <h2 className="min-w-0 flex-1 truncate text-[13px] font-semibold">
              {one.exam.title}
            </h2>
            <span className="flex-none text-xs text-muted-foreground">
              {fromToday(one.exam.due, today)}
            </span>
          </div>
          <p className="mt-0.5 flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
            <span
              className="status-dot"
              style={{ background: courseColor(one.course.color) }}
              aria-hidden
            />
            <span className="truncate">
              {[one.course.title, longDay(one.exam.due, one.exam.time), examDetail(one)]
                .filter(Boolean)
                .join(" · ")}
            </span>
          </p>
        </div>
      </div>
      {total > 0 ? (
        <>
          <div
            className="mt-3 flex h-1.5 gap-[3px] overflow-hidden rounded-full"
            aria-hidden
          >
            {ORDER.map((key) =>
              counts[key] > 0 ? (
                <span
                  key={key}
                  className={
                    key === "unchecked" ? "bg-muted" : TONE_FILL[ratingTone(key)]
                  }
                  style={{ flex: counts[key] }}
                />
              ) : null,
            )}
          </div>
          <p className="mt-1.5 text-xs text-muted-foreground">
            {tn(total, "One topic: {standing}", "{count} topics: {standing}", {
              standing: formatList(said),
            })}
          </p>
        </>
      ) : (
        <p className="mt-3 text-xs text-muted-foreground">
          {t("No topics for this exam yet. Add them to the course in Waypoint.")}
        </p>
      )}
      <div className="mt-3 flex justify-end gap-2">
        <button
          type="button"
          className={BUTTON}
          onClick={() => onOpen({ kind: "course", course: one.course.path })}
        >
          {t("Topics")}
        </button>
        <button
          type="button"
          className={PRIMARY_BUTTON}
          disabled={total === 0}
          onClick={() =>
            onOpen({
              kind: "practice",
              course: one.course.path,
              topic: one.topics[0].id,
              style: "exam",
            })
          }
        >
          {t("Start rehearsal")}
        </button>
      </div>
    </li>
  );
}
