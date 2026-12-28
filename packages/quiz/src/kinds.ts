import type { LanguageForm, QuizKind } from "@scholarkit/contracts";
import { msg, t } from "@scholarkit/i18n";
import {
  ChartCandlestick,
  ChartColumn,
  CircleDot,
  FunctionSquare,
  GitFork,
  Hash,
  Hexagon,
  ListChecks,
  ListOrdered,
  Radical,
  ListTree,
  Network,
  PenLine,
  Regex,
  Scale,
  SearchX,
  Shuffle,
  Sigma,
  Spline,
  Table2,
  TextCursorInput,
  Workflow,
  type LucideIcon,
} from "lucide-react";

/** Each kind of question: its name (translate with `t()` where shown) and icon. */
export const KINDS: Record<QuizKind, { label: string; icon: LucideIcon }> = {
  choice: { label: msg("Multiple choice"), icon: ListChecks },
  number: { label: msg("Number"), icon: Hash },
  equation: { label: msg("Equation"), icon: Sigma },
  sketch: { label: msg("Sketch"), icon: PenLine },
  label: { label: msg("Diagram"), icon: GitFork },
  order: { label: msg("Put in order"), icon: ListOrdered },
  match: { label: msg("Match"), icon: Shuffle },
  short: { label: msg("Short answer"), icon: TextCursorInput },
  automaton: { label: msg("Automaton"), icon: Workflow },
  language: { label: msg("Expression, grammar or word"), icon: Regex },
  table: { label: msg("Truth table"), icon: Table2 },
  proof: { label: msg("Proof"), icon: ListTree },
  counterexample: { label: msg("Counterexample"), icon: SearchX },
  symbols: { label: msg("Sentence in symbols"), icon: FunctionSquare },
  reading: { label: msg("Read a chart"), icon: ChartCandlestick },
  chart: { label: msg("Make a chart"), icon: ChartColumn },
  test: { label: msg("Choose a test"), icon: Scale },
  solution: { label: msg("Worked solution"), icon: Radical },
  diagram: { label: msg("Diagram to draw"), icon: Network },
  molecule: { label: msg("Draw a molecule"), icon: Hexagon },
  stereo: { label: msg("Stereocenters"), icon: CircleDot },
  mechanism: { label: msg("Curved arrows"), icon: Spline },
};

/** The order the kinds are offered in. */
export const KIND_ORDER: QuizKind[] = [
  "choice",
  "short",
  "number",
  "equation",
  "solution",
  "sketch",
  "label",
  "diagram",
  "order",
  "match",
  "automaton",
  "language",
  "table",
  "proof",
  "counterexample",
  "symbols",
  "reading",
  "chart",
  "test",
  "molecule",
  "stereo",
  "mechanism",
];

/** What a question is called where it is asked: an expression to write has a name of its own. */
export function kindLabel(question: { kind: QuizKind; form?: LanguageForm }): string {
  if (question.kind === "language" && question.form)
    return {
      expression: t("Regular expression"),
      grammar: t("Grammar"),
      word: t("Word"),
    }[question.form];
  return t(KINDS[question.kind].label);
}
