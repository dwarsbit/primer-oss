import "@scholarkit/chart-editor/chart.css";
import { useState, type ReactNode } from "react";
import { Table2 } from "lucide-react";
import { chartOfSmall, type Chart, type SmallLook } from "@scholarkit/chart";
import { ChartDialog, newChart } from "@scholarkit/chart-editor";
import {
  chartLook,
  testLook,
  type TeacherQuestion,
  type TestLook,
} from "@scholarkit/contracts";
import { BUTTON } from "@scholarkit/editor/components/Dialog";
import { cn } from "@scholarkit/editor/lib/cn";
import { t } from "@scholarkit/i18n";
import { WorkedInput } from "@scholarkit/quiz";
import { tableOf } from "@/lib/question-table";

type Testing = Extract<TeacherQuestion, { kind: "test" }>;

/** What a chart asks of its table, to start from. */
function lookFrom({ kind, x, y, color }: SmallLook): TestLook {
  const own = (look: Partial<TestLook>) => testLook.parse(look);
  if (kind === "scatter") return own({ sort: "numbers", first: x, second: y });
  if (kind === "bars" && y === null)
    return own({ sort: "categories", first: x, second: color });
  return own({ first: y, second: x });
}

/** What a teacher makes for a question about a test: a table, and the test that answers it. */
export default function TestFields({
  question,
  onChange,
  children,
}: {
  question: Testing;
  onChange: (question: TeacherQuestion) => void;
  /** What the engine says of it. */
  children: ReactNode;
}) {
  const { columns, look } = question;
  const [open, setOpen] = useState<Chart | null>(null);
  return (
    <>
      <div>
        <span className="quiz-label">
          {t(
            "The table students get. You make it with a chart, and we start with the test that fits the chart.",
          )}
        </span>
        <button
          type="button"
          className={cn(BUTTON, "flex items-center gap-1.5")}
          onClick={() =>
            setOpen(newChart("", chartOfSmall(columns, chartLook.parse({})).columns))
          }
        >
          <Table2 className="size-3.5" aria-hidden />
          {columns.length ? t("Edit the table") : t("Make the table")}
        </button>
      </div>
      {columns.length > 0 && (
        <div>
          <span className="quiz-label">{t("The right test")}</span>
          <WorkedInput
            question={{ kind: "test", columns, task: null }}
            draft={{ kind: "test", look }}
            bare
            onChange={(next) => {
              if (next.kind !== "test") return;
              const sort = next.look.sort ?? look.sort;
              // Two moments are most often of the same ones, and two groups aren't.
              const same =
                sort === look.sort ? next.look.same === true : sort === "moments";
              onChange({ ...question, look: { ...next.look, sort, same } });
            }}
          />
        </div>
      )}
      {columns.length > 0 && look.first !== null && look.second !== null && children}
      {columns.length > 0 && (
        <p className="text-xs text-muted-foreground">
          {t(
            "Students choose what the test finds out, the columns, and whether the same ones were measured each time. A test that uses the order of the values counts too. Choose it here to make it the only one that does.",
          )}
        </p>
      )}
      {open && (
        <ChartDialog
          chart={open}
          existing={columns.length > 0}
          onSave={async (chart) => {
            const next = tableOf(chart);
            const kept = [look.first, look.second].every(
              (at) => at !== null && next.columns[at]?.name === columns[at]?.name,
            );
            onChange({
              ...question,
              columns: next.columns,
              look: kept ? look : lookFrom(next.look),
            });
          }}
          onClose={() => setOpen(null)}
        />
      )}
    </>
  );
}
