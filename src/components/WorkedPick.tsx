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
