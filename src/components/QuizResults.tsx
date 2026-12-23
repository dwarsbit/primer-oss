import { useEffect, useState } from "react";
import { LoaderCircle } from "lucide-react";
import {
  PRIMER_QUIZ_TOTALS_FROM,
  type QuizShare,
  type QuizTotalsResponse,
} from "@scholarkit/contracts";
import { messageOf, PRIMARY_BUTTON } from "@scholarkit/editor/components/Dialog";
import { Select } from "@scholarkit/editor/components/Select";
import { ServerError } from "@scholarkit/editor/lib/account";
import { cn } from "@scholarkit/editor/lib/cn";
import { formatNumber, t, tn } from "@scholarkit/i18n";
import { Illustration } from "@scholarkit/illustrations";
import { ASKED_KINDS, TextWithMath } from "@scholarkit/quiz";
import { resultRows, toGoOver, type ResultRow } from "@/lib/results";
import { server } from "@/lib/server";
import { shareName } from "@/lib/sharing";
import type { View } from "@/lib/views";
import { FIELD } from "./CardDialog";
import { StudentAnswers, StudentResults } from "./StudentResults";

const EVERYONE = "everyone";

type Shown = Pick<
  Extract<View, { kind: "quiz"; page: "results" }>,
  "share" | "by" | "student"
>;

/**
 * How students did on a quiz: totals for each question, the hardest first, or each student where
 * they answered with a student account.
 */
