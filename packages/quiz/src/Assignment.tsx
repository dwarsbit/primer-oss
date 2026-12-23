import type { AssignmentCriterion } from "@scholarkit/contracts";
import { formatNumber, t, tn } from "@scholarkit/i18n";
import { File as FileIcon, X } from "lucide-react";
import type { ReactNode } from "react";
import { TextWithMath } from "./Tex";

/** "240 KB", in decimal units as the plans give them. */
export function fileSize(bytes: number): string {
  const [size, unit] =
    bytes >= 1e6 ? [1e6, "MB"] : bytes >= 1e3 ? [1e3, "KB"] : [1, "B"];
  return `${formatNumber(bytes / size, { maximumFractionDigits: bytes >= 1e6 ? 1 : 0 })} ${unit}`;
}

/** "10 points" */
export const pointsText = (points: number) =>
  tn(points, "one point", "{count} points", { count: formatNumber(points) });

/** A file by its name and size: a link to it, or with `onRemove` one that can go. */
export function FileChip({
  name,
  size,
  href,
  onRemove,
  note,
}: {
  name: string;
  size: number;
  href?: string;
  onRemove?: () => void;
  /** Instead of the size, as while it uploads. */
  note?: ReactNode;
}) {
  const inside = (
    <>
      <FileIcon size={14} aria-hidden />
      <span className="sk-quiz-file-name">{name}</span>
      <span className="sk-quiz-muted">{note ?? fileSize(size)}</span>
    </>
  );
  return (
    <span className="sk-quiz-file">
      {href ? (
        <a href={href} download={name}>
          {inside}
        </a>
      ) : (
        <span>{inside}</span>
      )}
      {onRemove && (
        <button
          type="button"
          aria-label={t("Remove {name}", { name })}
          onClick={onRemove}
        >
          <X size={14} aria-hidden />
        </button>
      )}
    </span>
  );
}

/** Text someone typed, on the lines they typed it, with its maths. */
export function TypedText({ text }: { text: string }) {
  return (
    <div className="sk-quiz-typed">
      <TextWithMath text={text} />
    </div>
  );
}

/** What an assignment asks: the text, the files with it, and what it is graded on. */
export function AssignmentTask({
  text,
  files,
  criteria,
}: {
  text: string;
  files: Array<{ id: string; name: string; size: number; url?: string }>;
  criteria: Array<Pick<AssignmentCriterion, "text" | "points">>;
}) {
  return (
    <div className="sk-quiz-task">
      <TypedText text={text} />
      {files.length > 0 && (
        <div className="sk-quiz-files">
          {files.map(({ id, name, size, url }) => (
            <FileChip key={id} name={name} size={size} href={url} />
          ))}
        </div>
      )}
      {criteria.length > 0 && (
        <CriteriaTable
          title={t("What it is graded on")}
          rows={criteria.map((one) => ({
            text: one.text,
            points: pointsText(one.points),
          }))}
          total={pointsText(criteria.reduce((sum, one) => sum + one.points, 0))}
        />
      )}
    </div>
  );
}

/** Criteria with the points of each and in all. */
export function CriteriaTable({
  title,
  rows,
  total,
}: {
  title: string;
  rows: Array<{ text: string; points: string }>;
  total: string;
}) {
  return (
    <table className="sk-quiz-criteria">
      <caption>{title}</caption>
      <tbody>
        {rows.map((row, n) => (
          <tr key={n}>
            <th scope="row">
              <TextWithMath text={row.text} />
            </th>
            <td>{row.points}</td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr>
          <th scope="row">{t("In all")}</th>
          <td>{total}</td>
        </tr>
      </tfoot>
    </table>
  );
}
