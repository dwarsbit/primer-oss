import { t } from "@scholarkit/i18n";
import { useRef } from "react";
import { MathField, MathKeys, type Field, type Key } from "./MathField";

/** The keys under the field: what is hard to type. */
const keys = (): Key[] => [
  { insert: "\\frac{#@}{#?}", show: "\\frac{a}{b}", name: t("Fraction") },
  { insert: "#@^{#?}", show: "x^n", name: t("Power") },
  { insert: "#@_{#?}", show: "x_n", name: t("Subscript") },
  { insert: "\\sqrt{#0}", show: "\\sqrt{x}", name: t("Square root") },
  { insert: "\\cdot", show: "\\cdot", name: t("Times") },
  { insert: "\\pm", show: "\\pm", name: t("Plus or minus") },
  { insert: "\\pi", show: "\\pi", name: t("Pi") },
  { insert: "\\theta", show: "\\theta", name: t("Theta") },
  { insert: "\\alpha", show: "\\alpha", name: t("Alpha") },
  { insert: "\\Delta", show: "\\Delta", name: t("Delta") },
  { insert: "\\sigma", show: "\\sigma", name: t("Sigma") },
  { insert: "\\mu", show: "\\mu", name: t("Mu") },
];

/** Equation: typed in a math field, with keys for fractions, roots and Greek letters. */
export function Equation({
  latex,
  onChange,
  disabled = false,
}: {
  latex: string;
  onChange: (latex: string) => void;
  disabled?: boolean;
}) {
  const field = useRef<Field | null>(null);
  return (
    <div className="sk-quiz-equation">
      <MathField
        value={latex}
        onChange={onChange}
        label={t("Your equation")}
        disabled={disabled}
        onReady={(own) => {
          field.current = own;
        }}
      />
      {!disabled && <MathKeys keys={keys()} field={() => field.current} />}
    </div>
  );
}
