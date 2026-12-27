// Making a chart, with Chart's screens. This file loads when a question needs it.

import "@scholarkit/chart-editor/chart.css";
import {
  chartOfSmall,
  KINDS,
  NO_STYLE,
  planOf,
  type SmallLook,
} from "@scholarkit/chart";
import {
  chartWords,
  KindIcon,
  kindName,
  Pick,
  Picture,
  TypeIcon,
} from "@scholarkit/chart-editor";
import type { ChartLook, ChartTable } from "@scholarkit/contracts";
import { t, tn } from "@scholarkit/i18n";
import { ChevronRight, Table2 } from "lucide-react";
import { useMemo } from "react";
import type { ChartDraft } from "./answers";
import type { WorkProps } from "./Worked";

type Field = "x" | "y" | "color";

/** Which columns a kind has a place for, and which of them fit there. */
function placesOf(kind: ChartDraft["kind"], columns: ChartTable) {
  const all = columns.map((_, at) => at);
  const numbers = all.filter((at) => columns[at]!.type === "number");
  const place = (field: Field, label: string, fit: number[], none: string | null) => ({
    field,
    label,
    fit,
    none,
  });
  if (kind === "histogram")
    return [
      place("x", t("Values"), numbers, null),
      place("color", t("Color"), all, t("One color")),
    ];
  return [
    place("y", t("Up"), numbers, kind === "bars" ? t("Number of rows") : null),
    place(
      "x",
      t("Across"),
      kind === "scatter" ? all.filter((at) => columns[at]!.type !== "text") : all,
      kind === "bars" || kind === "box" ? t("All rows together") : null,
    ),
    place("color", t("Color"), all, t("One color")),
  ];
}

/** Another kind keeps the columns that still fit. */
function withKind(look: ChartDraft, kind: ChartLook["kind"], columns: ChartTable) {
  const next = { ...look, kind };
  for (const { field, fit } of placesOf(kind, columns))
    if (next[field] !== null && !fit.includes(next[field])) next[field] = null;
  return next;
}

/** A chart of the question's table, with its numbers where someone points. */
export function ChartShown({
  columns,
  look,
}: {
  columns: ChartTable;
  look: ChartLook;
}) {
  const words = chartWords();
  const plan = useMemo(
    () => planOf(chartOfSmall(columns, look satisfies SmallLook), chartWords()),
    [columns, look],
  );
  return plan ? (
    <div className="sk-quiz-chart">
      <Picture plan={plan} style={NO_STYLE} words={words} />
    </div>
  ) : null;
}

/** The kind and the columns of a chart, chosen by the student: nothing is suggested. */
export function ChartWork({
  question,
  draft,
  onChange,
  disabled = false,
  found,
}: WorkProps<"chart">) {
  const { columns } = question;
  const { look } = draft;
  const { kind } = look;
  const change = (own: Partial<ChartDraft>) =>
    onChange({ kind: "chart", look: { ...look, ...own } });
  const points = found?.evidence?.is === "chart" ? found.evidence.points : [];
  const wrong = new Set(points.flatMap((one) => (one.right ? [] : [one.what])));

  const choice = <V extends string>(
    label: string,
    value: V,
    names: Record<V, string>,
    pick: (value: V) => void,
  ) => (
    <Pick
      label={label}
      entries={(Object.keys(names) as V[]).map((one) => ({
        label: names[one],
        checked: one === value,
        onSelect: () => pick(one),
      }))}
    >
      {names[value]}
    </Pick>
  );

  const middle = (kind === "bars" || kind === "line") && look.y !== null;
  const rows = columns[0]?.cells.length ?? 0;
  const drawable = kind !== null && (look.x !== null || look.y !== null);
  return (
    <div className="sk-quiz-work sk-quiz-charting">
      <fieldset disabled={disabled}>
        <div
          className="cht-kinds"
          role="group"
          aria-label={t("Kind of chart")}
          data-wrong={wrong.has("kind") || undefined}
        >
          {KINDS.map((one) => (
            <button
              key={one}
              type="button"
              aria-pressed={one === kind}
              onClick={() =>
                onChange({ kind: "chart", look: withKind(look, one, columns) })
              }
            >
              <KindIcon kind={one} />
              <span>{kindName(one)}</span>
            </button>
          ))}
        </div>
        {kind && (
          <div className="cht-picks">
            <span className="cht-picks" data-wrong={wrong.has("columns") || undefined}>
              {placesOf(kind, columns).map(({ field, label, fit, none }) => {
                const at = look[field];
                const now = at === null ? undefined : columns[at];
                return (
                  <Pick
                    key={field}
                    label={label}
                    entries={[
                      ...(none
                        ? [
                            {
                              label: none,
                              checked: !now,
                              onSelect: () => change({ [field]: null }),
                            },
                            "separator" as const,
                          ]
                        : []),
                      ...fit.map((one) => ({
                        label: columns[one]!.name,
                        icon: <TypeIcon type={columns[one]!.type} />,
                        checked: one === at,
                        onSelect: () => change({ [field]: one }),
                      })),
                    ]}
                  >
                    {now ? (
                      <>
                        <TypeIcon type={now.type} />
                        {now.name}
                      </>
                    ) : (
                      (none ?? t("Choose a column"))
                    )}
                  </Pick>
                );
              })}
            </span>
            {middle && (
              <span data-wrong={wrong.has("middle") || undefined}>
                {choice(
                  t("Shows"),
                  look.middle,
                  { mean: t("Mean"), median: t("Median"), total: t("Total") },
                  (value) => change({ middle: value }),
                )}
              </span>
            )}
            {middle && look.middle === "mean" && (
              <span data-wrong={wrong.has("error") || undefined}>
                {choice(
                  kind === "bars" ? t("Error bars") : t("Band"),
                  look.error,
                  {
                    none: t("None"),
                    ci: t("95% confidence"),
                    se: t("Standard error"),
                    sd: t("Standard deviation"),
                  },
                  (value) => change({ error: value }),
                )}
              </span>
            )}
            {kind === "scatter" && (
              <span data-wrong={wrong.has("trend") || undefined}>
                {choice(
                  t("Trend"),
                  look.trend,
                  {
                    none: t("None"),
                    one: t("One line"),
                    ...(look.color === null ? {} : { each: t("One for each color") }),
                  } as Record<ChartLook["trend"], string>,
                  (value) => change({ trend: value }),
                )}
              </span>
            )}
          </div>
        )}
      </fieldset>
      {drawable ? (
        <ChartShown columns={columns} look={{ ...look, kind }} />
      ) : (
        <p className="sk-quiz-chart" data-empty>
          {kind
            ? t("Choose the columns, and the chart shows here.")
            : t("Choose a kind of chart to start.")}
        </p>
      )}
      <details className="sk-quiz-data" open={!drawable || undefined}>
        <summary>
          <ChevronRight aria-hidden />
          <Table2 aria-hidden />
          {tn(rows, "Data: {count} row", "Data: {count} rows")}
        </summary>
        <div>
          <table>
            <thead>
              <tr>
                {columns.map(({ name }, at) => (
                  <th key={at} scope="col">
                    {name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: rows }, (_, row) => (
                <tr key={row}>
                  {columns.map(({ cells, type }, at) => (
                    <td key={at} data-type={type}>
                      {cells[row]}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
