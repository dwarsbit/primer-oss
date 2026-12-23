import { t } from "@scholarkit/i18n";

/** Short answer: a sentence or three in the student's own words. */
export function Short({
  text,
  onChange,
  disabled,
  placeholder = t("In your own words, in one to three sentences"),
  maxLength = 2000,
}: {
  text: string;
  onChange: (text: string) => void;
  disabled?: boolean;
  placeholder?: string;
  maxLength?: number;
}) {
  return (
    <textarea
      className="sk-quiz-textarea"
      rows={3}
      maxLength={maxLength}
      aria-label={t("Your answer")}
      placeholder={placeholder}
      value={text}
      disabled={disabled}
      onChange={(event) => onChange(event.target.value)}
    />
  );
}
