import { formatNumber, t } from "@scholarkit/i18n";
import { useId } from "react";
import { asThousands, parseNumber } from "../numbers";

/** Number: typed with a comma or a point, in the unit the question asks for. */
export function NumberAnswer({
  text,
  unit,
  onChange,
  onEnter,
  disabled,
}: {
  text: string;
  unit: string;
  onChange: (text: string) => void;
  /** Enter in the field: checks the answer, where it is checked on its own. */
  onEnter?: () => void;
  disabled?: boolean;
}) {
  const hint = useId();
  const value = parseNumber(text);
  const unreadable = text.trim() !== "" && value === null;
  const thousands = asThousands(text);
  return (
    <div className="sk-quiz-number">
      <div className="sk-quiz-number-row">
        <input
          className="sk-quiz-input"
          inputMode="decimal"
          autoComplete="off"
          spellCheck={false}
          aria-label={unit ? t("Your answer, in {unit}", { unit }) : t("Your answer")}
          aria-invalid={unreadable || undefined}
          aria-describedby={hint}
          value={text}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.nativeEvent.isComposing) onEnter?.();
          }}
        />
        {unit && <span className="sk-quiz-unit">{unit}</span>}
      </div>
      <p
        id={hint}
        className="sk-quiz-muted sk-quiz-small"
        data-problem={unreadable || undefined}
      >
        {unreadable
          ? t("That isn't a number we can read. Write it like 9.81, 9,81 or 1.5e6.")
          : thousands && value !== null
            ? t("We read {number}. For thousands, type {thousands}.", {
                number: formatNumber(value, { minimumFractionDigits: 3 }),
                thousands,
              })
            : t("A comma or a point for decimals; 1.5e6 for big numbers.")}
      </p>
    </div>
  );
}
