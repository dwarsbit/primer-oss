import {
  isWorked,
  type AskedWork,
  type DrawnAutomaton,
  type WorkedFound,
  type WorkedKey,
} from "@scholarkit/contracts";
import { t, tn } from "@scholarkit/i18n";
import { lazy, Suspense, type ReactNode } from "react";
import { withOr } from "../questions/MathField";
import { Tex } from "../Tex";
import type { WorkedDraft } from "./answers";
import { DiagramShown, DiagramWork } from "./diagrams";
import { ReadingWork } from "./reading";
import { SideSlotPlace } from "./slot";
import { SolutionLines, SolutionWork } from "./solutions";
import { Argument, readWords, saysWords, testWords, worldWords } from "./words";
import { Formula, Word } from "./Signs";

// The editors and engines of Automata and Logic load when a question first needs them.
const automata = () => import("./automata");
const logic = () => import("./logic");
const AutomatonWork = lazy(() =>
  automata().then((all) => ({ default: all.AutomatonWork })),
);
const AutomatonPicture = lazy(() =>
  automata().then((all) => ({ default: all.AutomatonPicture })),
);
const LanguageWork = lazy(() =>
  automata().then((all) => ({ default: all.LanguageWork })),
);
const TableWork = lazy(() => logic().then((all) => ({ default: all.TableWork })));
const ProofWork = lazy(() => logic().then((all) => ({ default: all.ProofWork })));
const CounterexampleWork = lazy(() =>
  logic().then((all) => ({ default: all.CounterexampleWork })),
);
const SymbolsWork = lazy(() => logic().then((all) => ({ default: all.SymbolsWork })));

// Chart's own screens and engine. Reading a chart needs neither: the server draws it.
const charts = () => import("./charts");
const ChartWork = lazy(() => charts().then((all) => ({ default: all.ChartWork })));
const ChartShown = lazy(() => charts().then((all) => ({ default: all.ChartShown })));

const testing = () => import("./testing");
const TestWork = lazy(() => testing().then((all) => ({ default: all.TestWork })));
const TestShown = lazy(() => testing().then((all) => ({ default: all.TestShown })));

// Molecule's canvas and engine.
const molecules = () => import("./molecules");
const MoleculeWork = lazy(() =>
  molecules().then((all) => ({ default: all.MoleculeWork })),
);
const StereoWork = lazy(() => molecules().then((all) => ({ default: all.StereoWork })));
const MechanismWork = lazy(() =>
  molecules().then((all) => ({ default: all.MechanismWork })),
);
const MoleculePicture = lazy(() =>
  molecules().then((all) => ({ default: all.MoleculePicture })),
);
const CentersShown = lazy(() =>
  molecules().then((all) => ({ default: all.CentersShown })),
);

const Loading = ({ children }: { children: ReactNode }) => (
  <Suspense
    fallback={
      <div className="sk-quiz-loading" role="status">
        {t("Loading…")}
      </div>
    }
  >
    {children}
  </Suspense>
);

/** An automaton to look at. */
export const Picture = ({
  automaton,
  label,
}: {
  automaton: DrawnAutomaton;
  label: string;
}) => (
  <Loading>
    <AutomatonPicture automaton={automaton} label={label} />
  </Loading>
);

/** What a question gives to work with, under its words: a formula, an argument or a drawing. */
export function Given({ question }: { question: AskedWork }) {
  switch (question.kind) {
    case "automaton":
    case "language": {
      const { given } = question;
      if (!given) return null;
      if (given.as === "drawing")
        return (
          <Picture
            automaton={given.automaton}
            label={t("The automaton in the question")}
          />
        );
      return (
        <p className="sk-quiz-argument" data-lines>
          <Word text={given.text} />
        </p>
      );
    }
    case "table":
      if (question.mode === "argument")
        return (
          <Argument
            premises={question.formulas.slice(0, -1)}
            conclusion={question.formulas.at(-1) ?? ""}
          />
        );
      return (
        <p className="sk-quiz-argument">
          {question.formulas.map((text, n) => (
            <span key={n}>
              <Formula text={text} />
              {n < question.formulas.length - 1 && ","}
            </span>
          ))}
        </p>
      );
    case "proof":
    case "counterexample":
      return <Argument premises={question.premises} conclusion={question.conclusion} />;
    case "symbols":
      return (
        <dl className="sk-quiz-letters">
          {question.letters.map(({ letter, means }) => (
            <div key={letter}>
              <dt>
                <Formula text={letter} />
              </dt>
              <dd>{means}</dd>
            </div>
          ))}
        </dl>
      );
    case "molecule":
      return question.given.atoms.length ? (
        <Loading>
          <MoleculePicture
            drawing={question.given}
            look={{ stereo: question.sides }}
            label={
              question.given.arrows.length
                ? t("The reaction in the question")
                : t("The molecule in the question")
            }
          />
        </Loading>
      ) : null;
    // The chart, the table or the molecule stands where the work is done.
    case "reading":
    case "chart":
    case "test":
    case "solution":
    case "stereo":
    case "mechanism":
      return null;
    // The boxes to pick from, where the work puts them.
    case "diagram":
      return <SideSlotPlace />;
  }
}

