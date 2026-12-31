import { useEffect, type ReactNode } from "react";
import { LoaderCircle } from "lucide-react";
import type { ToGradeResponse } from "@scholarkit/contracts";
import { dayOf } from "@scholarkit/degree/year";
import { formatNumber, t } from "@scholarkit/i18n";
import { Illustration } from "@scholarkit/illustrations";
import { pointsText } from "@scholarkit/quiz";
import { ago } from "@/lib/labels";
import { shortDay } from "@/lib/sharing";
import { go } from "@/lib/views";

type Given = ToGradeResponse["work"][number];

/** What waits the longest first, then what is graded. */
const inOrder = (a: Given, b: Given) =>
  (a.oldest ?? "~").localeCompare(b.oldest ?? "~") ||
  b.share.sharedAt.localeCompare(a.share.sharedAt);

/** Every assignment a class has, with how much waits for a grade. */
export function ToGrade({
  header,
  found,
  problem,
  onRefresh,
}: {
  header: (title: ReactNode, detail?: ReactNode, children?: ReactNode) => ReactNode;
  /** Null while it loads. */
  found: ToGradeResponse | null;
  problem: string | null;
  onRefresh: () => void;
}) {
  useEffect(() => onRefresh(), [onRefresh]);
  const work = [...(found?.work ?? [])].sort(inOrder);
  return (
    <>
      {header(
        t("To grade"),
        found && work.length
          ? found.total
            ? t("{count} to grade", { count: formatNumber(found.total) })
            : t("Everything is graded")
          : undefined,
      )}
      <div className="page-body">
        {!found ? (
          <div className="grid h-40 place-items-center text-[13px] text-muted-foreground">
            {problem ?? (
              <LoaderCircle className="size-5 animate-spin" aria-label={t("Loading")} />
            )}
          </div>
        ) : work.length === 0 ? (
          <div className="is-empty px-5">
            <div className="page-empty">
              <Illustration name="easel" width={160} className="mb-3" />
              <h2 className="text-[15px] font-semibold">{t("Nothing to grade yet")}</h2>
              <p className="mt-1 text-[13px] text-muted-foreground">
                {t("Give a course an assignment. What students hand in shows up here.")}
              </p>
            </div>
          </div>
        ) : (
          <div className="px-5 pt-3 pb-10">
            <table className="cards-table class-table w-full text-[13px]">
              <thead>
                <tr>
                  <th>{t("Assignment")}</th>
                  <th className="w-28 max-sm:hidden">{t("Due")}</th>
                  <th className="w-28 max-md:hidden">{t("Handed in")}</th>
                  <th className="w-32 max-md:hidden">{t("Waiting since")}</th>
                  <th className="w-28">{t("To grade")}</th>
                </tr>
              </thead>
              <tbody>
                {work.map(({ share, title, points, toGrade, oldest }) => {
                  const open = () =>
                    go({ kind: "grading", share: share.id, student: null });
                  return (
                    <tr
                      key={share.id}
                      tabIndex={0}
                      onClick={open}
                      onKeyDown={(event) => event.key === "Enter" && open()}
                    >
                      <td className="max-w-0">
                        <div className="truncate font-medium">{title}</div>
                        <div className="truncate text-xs text-muted-foreground">
                          {[share.class?.name, pointsText(points)]
                            .filter(Boolean)
                            .join(" · ")}
                        </div>
                      </td>
                      <td className="text-muted-foreground max-sm:hidden">
                        {share.due ? shortDay(share.due) : "–"}
                      </td>
                      <td className="text-muted-foreground tabular-nums max-md:hidden">
                        {formatNumber(share.answered)}
                      </td>
                      <td className="text-muted-foreground max-md:hidden">
                        {oldest ? ago(dayOf(new Date(oldest)), dayOf(new Date())) : "–"}
                      </td>
                      <td
                        className={
                          toGrade
                            ? "font-semibold tabular-nums"
                            : "text-muted-foreground"
                        }
                      >
                        {toGrade
                          ? formatNumber(toGrade)
                          : share.answered
                            ? t("Graded")
                            : "–"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
