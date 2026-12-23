import { useEffect, useState, type ReactNode } from "react";
import { Ellipsis, LoaderCircle, Plus } from "lucide-react";
import type { AssignmentSummary } from "@scholarkit/contracts";
import { ConfirmDialog } from "@scholarkit/editor/components/ConfirmDialog";
import { PRIMARY_BUTTON, messageOf } from "@scholarkit/editor/components/Dialog";
import { cn } from "@scholarkit/editor/lib/cn";
import { formatDate, formatNumber, t, tn } from "@scholarkit/i18n";
import { Illustration } from "@scholarkit/illustrations";
import { openContextMenu, type MenuItem } from "@scholarkit/menu";
import { pointsText } from "@scholarkit/quiz";
import { server } from "@/lib/server";
import { go } from "@/lib/views";
import { NewWorkDialog } from "./NewWorkDialog";

const openAssignment = (id: string) =>
  go({ kind: "assignment", assignment: id, page: "write" });

/** The assignments someone wrote: each opens to write on. */
export function Assignments({
  header,
  assignments,
  problem,
  onRefresh,
}: {
  header: (title: ReactNode, detail?: ReactNode, children?: ReactNode) => ReactNode;
  /** Null while they load. */
  assignments: AssignmentSummary[] | null;
  /** Why they didn't load. */
  problem: string | null;
  onRefresh: () => void;
}) {
  const [naming, setNaming] = useState(false);
  const [removing, setRemoving] = useState<AssignmentSummary | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  useEffect(() => onRefresh(), [onRefresh]);

  const add = (
    <button
      type="button"
      className={cn(PRIMARY_BUTTON, "flex items-center gap-1.5")}
      onClick={() => setNaming(true)}
    >
      <Plus className="size-3.5" aria-hidden />
      {t("New assignment")}
    </button>
  );
  const menuOf = (one: AssignmentSummary): MenuItem[] => [
    { label: t("Edit"), onSelect: () => openAssignment(one.id) },
    {
      label: t("Try it"),
      onSelect: () => go({ kind: "assignment", assignment: one.id, page: "try" }),
    },
    ...(one.handedIn > 0
      ? [{ label: t("Grade"), onSelect: () => go({ kind: "to-grade" }) }]
      : []),
    "separator",
    { label: t("Delete…"), destructive: true, onSelect: () => setRemoving(one) },
  ];

  return (
    <>
      {header(
        t("Assignments"),
        assignments?.length
          ? tn(assignments.length, "One assignment", "{count} assignments")
          : undefined,
        assignments?.length ? add : undefined,
      )}
      <div className="page-body">
        {!assignments ? (
          <div className="grid h-40 place-items-center text-[13px] text-muted-foreground">
            {problem ?? (
              <LoaderCircle className="size-5 animate-spin" aria-label={t("Loading")} />
            )}
          </div>
        ) : assignments.length === 0 ? (
          <div className="is-empty px-5">
            <div className="page-empty">
              <Illustration name="easel" width={160} className="mb-3" />
              <h2 className="text-[15px] font-semibold">
                {t("Write an assignment for your students")}
              </h2>
              <p className="mt-1 mb-4 text-[13px] text-muted-foreground">
                {t(
                  "Say what to do and what you grade on. Students hand in text or a file. You give the points and write feedback, and they see both once you give the work back.",
                )}
              </p>
              {add}
            </div>
          </div>
        ) : (
          <div className="px-5 pt-3 pb-10">
            {failed && <p className="pb-2 text-[13px] text-destructive">{failed}</p>}
            <table className="cards-table w-full text-[13px]">
              <thead>
                <tr>
                  <th>{t("Assignment")}</th>
                  <th className="w-28 max-sm:hidden">{t("Points")}</th>
                  <th className="max-lg:hidden">{t("Last changed")}</th>
                  <th className="w-28 max-md:hidden">{t("Handed in")}</th>
                  <th className="w-28">{t("Status")}</th>
                  <th className="w-12">
                    <span className="sr-only">{t("More")}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {assignments.map((one) => (
                  <tr
                    key={one.id}
                    tabIndex={0}
                    onClick={() => openAssignment(one.id)}
                    onContextMenu={(event) => openContextMenu(event, menuOf(one))}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" && event.target === event.currentTarget)
                        openAssignment(one.id);
                    }}
                  >
                    <td className="max-w-0 truncate font-medium">{one.title}</td>
                    <td className="text-muted-foreground max-sm:hidden">
                      {pointsText(one.points)}
                    </td>
                    <td className="text-muted-foreground max-lg:hidden">
                      {formatDate(new Date(one.updatedAt), {
                        day: "numeric",
                        month: "long",
                      })}
                    </td>
                    <td className="text-muted-foreground tabular-nums max-md:hidden">
                      {one.version === 0 ? "–" : formatNumber(one.handedIn)}
                    </td>
                    <td>
                      <span
                        className="state-pill"
                        data-on={one.shared || one.toGrade > 0 || undefined}
                      >
                        {one.toGrade > 0
                          ? t("{count} to grade", { count: formatNumber(one.toGrade) })
                          : one.version === 0
                            ? t("Draft")
                            : one.shared
                              ? t("Shared")
                              : t("Not shared")}
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="quiz-icon"
                        aria-label={t("More for {name}", { name: one.title })}
                        aria-haspopup="menu"
                        onClick={(event) => openContextMenu(event, menuOf(one))}
                      >
                        <Ellipsis className="size-4" aria-hidden />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {naming && (
        <NewWorkDialog
          title={t("New assignment")}
          placeholder={t("Such as Report: three study methods")}
          action={t("Make assignment")}
          onMake={async (title) =>
            openAssignment((await server.newAssignment({ title })).id)
          }
          onClose={() => setNaming(false)}
        />
      )}
      {removing && (
        <ConfirmDialog
          title={t("Delete “{name}”?", { name: removing.title })}
          body={t(
            "Its files go with it, and so does what students handed in, with your points and feedback. This can't be undone.",
          )}
          confirmLabel={t("Delete assignment")}
          onCancel={() => setRemoving(null)}
          onConfirm={() => {
            const { id } = removing;
            setRemoving(null);
            setFailed(null);
            server
              .removeAssignment(id)
              .then(onRefresh)
              .catch((error: unknown) => setFailed(messageOf(error)));
          }}
        />
      )}
    </>
  );
}