/** What the student made in the part this one follows: it is about that, right or not. */
export function EarlierWork({
  draft,
  letter,
}: {
  draft: WorkedDraft | { kind: "equation"; latex: string };
  letter: string;
}) {
  if (draft.kind === "equation")
    return draft.latex.trim() ? (
      <div className="sk-quiz-earlier">
        <p className="sk-quiz-muted">
          {t("Your formula in part {letter}", { letter })}
        </p>
        <p className="sk-quiz-argument">
          <Tex latex={draft.latex} />
        </p>
      </div>
    ) : null;
  if (draft.kind === "automaton" && draft.automaton.states.length)
    return (
      <div className="sk-quiz-earlier">
        <p className="sk-quiz-muted">
          {t("Your automaton in part {letter}", { letter })}
        </p>
        <Picture
          automaton={draft.automaton}
          label={t("Your automaton in part {letter}", { letter })}
        />
      </div>
    );
  if (draft.kind === "language" && draft.text.trim())
    return (
      <div className="sk-quiz-earlier">
        <p className="sk-quiz-muted">{t("Your answer in part {letter}", { letter })}</p>
        <p className="sk-quiz-argument" data-lines>
          <Word text={draft.text} />
        </p>
      </div>
    );
  return null;
}

export interface WorkProps<Kind extends AskedWork["kind"] = AskedWork["kind"]> {
  question: Extract<AskedWork, { kind: Kind }>;
  draft: Extract<WorkedDraft, { kind: Kind }>;
  onChange: (draft: WorkedDraft) => void;
  /** Enter in a field that takes a number. */
  onEnter?: () => void;
  disabled?: boolean;
  /** After marking: what was found is shown in the work itself. */
  found?: WorkedFound | null;
  /** Whether the work was marked, right or wrong. */
  marked?: boolean;
  /** Only the work, without a word on what comes after it: for who writes the question. */
  bare?: boolean;
}

/** Where a student does the work a question asks for. */
export function WorkedInput({
  question,
  draft,
  ...rest
}: Omit<WorkProps, "question" | "draft"> & {
  question: AskedWork;
  draft: WorkedDraft;
}) {
  return <Loading>{inputOf(question, draft, rest)}</Loading>;
}

function inputOf(
  question: AskedWork,
  draft: WorkedDraft,
  rest: Omit<WorkProps, "question" | "draft">,
) {
  if (question.kind === "automaton" && draft.kind === "automaton")
    return <AutomatonWork question={question} draft={draft} {...rest} />;
  if (question.kind === "language" && draft.kind === "language")
    return <LanguageWork question={question} draft={draft} {...rest} />;
  if (question.kind === "table" && draft.kind === "table")
    return <TableWork question={question} draft={draft} {...rest} />;
  if (question.kind === "proof" && draft.kind === "proof")
    return <ProofWork question={question} draft={draft} {...rest} />;
  if (question.kind === "counterexample" && draft.kind === "counterexample")
    return <CounterexampleWork question={question} draft={draft} {...rest} />;
  if (question.kind === "symbols" && draft.kind === "symbols")
    return <SymbolsWork question={question} draft={draft} {...rest} />;
  if (question.kind === "reading" && draft.kind === "reading")
    return <ReadingWork question={question} draft={draft} {...rest} />;
  if (question.kind === "chart" && draft.kind === "chart")
    return <ChartWork question={question} draft={draft} {...rest} />;
  if (question.kind === "test" && draft.kind === "test")
    return <TestWork question={question} draft={draft} {...rest} />;
  if (question.kind === "solution" && draft.kind === "solution")
    return <SolutionWork question={question} draft={draft} {...rest} />;
  if (question.kind === "diagram" && draft.kind === "diagram")
    return <DiagramWork question={question} draft={draft} {...rest} />;
  if (question.kind === "molecule" && draft.kind === "molecule")
    return <MoleculeWork question={question} draft={draft} {...rest} />;
  if (question.kind === "stereo" && draft.kind === "stereo")
    return <StereoWork question={question} draft={draft} {...rest} />;
  if (question.kind === "mechanism" && draft.kind === "mechanism")
    return <MechanismWork question={question} draft={draft} {...rest} />;
  return null;
}

