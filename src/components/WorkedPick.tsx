import type { ReactNode } from "react";
import { LoaderCircle } from "lucide-react";
import type { AskedKey, QuestionCheckResponse } from "@scholarkit/contracts";
import { t } from "@scholarkit/i18n";
import { Switch } from "@scholarkit/settings";
import { problemText } from "@/lib/quiz-edit";

/** One of a few, side by side. */
export function Pick<Value extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: Value;
  options: ReadonlyArray<readonly [Value, string]>;
  onChange: (value: Value) => void;
}) {
  return (
    <div>
      <span className="quiz-label">{label}</span>
      <div className="found-count worked-pick" role="group" aria-label={label}>
        {options.map(([own, name]) => (
          <button
            key={own}
            type="button"
            aria-pressed={own === value}
            onClick={() => onChange(own)}
          >
            {name}
          </button>
        ))}
      </div>
    </div>
  );
}

export function Toggle({
  on,
  label,
  detail,
  onChange,
}: {
  on: boolean;
  label: string;
  detail?: ReactNode;
  onChange: (on: boolean) => void;
}) {
  return (
    <div className="flex items-center gap-2.5">
      <Switch checked={on} onChange={onChange} label={label} />
      <span aria-hidden>{label}</span>
      {detail && <span className="text-muted-foreground">{detail}</span>}
    </div>
  );
}

/** Whether it works, as the engines see it, or what a right answer is. */
export function Checked({
  question,
  check,
  children,
}: {
  question: { kind: Parameters<typeof problemText>[1] };
  check: QuestionCheckResponse | undefined;
  /** What to show once it works. */
  children?: (key: AskedKey) => ReactNode;
}) {
  if (!check)
    return (
      <p
        className="flex items-center gap-1.5 text-xs text-muted-foreground"
        role="status"
      >
        <LoaderCircle className="size-3.5 animate-spin" aria-hidden />
        {t("Working out the answer…")}
      </p>
    );
  if (check.problem)
    return (
      <p className="text-xs text-warning" role="status">
        {problemText(check.problem, question.kind)}
      </p>
    );
  return check.key && children ? <>{children(check.key)}</> : null;
}
