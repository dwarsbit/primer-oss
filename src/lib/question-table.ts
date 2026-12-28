import { rowCount, smallOf, type Chart } from "@scholarkit/chart";
import { chartWords } from "@scholarkit/chart-editor";
import { WORKED_MOST } from "@scholarkit/contracts";
import { t } from "@scholarkit/i18n";

/** A chart as a question holds it, or an error that says what doesn't fit. */
export function tableOf(chart: Chart) {
  const { columns, look } = smallOf(chart);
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
