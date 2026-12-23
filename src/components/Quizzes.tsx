import { useEffect, useState, type ReactNode } from "react";
import { Ellipsis, LoaderCircle, Plus } from "lucide-react";
import type { TeacherQuizSummary } from "@scholarkit/contracts";
import { ConfirmDialog } from "@scholarkit/editor/components/ConfirmDialog";
import { PRIMARY_BUTTON, messageOf } from "@scholarkit/editor/components/Dialog";
import { cn } from "@scholarkit/editor/lib/cn";
import { formatDate, formatNumber, t, tn } from "@scholarkit/i18n";
import { Illustration } from "@scholarkit/illustrations";
import { openContextMenu, type MenuItem } from "@scholarkit/menu";
import { server } from "@/lib/server";
import { go } from "@/lib/views";
import { NewWorkDialog } from "./NewWorkDialog";

const openQuiz = (id: string) => go({ kind: "quiz", quiz: id, page: "write" });

/** The quizzes someone wrote: each opens to write on. */
export function Quizzes({
  header,
  quizzes,
  problem,
  onRefresh,
}: {
  header: (title: ReactNode, detail?: ReactNode, children?: ReactNode) => ReactNode;
  /** Null while they load. */
  quizzes: TeacherQuizSummary[] | null;
  /** Why they didn't load. */
  problem: string | null;
  onRefresh: () => Promise<unknown>;
}) {
  const [naming, setNaming] = useState(false);
  const [removing, setRemoving] = useState<TeacherQuizSummary | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  useEffect(() => {
    void onRefresh();
  }, [onRefresh]);

  const add = (
    <button
      type="button"
      className={cn(PRIMARY_BUTTON, "flex items-center gap-1.5")}
      onClick={() => setNaming(true)}
    >
      <Plus className="size-3.5" aria-hidden />
      {t("New quiz")}
    </button>
  );
  const menuOf = (quiz: TeacherQuizSummary): MenuItem[] => [
    { label: t("Edit"), onSelect: () => openQuiz(quiz.id) },
    {
      label: t("Try it"),
      onSelect: () => go({ kind: "quiz", quiz: quiz.id, page: "try" }),
    },
    {
      label: t("Results"),
      onSelect: () => go({ kind: "quiz", quiz: quiz.id, page: "results", share: null }),
    },
    "separator",
    { label: t("Delete…"), destructive: true, onSelect: () => setRemoving(quiz) },
  ];

  return (
    <>
      {header(
        t("Quizzes"),
        quizzes?.length ? tn(quizzes.length, "One quiz", "{count} quizzes") : undefined,
        quizzes?.length ? add : undefined,
      )}
      <div className="page-body">
        {!quizzes ? (
          <div className="grid h-40 place-items-center text-[13px] text-muted-foreground">
            {problem ?? (
              <LoaderCircle className="size-5 animate-spin" aria-label={t("Loading")} />
            )}
          </div>
        ) : quizzes.length === 0 ? (
          <div className="is-empty px-5">
            <div className="page-empty">
              <Illustration name="easel" width={160} className="mb-3" />
              <h2 className="text-[15px] font-semibold">
                {t("Write a quiz for your students")}
              </h2>
              <p className="mt-1 mb-4 text-[13px] text-muted-foreground">
                {t(
                  "Ask multiple choice, short answers, blanks, numbers and equations, or write an exercise with questions about one text. Primer marks what it can, and students compare the rest with your answer.",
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
                  <th>{t("Quiz")}</th>
                  <th className="max-sm:hidden">{t("What's in it")}</th>
                  <th className="max-lg:hidden">{t("Last changed")}</th>
                  <th className="w-24 max-md:hidden">{t("Answered")}</th>
                  <th className="w-28">{t("Status")}</th>
                  <th className="w-12">
                    <span className="sr-only">{t("More")}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {quizzes.map((quiz) => (
                  <tr
                    key={quiz.id}
                    tabIndex={0}
                    onClick={() => openQuiz(quiz.id)}
                    onContextMenu={(event) => openContextMenu(event, menuOf(quiz))}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" && event.target === event.currentTarget)
                        openQuiz(quiz.id);
                    }}
                  >
                    <td className="max-w-0 truncate font-medium">{quiz.title}</td>
                    <td className="text-muted-foreground max-sm:hidden">
                      {quiz.questions === 0
                        ? t("No questions yet")
                        : tn(quiz.questions, "One question", "{count} questions")}
                    </td>
                    <td className="text-muted-foreground max-lg:hidden">
                      {formatDate(new Date(quiz.updatedAt), {
                        day: "numeric",
                        month: "long",
                      })}
                    </td>
                    <td className="text-muted-foreground tabular-nums max-md:hidden">
                      {quiz.version === 0 ? "–" : formatNumber(quiz.answered)}
                    </td>
                    <td>
                      <span className="state-pill" data-on={quiz.shared || undefined}>
                        {quiz.version === 0
                          ? t("Draft")
                          : quiz.shared
                            ? t("Shared")
                            : t("Not shared")}
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="quiz-icon"
                        aria-label={t("More for {name}", { name: quiz.title })}
                        aria-haspopup="menu"
                        onClick={(event) => {
                          openContextMenu(event, menuOf(quiz));
                        }}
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
          title={t("New quiz")}
          placeholder={t("Such as Regression assumptions")}
          action={t("Make quiz")}
          onMake={async (title) => openQuiz((await server.newQuiz({ title })).id)}
          onClose={() => setNaming(false)}
        />
      )}
      {removing && (
        <ConfirmDialog
          title={t("Delete “{name}”?", { name: removing.title })}
          body={t(
            "Its questions, pictures and students' answers go with it. This can't be undone.",
          )}
          confirmLabel={t("Delete quiz")}
          onCancel={() => setRemoving(null)}
          onConfirm={() => {
            const { id } = removing;
            setRemoving(null);
            setFailed(null);
            server
              .removeQuiz(id)
              .then(onRefresh)
              .catch((error: unknown) => setFailed(messageOf(error)));
          }}
        />
      )}
    </>
  );
}