const nothing = () => {};

/** A right answer to a question about work. There can be others, so it says that it is one. */
export function WorkedAnswerShown({
  question,
  answer,
}: {
  question: { kind: string };
  answer: WorkedKey;
}) {
  if (!isWorked(question as AskedWork)) return null;
  const asked = question as AskedWork;
  switch (answer.kind) {
    case "automaton":
      if (answer.automaton)
        return (
          <div className="sk-quiz-answer">
            {t("One that works:")}
            <Picture
              automaton={answer.automaton}
              label={t("An automaton that works")}
            />
          </div>
        );
      return answer.text === null ? null : (
        <p className="sk-quiz-answer">
          {t("The words are those of:")} <Word text={answer.text} />
        </p>
      );
    case "language":
      return (
        <p className="sk-quiz-answer" data-lines>
          {t("One that works:")} <Word text={answer.text} />
        </p>
      );
    case "table":
      if (asked.kind !== "table") return null;
      return (
        <div className="sk-quiz-answer">
          {t("The whole table:")}
          <Loading>
            <TableWork
              question={asked}
              draft={answer}
              onChange={nothing}
              disabled
              bare
            />
          </Loading>
          <p>{t("It shows: {what}.", { what: saysWords(answer.says) })}</p>
        </div>
      );
    case "proof":
      if (asked.kind !== "proof" || !answer.lines) return null;
      return (
        <div className="sk-quiz-answer">
          {t("One proof that works:")}
          <Loading>
            <ProofWork
              question={asked}
              draft={{ kind: "proof", lines: answer.lines }}
              onChange={nothing}
              disabled
            />
          </Loading>
        </div>
      );
    case "counterexample":
      return (
        answer.world && (
          <p className="sk-quiz-answer">
            {t("A case that works: {case}.", {
              case: worldWords(
                answer.world,
                asked.kind === "counterexample" ? asked.letters : [],
              ),
            })}
          </p>
        )
      );
    case "symbols":
      return (
        <p className="sk-quiz-answer">
          {t("One that works:")} <Formula text={answer.text} />
        </p>
      );
    case "reading":
      return (
        <p className="sk-quiz-answer">
          {answer.name === null && answer.value !== null
            ? readWords(answer.value, answer.tolerance)
            : t("The answer is {name}.", { name: answer.name ?? "" })}
        </p>
      );
    case "chart":
      if (asked.kind !== "chart") return null;
      return (
        <div className="sk-quiz-answer">
          {t("One that works:")}
          <Loading>
            <ChartShown columns={asked.columns} look={answer.look} />
          </Loading>
        </div>
      );
    case "test":
      if (asked.kind !== "test") return null;
      return (
        <div className="sk-quiz-answer">
          {testWords(asked.columns, answer.look)}
          <Loading>
            <TestShown columns={asked.columns} look={answer.look} />
          </Loading>
        </div>
      );
    case "solution":
      if (asked.kind !== "solution" || !answer.answer) return null;
      return (
        <div className="sk-quiz-answer">
          <p>
            {t("The answer:")} <Tex latex={withOr(answer.answer)} />
          </p>
          {answer.way.length > 1 && (
            <>
              {t("One way to get there:")}
              <SolutionLines from={asked.from} lines={answer.way} />
            </>
          )}
        </div>
      );
    case "diagram":
      if (asked.kind !== "diagram") return null;
      return (
        <div className="sk-quiz-answer">
          {t("The right diagram:")}
          <DiagramShown question={asked} draft={answer} />
        </div>
      );
    case "molecule":
      return (
        <div className="sk-quiz-answer">
          {t("The right molecule:")}
          <Loading>
            <MoleculePicture
              drawing={answer.drawing}
              look={{ stereo: asked.kind === "molecule" && asked.sides }}
              label={t("The right molecule")}
            />
          </Loading>
        </div>
      );
    case "stereo":
      if (asked.kind !== "stereo") return null;
      return (
        <div className="sk-quiz-answer">
          {tn(
            answer.centers.length,
            "It has {count} stereocenter:",
            "It has {count} stereocenters:",
          )}
          <Loading>
            <CentersShown drawing={asked.drawing} centers={answer.centers} />
          </Loading>
        </div>
      );
    case "mechanism":
      if (asked.kind !== "mechanism") return null;
      return (
        <div className="sk-quiz-answer">
          {t("Arrows that work:")}
          <Loading>
            <MoleculePicture
              drawing={{ ...asked.drawing, curves: answer.curves }}
              look={{ pairs: true }}
              label={t("The reaction with its curved arrows")}
            />
          </Loading>
        </div>
      );
  }
}
