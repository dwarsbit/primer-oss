import { t } from "@scholarkit/i18n";
import { useId } from "react";
import { parseNumber } from "../numbers";
import type { WorkProps } from "./Worked";

type Picture = WorkProps<"reading">["question"]["drawn"];

/** What a chart is, for people who can't see it. Its numbers are what the question is about. */
function altOf({ shows, what, by }: Picture): string {
  const kind = {
    bars: t("Bar chart"),
    box: t("Box plot"),
    histogram: t("Histogram"),
    scatter: t("Scatter plot"),
    line: t("Line chart"),
  }[shows];
  const about = what || t("Count");
  return by.length
    ? t("{kind} of {what} by {by}.", { kind, what: about, by: by.join(", ") })
    : t("{kind} of {what}.", { kind, what: about });
}

/** What the picture itself doesn't say: what stands in it for many rows. */
function noteOf({ middle, error }: Picture): string {
  const bars = {
    none: "",
    sd: t("The thin lines show the standard deviation."),
    se: t("The thin lines show the standard error."),
    ci: t("The thin lines show a 95% confidence interval."),
  }[error];
  const shows = middle
    ? {
        mean: t("The chart shows the mean of each group."),
        median: t("The chart shows the median of each group."),
        total: t("The chart shows the total of each group."),
        count: t("The chart shows the number of rows in each group."),
      }[middle]
    : "";
  return [shows, bars].filter(Boolean).join(" ");
}

/** A chart to read, as our server drew it, with the answer under it. */
export function ReadingWork({
  question,
  draft,
  onChange,
  onEnter,
  disabled = false,
}: WorkProps<"reading">) {
  const { drawn, ask, names } = question;
  const hint = useId();
  const unreadable = draft.text.trim() !== "" && parseNumber(draft.text) === null;
  const note = noteOf(drawn);
  return (
    <div className="sk-quiz-reading">
      <figure className="sk-quiz-chart">
        <div role="img" aria-label={altOf(drawn)}>
          <div data-wide dangerouslySetInnerHTML={{ __html: drawn.wide }} />
          <div data-narrow dangerouslySetInnerHTML={{ __html: drawn.narrow }} />
        </div>
        {note && <figcaption>{note}</figcaption>}
      </figure>
      {ask === "value" ? (
        <div className="sk-quiz-number">
          <input
            className="sk-quiz-input"
            inputMode="decimal"
            autoComplete="off"
            spellCheck={false}
            placeholder={t("Your answer")}
            aria-label={t("Your answer")}
            aria-invalid={unreadable || undefined}
            aria-describedby={hint}
            value={draft.text}
            disabled={disabled}
            onChange={(event) => onChange({ ...draft, text: event.target.value })}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.nativeEvent.isComposing) onEnter?.();
            }}
          />
          <p
            id={hint}
            className="sk-quiz-muted sk-quiz-small"
            data-problem={unreadable || undefined}
          >
            {unreadable
              ? t("That isn't a number we can read. Write it like 9.81, 9,81 or 1.5e6.")
              : t("Read it as closely as the chart lets you.")}
          </p>
        </div>
      ) : (
        <div className="sk-quiz-says" role="radiogroup" aria-label={t("Your answer")}>
          {names.map((name) => (
            <button
              key={name}
              type="button"
              role="radio"
              className="sk-quiz-choice"
              aria-checked={draft.name === name}
              disabled={disabled}
              onClick={() => onChange({ ...draft, name })}
            >
              {name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
