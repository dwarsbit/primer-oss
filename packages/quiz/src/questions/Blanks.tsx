import { t } from "@scholarkit/i18n";
import { Fragment } from "react";
import { TextWithMath } from "../Tex";

/** Fill in the blanks: a field in the text for each one. */
export function Blanks({
  parts,
  given,
  onChange,
  disabled,
  gaps,
}: {
  /** The text around the blanks: one more part than there are blanks. */
  parts: string[];
  given: string[];
  onChange: (given: string[]) => void;
  disabled?: boolean;
  /** After marking: whether each blank is right. */
  gaps?: boolean[];
}) {
  return (
    <p className="sk-quiz-blanks">
      {parts.map((part, n) => (
        <Fragment key={n}>
          <TextWithMath text={part} />
          {n < parts.length - 1 && (
            <input
              className="sk-quiz-blank"
              // Wide enough for what is typed, the same for every empty one: its width is no hint.
              style={{ width: `${Math.min(40, Math.max(9, given[n]!.length + 2))}ch` }}
              aria-label={t("Blank {number}", { number: n + 1 })}
              aria-invalid={gaps?.[n] === false || undefined}
              data-right={gaps?.[n] === undefined ? undefined : String(gaps[n])}
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              maxLength={200}
              value={given[n]}
              disabled={disabled}
              onChange={(event) =>
                onChange(given.map((one, at) => (at === n ? event.target.value : one)))
              }
            />
          )}
        </Fragment>
      ))}
    </p>
  );
}