export function QuizResults({
  quiz,
  title,
  shown: { share, by, student },
  onShare,
  onShow,
}: {
  quiz: string;
  title: string;
  shown: Shown;
  /** Opens the Share dialog, for a quiz nobody has yet. */
  onShare: () => void;
  onShow: (shown: Shown) => void;
}) {
  const [shares, setShares] = useState<QuizShare[] | null>(null);
  const [totals, setTotals] = useState<{
    of: string | null;
    found: QuizTotalsResponse | null;
  } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    Promise.all([
      server.quizShares(quiz),
      server.quizTotals(quiz, share).catch((error: unknown) => {
        // Nothing is published yet, so nobody answered.
        if (error instanceof ServerError && error.code === "not_published") return null;
        throw error;
      }),
    ]).then(
      ([foundShares, found]) => {
        if (!live) return;
        setShares(foundShares);
        setTotals({ of: share, found });
      },
      (error: unknown) => live && setProblem(messageOf(error)),
    );
    return () => {
      live = false;
    };
  }, [quiz, share]);

  if (problem || !shares || !totals || totals.of !== share)
    return (
      <div className="grid h-40 place-items-center px-6 text-[13px] text-muted-foreground">
        {problem ?? (
          <LoaderCircle className="size-5 animate-spin" aria-label={t("Loading")} />
        )}
      </div>
    );
  const { found } = totals;
  if (!found || !shares.length)
    return (
      <Empty
        title={t("Share the quiz to see how students do")}
        text={t(
          "You see totals for each question: how many had it right on the first try, and what went wrong most.",
        )}
        action={
          <button type="button" className={PRIMARY_BUTTON} onClick={onShare}>
            {t("Share…")}
          </button>
        }
      />
    );

  /** The shares this can be about: by student, only those with student accounts. */
  const named = shares.filter((one) => one.who === "students");
  const canNamed = share ? named.some((one) => one.id === share) : named.length > 0;
  const students = by === "student" && canNamed;
  if (students && share && student)
    return (
      <StudentAnswers
        key={`${share} ${student}`}
        share={share}
        student={student}
        onBack={() => onShow({ share, by })}
      />
    );
  const choices = students ? named : shares;
  const filter = choices.length > 1 && (
    <div className="w-60">
      <Select
        className={FIELD}
        aria-label={t("Whose answers")}
        value={share ?? EVERYONE}
        options={[
          { value: EVERYONE, label: t("Everyone") },
          ...choices.map((one) => ({
            value: one.id,
            label: shareName(one),
            note: formatNumber(one.answered),
          })),
        ]}
        onChange={(value) => onShow({ share: value === EVERYONE ? null : value, by })}
      />
    </div>
  );
  const views: Array<[string, Shown]> = [
    [t("Totals"), { share }],
    [t("Students"), { share, by: "student" }],
  ];
  const controls = (
    <div className="flex flex-wrap items-center gap-2">
      {filter}
      {canNamed && (
        <div className="view-switch" role="group" aria-label={t("Totals or students")}>
          {views.map(([label, next]) => (
            <button
              key={label}
              type="button"
              aria-pressed={students === (next.by === "student")}
              onClick={() => onShow(next)}
            >
              {label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
  const rows = resultRows(found);
  if (students)
    return (
      <StudentResults
        quiz={quiz}
        title={title}
        share={share}
        shares={shares}
        numbers={new Map(rows.map((row) => [row.id, row.number]))}
        controls={controls}
        onOpen={(at, one) => onShow({ share: at, student: one, by })}
      />
    );
  const hardest = toGoOver(rows);
  /** Whether everyone in these totals answered with a student account. */
  const allNamed = shares.every(
    (one) => (share !== null && one.id !== share) || one.who === "students",
  );
  const enough = rows.some((row) => row.right !== null);
  return (
    <div className="results">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 basis-80">
          <h2 className="text-[15px] font-semibold">
            {found.started === 0
              ? t("Nobody answered yet.")
              : tn(
                  found.started,
                  "One student answered.",
                  "{count} students answered.",
                )}
            {hardest && (
              <>
                {" "}
                <TextWithMath
                  text={t("“{question}” is the one to go over again.", {
                    question: hardest.title,
                  })}
                />
              </>
            )}
          </h2>
          <p className="mt-0.5 text-[13px] text-muted-foreground">
            {enough
              ? allNamed
                ? t("First tries only.")
                : t("First tries only. You see totals, never who answered.")
              : allNamed
                ? t("Totals show once a student answered a question.")
                : t("Totals show once {count} students answered a question.", {
                    count: PRIMER_QUIZ_TOTALS_FROM,
                  })}
          </p>
        </div>
        {controls}
      </div>
      <table className="results-table">
        <thead>
          <tr>
            <th>{enough ? t("Question, hardest first") : t("Question")}</th>
            <th>{t("Right on the first try")}</th>
            <th>{t("What went wrong most")}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <Row key={row.id} row={row} marked={row.id === hardest?.id} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Row({ row, marked }: { row: ResultRow; marked: boolean }) {
  const { label, icon: Icon } = ASKED_KINDS[row.kind];
  return (
    <tr>
      <td>
        <div className="flex min-w-0 items-center gap-2">
          <Icon
            className="size-3.5 flex-none text-muted-foreground"
            aria-label={t(label)}
          />
          <span className="flex-none text-muted-foreground tabular-nums">
            {row.number}
          </span>
          <span className={cn("min-w-0 truncate", marked && "font-semibold")}>
            <TextWithMath text={row.title} />
          </span>
        </div>
      </td>
      <td>
        {row.right === null ? (
          <span className="text-muted-foreground">
            {tn(row.answered, "One answer", "{count} answers")}
          </span>
        ) : (
          <div className="flex items-center gap-2.5">
            <div className="meter results-meter" aria-hidden>
              <div
                style={{
                  width: `${row.right}%`,
                  background: row.right < 50 ? "var(--warning)" : "var(--primary-fill)",
                }}
              />
            </div>
            <span className="tabular-nums">
              {formatNumber(row.right / 100, { style: "percent" })}
            </span>
            {row.kind === "short" && (
              <span className="text-xs whitespace-nowrap text-muted-foreground max-xl:hidden">
                {t("marked by students")}
              </span>
            )}
          </div>
        )}
      </td>
      <td className="text-muted-foreground">
        <TextWithMath text={row.wrong} />
      </td>
    </tr>
  );
}

function Empty({
  title,
  text,
  action,
}: {
  title: string;
  text: string;
  action: React.ReactNode;
}) {
  return (
    <div className="is-empty px-5">
      <div className="page-empty">
        <Illustration name="easel" width={160} className="mb-3" />
        <h2 className="text-[15px] font-semibold">{title}</h2>
        <p className="mt-1 mb-4 text-[13px] text-muted-foreground">{text}</p>
        {action}
      </div>
    </div>
  );
}
