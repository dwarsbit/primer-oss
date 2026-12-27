import "@scholarkit/chart-editor/chart.css";
import { useMemo, useState, type ReactNode } from "react";
import { ChartColumn } from "lucide-react";
import {
  chartOfSmall,
  NO_STYLE,
  partName,
  partsIn,
  planOf,
  rowCount,
  smallOf,
  type Chart,
} from "@scholarkit/chart";
import { ChartDialog, chartWords, newChart, Picture } from "@scholarkit/chart-editor";
import { WORKED_MOST, type TeacherQuestion } from "@scholarkit/contracts";
import { BUTTON } from "@scholarkit/editor/components/Dialog";
import { cn } from "@scholarkit/editor/lib/cn";
import { t } from "@scholarkit/i18n";
import { Pick } from "./WorkedPick";

type Charted = Extract<TeacherQuestion, { kind: "reading" | "chart" }>;

/** The kinds a value can be read from. */
const READ = new Set(["bars", "box", "line"]);

/**
 * The table and the chart of a question, or an error that says what doesn't fit. Reading needs
 * only the columns that are in the chart.
 */
function questionOf(chart: Chart, kind: Charted["kind"]) {
  const { design } = chart;
  if (kind === "reading" && !READ.has(design.kind))
    throw new Error(
      t("Choose bars, a box plot or a line. Students read one group from those."),
    );
  const used = [design.x, design.y, design.color];
  const { columns, look } = smallOf(
    kind === "reading"
      ? { ...chart, columns: chart.columns.filter(({ id }) => used.includes(id)) }
      : chart,
  );
  if (columns.length > WORKED_MOST.tableColumns)
    throw new Error(
      t("A question holds {count} columns. Remove some of the table.", {
        count: WORKED_MOST.tableColumns,
      }),
    );
  if (rowCount(chart) > WORKED_MOST.tableRows)
    throw new Error(
      t("A question holds {count} rows. Remove some of the table.", {
        count: WORKED_MOST.tableRows,
      }),
    );
  const most = WORKED_MOST.cell;
  if (
    columns.some(({ name, cells }) => [name, ...cells].some((one) => one.length > most))
  )
    throw new Error(
      t("A cell in a question holds {count} characters. Shorten the longest ones.", {
        count: most,
      }),
    );
  const names = chartWords();
  return {
    columns: columns.map((column, at) => ({
      ...column,
      name: column.name || names.column(at + 1),
    })),
    look,
  };
}

/** What a teacher makes for a question about a chart: the chart itself, and what to read of it. */
export default function ChartFields({
  question,
  onChange,
  children,
}: {
  question: Charted;
  onChange: (question: TeacherQuestion) => void;
  /** What the engine says of it. */
  children: ReactNode;
}) {
  const { columns, look } = question;
  const [open, setOpen] = useState<Chart | null>(null);
  const plan = useMemo(
    () => (columns.length ? planOf(chartOfSmall(columns, look), chartWords()) : null),
    [columns, look],
  );
  const names = useMemo(() => (plan ? partsIn(plan).map(partName) : []), [plan]);
  return (
    <>
      <div>
        <span className="quiz-label">
          {question.kind === "reading"
            ? t("The chart students read")
            : t(
                "The right chart. Students get its table, and make the chart themselves.",
              )}
        </span>
        {plan && (
          <div className="mb-2 max-w-xl rounded-lg border bg-card p-3">
            <Picture plan={plan} style={NO_STYLE} words={chartWords()} height={260} />
          </div>
        )}
        <button
          type="button"
          className={cn(BUTTON, "flex items-center gap-1.5")}
          onClick={() =>
            setOpen(
              columns.length
                ? { ...newChart("", []), ...own(question) }
                : newChart("", []),
            )
          }
        >
          <ChartColumn className="size-3.5" aria-hidden />
          {plan ? t("Edit the chart") : t("Make the chart")}
        </button>
      </div>
      {question.kind === "reading" && plan && READ.has(look.kind) && (
        <>
          <Pick
            label={t("What students read")}
            value={question.ask}
            options={[
              ["value", t("A number")],
              ["most", t("The group with the most")],
              ["least", t("The group with the least")],
            ]}
            onChange={(ask) => onChange({ ...question, ask })}
          />
          {look.kind === "box" && (
            <Pick
              label={t("Which part of the box")}
              value={question.what === "value" ? "median" : question.what}
              options={[
                ["median", t("Median")],
                ["q1", t("Lower quartile")],
                ["q3", t("Upper quartile")],
                ["spread", t("Between the quartiles")],
              ]}
              onChange={(what) => onChange({ ...question, what })}
            />
          )}
          {question.ask === "value" && (
            <Pick
              label={t("Of which group")}
              value={question.of}
              options={names.map((name) => [name, name] as const)}
              onChange={(of) => onChange({ ...question, of })}
            />
          )}
        </>
      )}
      {plan && children}
      {question.kind === "chart" && plan && (
        <p className="text-xs text-muted-foreground">
          {t(
            "We check the kind of chart and its columns, and what the bars, error bars or trend show when your chart has them. Say in the question what the chart has to show.",
          )}
        </p>
      )}
      {open && (
        <ChartDialog
          chart={open}
          existing={plan !== null}
          onSave={async (chart) => {
            const next = questionOf(chart, question.kind);
            onChange({ ...question, ...next } as TeacherQuestion);
          }}
          onClose={() => setOpen(null)}
        />
      )}
    </>
  );
}

const own = ({ columns, look }: Charted) => {
  const { columns: own, design } = chartOfSmall(columns, look);
  return { columns: own, design };
};
