import type { ChartTable } from "@scholarkit/contracts";

/** The table of a question, with the columns that are in use marked. */
export function DataTable({
  columns,
  used = [],
}: {
  columns: ChartTable;
  used?: ReadonlyArray<number | null>;
}) {
  const rows = columns[0]?.cells.length ?? 0;
  return (
    <table>
      <thead>
        <tr>
          {columns.map(({ name, type }, at) => (
            <th
              key={at}
              scope="col"
              data-type={type}
              data-used={used.includes(at) || undefined}
            >
              {name}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {Array.from({ length: rows }, (_, row) => (
          <tr key={row}>
            {columns.map(({ cells, type }, at) => (
              <td key={at} data-type={type} data-used={used.includes(at) || undefined}>
                {cells[row]}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
