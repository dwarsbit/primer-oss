import "@scholarkit/logic-editor/styles.css";
import {
  lazy,
  Suspense,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Check, Dices, Plus, X } from "lucide-react";
import {
  isWorked,
  WORKED_MOST,
  type AskedKey,
  type DrawnAutomaton,
  type QuestionCheckResponse,
  type TeacherQuestion,
  type WordsOf,
  type WorkedKind,
} from "@scholarkit/contracts";
import {
  ExpressionError,
  languageOf,
  readExpression,
  toNfa,
  type Language,
} from "@scholarkit/automata";
import { RULES, ruleName } from "@scholarkit/logic";
import {
  FormulaField,
  formulaProblem,
  RULE_WORDS,
  Signs,
} from "@scholarkit/logic-editor/parts";
import { BUTTON } from "@scholarkit/editor/components/Dialog";
import { cn } from "@scholarkit/editor/lib/cn";
import { t } from "@scholarkit/i18n";
import {
  AutomatonPicture,
  Formula,
  partLetter,
  saysWords,
  TextWithMath,
  Word,
  WorkedAnswerShown,
  WorkedInput,
  worldWords,
} from "@scholarkit/quiz";
import { Area } from "./QuestionFields";
import { Checked, Pick, Toggle } from "./WorkedPick";

// What a teacher writes for a question that our engines mark. The file loads
// with the first one that opens, as the engines and editors come with it.

const ChartFields = lazy(() => import("./ChartFields"));
const TestFields = lazy(() => import("./TestFields"));
const SolutionFields = lazy(() => import("./SolutionFields"));
const DiagramFields = lazy(() => import("./DiagramFields"));
const MoleculeFields = lazy(() => import("./MoleculeFields"));

type Worked = Extract<TeacherQuestion, { kind: WorkedKind }>;
type Of<Kind extends WorkedKind> = Extract<Worked, { kind: Kind }>;
type Change = (question: TeacherQuestion) => void;

export interface WorkedFieldsProps {
  question: Worked;
  /** The parts before it in its exercise. */
  before: readonly TeacherQuestion[];
  /** What the engines say of it; undefined while they look. */
  check: QuestionCheckResponse | undefined;
  onChange: Change;
}

export default function WorkedFields(props: WorkedFieldsProps) {
  return (
    <div className="grid gap-3">
      <Own {...props} />
      {/* Words can change from one student to the next, a drawing can't. */}
      {props.question.kind !== "solution" &&
        props.question.kind !== "diagram" &&
        !isDrawn(props.question) && <Versions {...props} />}
    </div>
  );
}

const isDrawn = ({ kind }: Worked) =>
  kind === "molecule" || kind === "stereo" || kind === "mechanism";

function Own({ question, ...rest }: WorkedFieldsProps): ReactNode {
  switch (question.kind) {
    case "automaton":
    case "language":
      return <WordsFields question={question} {...rest} />;
    case "table":
    case "proof":
    case "counterexample":
      return <ArgumentFields question={question} {...rest} />;
    case "symbols":
      return <SymbolsFields question={question} {...rest} />;
    case "reading":
    case "chart":
      return (
        <Suspense fallback={null}>
          <ChartFields question={question} onChange={rest.onChange}>
            <Checked question={question} check={rest.check}>
              {(own) =>
                question.kind === "reading" && <Answer question={question} own={own} />
              }
            </Checked>
          </ChartFields>
        </Suspense>
      );
    case "test":
      return (
        <Suspense fallback={null}>
          <TestFields question={question} onChange={rest.onChange}>
            <Checked question={question} check={rest.check}>
              {(own) => <Answer question={question} own={own} />}
            </Checked>
          </TestFields>
        </Suspense>
      );
    case "solution":
      return (
        <Suspense fallback={null}>
          <SolutionFields question={question} {...rest} />
        </Suspense>
      );
    case "diagram":
      return (
        <Suspense fallback={null}>
          <DiagramFields question={question} {...rest} />
        </Suspense>
      );
    case "molecule":
    case "stereo":
    case "mechanism":
      return (
        <Suspense fallback={null}>
          <MoleculeFields question={question} onChange={rest.onChange}>
            <Checked question={question} check={rest.check}>
              {(own) =>
                question.kind === "stereo" && <Answer question={question} own={own} />
              }
            </Checked>
          </MoleculeFields>
        </Suspense>
      );
  }
}

// ---------- Automata and languages ----------

const isWords = (one: { kind: string }): one is Of<"automaton" | "language"> =>
  one.kind === "automaton" || one.kind === "language";

const NOTHING: DrawnAutomaton = { states: [], start: null, transitions: [] };

function WordsFields({
  question,
  before,
  check,
  onChange,
}: Omit<WorkedFieldsProps, "question"> & {
  question: Of<"automaton" | "language">;
}) {
  const { language, follows } = question;
  const earlier = before.flatMap((one, n) =>
    isWorked(one) && isWords(one) ? [{ id: one.id, letter: partLetter(n) }] : [],
  );
  const key = check?.key;
  const drawn = key?.kind === "automaton" ? key.automaton : null;
  // An answer in another form comes back when the teacher goes back to it.
  const kept = useRef<Partial<Record<WordsOf["as"], WordsOf>>>({});
  const as = (next: string) => {
    kept.current[language.as] = language;
    const part = earlier.find(({ id }) => id === next);
    if (part)
      return onChange({
        ...question,
        follows: part.id,
        language: { as: "expression", text: "" },
        shown: "no",
        accepts: [],
        rejects: [],
      });
    const form = next as WordsOf["as"];
    const old = kept.current[form];
    onChange({
      ...question,
      follows: null,
      language:
        form === "automaton"
          ? old?.as === "automaton" && old.automaton.states.length
            ? old
            : { as: form, automaton: drawn ?? NOTHING }
          : old && old.as === form
            ? old
            : { as: form, text: "" },
    });
  };
  const words = (text: string, form: "expression" | "grammar") => (
    <WorkedInput
      question={{
        kind: "language",
        form,
        symbols: [],
        given: null,
        least: 0,
        follows: null,
      }}
      draft={{ kind: "language", text }}
      onChange={(next) => {
        if (next.kind === "language")
          onChange({ ...question, language: { as: form, text: next.text } });
      }}
    />
  );
  return (
    <>
      {question.kind === "language" && (
        <Pick
          label={t("What students write")}
          value={question.form}
          options={[
            ["expression", t("A regular expression")],
            ["grammar", t("A grammar")],
            ["word", t("One word")],
          ]}
          onChange={(form) => onChange({ ...question, form })}
        />
      )}
      <Pick
        label={
          question.kind === "automaton" ? t("Right answer, as") : t("The words, as")
        }
        value={follows ?? language.as}
        options={[
          ["expression", t("An expression")],
          ["grammar", t("A grammar")],
          ["automaton", t("A drawing")],
          ...earlier.map(
            ({ id, letter }) =>
              [id, t("The words of part {letter}", { letter })] as const,
          ),
        ]}
        onChange={as}
      />
      {follows ? (
        <p className="text-xs text-muted-foreground">
          {t(
            "Students see what they made there. If that was wrong, an answer that is right for it still counts, so they don't lose points twice.",
          )}
        </p>
      ) : (
        <div className="worked-words">
          <div className="grid min-w-0 content-start gap-2">
            {language.as === "automaton" ? (
              <WorkedInput
                question={{
                  kind: "automaton",
                  symbols: [],
                  given: null,
                  deterministic: false,
                  fewest: false,
                  follows: null,
                }}
                draft={{ kind: "automaton", automaton: language.automaton }}
                onChange={(next) => {
                  if (next.kind === "automaton")
                    onChange({
                      ...question,
                      language: { as: "automaton", automaton: next.automaton },
                    });
                }}
              />
            ) : (
              words(language.text, language.as)
            )}
            {(language.as === "automaton"
              ? language.automaton.states.length > 0
              : language.text.trim() !== "") && (
              <Checked question={question} check={check}>
                {(own) =>
                  own.kind === "automaton" ? (
                    language.as !== "automaton" &&
                    own.automaton && (
                      <AutomatonPicture
                        automaton={own.automaton}
                        label={t("An automaton that works")}
                      />
                    )
                  ) : (
                    <Answer question={question} own={own} />
                  )
                }
              </Checked>
            )}
          </div>
          <TryWords question={question} onChange={onChange} />
        </div>
      )}
      {question.kind === "automaton" ? (
        <>
          <Toggle
            on={question.deterministic || question.fewest}
            label={t("It has to be deterministic")}
            onChange={(deterministic) =>
              onChange({ ...question, deterministic, fewest: false })
            }
          />
          <Toggle
            on={question.fewest}
            label={t("With as few states as possible")}
            detail={question.fewest && drawn ? `(${drawn.states.length})` : undefined}
            onChange={(fewest) =>
              onChange({
                ...question,
                fewest,
                deterministic: fewest || question.deterministic,
              })
            }
          />
        </>
      ) : (
        question.form === "word" && (
          <label className="flex items-center gap-2">
            {t("Symbols it has at least")}
            <input
              type="number"
              className="quiz-field w-20"
              min={0}
              max={20}
              value={question.least}
              onChange={(event) =>
                onChange({
                  ...question,
                  least: Math.min(
                    20,
                    Math.max(0, Math.round(event.target.valueAsNumber || 0)),
                  ),
                })
              }
            />
          </label>
        )
      )}
      {!follows && (
        <Pick
          label={t("What students see of the words, next to your question")}
          value={question.shown}
          options={[
            ["no", t("Nothing")],
            [
              "text",
              language.as === "grammar" ? t("The grammar") : t("The expression"),
            ],
            ["drawing", t("An automaton")],
          ]}
          onChange={(shown) => onChange({ ...question, shown })}
        />
      )}
    </>
  );
}

/** Which words are in the language as it is written now; null while it can't be read. */
function wordsIn(words: WordsOf): Language | null {
  if (words.as === "automaton")
    return languageOf({
      kind: "fa",
      id: "",
      name: "",
      words: [],
      ...words.automaton,
    });
  if (!words.text.trim()) return null;
  if (words.as === "grammar")
    return languageOf({
      kind: "grammar",
      id: "",
      name: "",
      text: words.text,
      split: "auto",
      words: [],
      parser: "ll",
      picked: null,
    });
  try {
    return languageOf(toNfa(readExpression(words.text)).nfa);
  } catch (error) {
    if (error instanceof ExpressionError) return null;
    throw error;
  }
}

const EMPTY_WORDS = new Set(["", "ε", "λ"]);

/**
 * Words the teacher tries on their answer. What each one is stays with the question, so a change
 * to the answer that turns one around shows.
 */
function TryWords({
  question,
  onChange,
}: {
  question: Of<"automaton" | "language">;
  onChange: Change;
}) {
  const { language, accepts, rejects } = question;
  const has = useMemo(() => {
    const read = wordsIn(language);
    return (word: string) => read?.has(EMPTY_WORDS.has(word) ? [] : [...word]) ?? null;
  }, [language]);
  const [typed, setTyped] = useState("");
  const all = [
    ...accepts.map((word) => ({ word, was: true })),
    ...rejects.map((word) => ({ word, was: false })),
  ].map((one) => ({ ...one, is: has(one.word) }));
  const turned = all.filter(({ was, is }) => is !== null && is !== was);
  const set = (next: typeof all) =>
    onChange({
      ...question,
      accepts: next.flatMap(({ word, was, is }) => ((is ?? was) ? [word] : [])),
      rejects: next.flatMap(({ word, was, is }) => ((is ?? was) ? [] : [word])),
    });
  const without = (gone: string) =>
    onChange({
      ...question,
      accepts: accepts.filter((word) => word !== gone),
      rejects: rejects.filter((word) => word !== gone),
    });
  const word = typed.replace(/\s/g, "") || (typed ? "ε" : "");
  const now = word ? has(word) : null;
  const known = all.some((one) => one.word === word);
  const full =
    accepts.length >= WORKED_MOST.words || rejects.length >= WORKED_MOST.words;
  const add = () => {
    if (!word || known || now === null) return;
    onChange({
      ...question,
      accepts: now ? [...accepts, word] : accepts,
      rejects: now ? rejects : [...rejects, word],
    });
    setTyped("");
  };
  return (
    <div>
      <span className="quiz-label">{t("Try words on it")}</span>
      <ul className="worked-tried">
        {all.map((one) => (
          <li key={one.word}>
            <span className="min-w-0 flex-1 truncate">
              <Word text={one.word} />
            </span>
            <Said accepted={one.is ?? one.was} />
            <button
              type="button"
              className="quiz-icon"
              aria-label={t("Remove {word}", { word: one.word })}
              title={t("Remove {word}", { word: one.word })}
              onClick={() => without(one.word)}
            >
              <X className="size-3.5" aria-hidden />
            </button>
          </li>
        ))}
        {!full && (
          <li>
            <input
              className="quiz-line flex-1"
              aria-label={t("Add a word")}
              placeholder={t("Add a word")}
              value={typed}
              maxLength={WORKED_MOST.word}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              onChange={(event) => setTyped(event.target.value)}
              onKeyDown={(event) => {
                if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
                event.preventDefault();
                add();
              }}
            />
            {now !== null && <Said accepted={now} />}
            <button
              type="button"
              className="quiz-icon"
              aria-label={t("Add this word")}
              title={t("Add this word")}
              disabled={!word || known || now === null}
              onClick={add}
            >
              <Plus className="size-3.5" aria-hidden />
            </button>
          </li>
        )}
      </ul>
      {turned.length > 0 ? (
        <p className="mt-1.5 text-xs text-warning">
          {turned.length === 1
            ? turned[0]!.was
              ? t("{word} was accepted before.", { word: turned[0]!.word })
              : t("{word} was rejected before.", { word: turned[0]!.word })
            : t("Some of these were the other way before.")}{" "}
          <button type="button" className="underline" onClick={() => set(all)}>
            {t("That's right now")}
          </button>
        </p>
      ) : (
        <p className="mt-1.5 text-xs text-muted-foreground">
          {question.kind === "automaton"
            ? t("Every automaton for these words counts as right, however it's drawn.")
            : question.form === "word"
              ? t("Every word of these counts as right.")
              : t("Every way to write these words counts as right.")}
        </p>
      )}
    </div>
  );
}

const Said = ({ accepted }: { accepted: boolean }) => (
  <span className="inline-flex flex-none items-center gap-1.5 text-xs text-muted-foreground">
    {accepted ? t("Accepted") : t("Rejected")}
    {accepted ? (
      <Check className="size-3.5 text-success" aria-hidden />
    ) : (
      <X className="size-3.5 text-destructive" aria-hidden />
    )}
  </span>
);

// ---------- Logic ----------

const LOGIC = "sk-app sk-logic sk-quiz-work";

/** A formula to write, with what is wrong with it. */
function FormulaLine({
  label,
  value,
  onChange,
  onRemove,
}: {
  label: string;
  value: string;
  onChange: (text: string) => void;
  onRemove?: () => void;
}) {
  const help = useId();
  const problem = value.trim() ? formulaProblem(value) : null;
  return (
    <div className={cn(LOGIC, "sk-quiz-language")}>
      <span className="quiz-label">{label}</span>
      <div className="flex items-center gap-1">
        <FormulaField
          className="field flex-1"
          label={label}
          value={value}
          describedBy={problem ? help : undefined}
          onChange={(text) => onChange(text.slice(0, WORKED_MOST.formula))}
        />
        {onRemove && (
          <button
            type="button"
            className="quiz-icon"
            aria-label={t("Remove this premise")}
            title={t("Remove this premise")}
            onClick={onRemove}
          >
            <X className="size-3.5" aria-hidden />
          </button>
        )}
      </div>
      {problem && (
        <p id={help} className="text-xs text-muted-foreground">
          {problem}
        </p>
      )}
    </div>
  );
}

/** The signs, those of quantifiers too where they can be used. */
const SignRow = ({ firstOrder }: { firstOrder: boolean }) => (
  <div className={LOGIC}>
    <Signs firstOrder={firstOrder} />
  </div>
);

function ArgumentFields({
  question,
  check,
  onChange,
}: Omit<WorkedFieldsProps, "question"> & {
  question: Of<"table" | "proof" | "counterexample">;
}) {
  const { premises, conclusion } = question;
  const mode = question.kind === "table" ? question.mode : "argument";
  const setPremise = (n: number, text: string) =>
    onChange({
      ...question,
      premises: premises.length ? premises.with(n, text) : [text],
    });
  const rows = mode === "argument" ? premises : [];
  return (
    <>
      {question.kind === "table" && (
        <Pick
          label={t("What the table is about")}
          value={question.mode}
          options={[
            ["formula", t("A formula")],
            ["argument", t("An argument")],
            ["compare", t("Two formulas")],
          ]}
          onChange={(next) =>
            onChange({
              ...question,
              mode: next,
              premises: next === "formula" ? [] : premises.slice(0, 6),
            })
          }
        />
      )}
      {rows.map((premise, n) => (
        <FormulaLine
          key={n}
          label={t("Premise {number}", { number: n + 1 })}
          value={premise}
          onChange={(text) => setPremise(n, text)}
          onRemove={() => onChange({ ...question, premises: premises.toSpliced(n, 1) })}
        />
      ))}
      {mode === "argument" && premises.length < WORKED_MOST.premises && (
        <button
          type="button"
          className="quiz-add-row justify-self-start"
          onClick={() => onChange({ ...question, premises: [...premises, ""] })}
        >
          <Plus className="size-3.5" aria-hidden />
          {t("Add a premise")}
        </button>
      )}
      {mode === "compare" && (
        <FormulaLine
          label={t("First formula")}
          value={premises[0] ?? ""}
          onChange={(text) => setPremise(0, text)}
        />
      )}
      <FormulaLine
        label={
          mode === "argument"
            ? t("Conclusion")
            : mode === "compare"
              ? t("Second formula")
              : t("Formula")
        }
        value={conclusion}
        onChange={(text) => onChange({ ...question, conclusion: text })}
      />
      <SignRow firstOrder={question.kind !== "table"} />
      {conclusion.trim() && (
        <Checked question={question} check={check}>
          {(own) => <Answer question={question} own={own} />}
        </Checked>
      )}
      {question.kind === "table" && (
        <Toggle
          on={question.between}
          label={t("A column for every part of a formula")}
          onChange={(between) => onChange({ ...question, between })}
        />
      )}
      {question.kind === "proof" && (
        <RulesOff question={question} onChange={onChange} />
      )}
    </>
  );
}

/** The rules a proof can use: every one, until the teacher turns some off. */
function RulesOff({ question, onChange }: { question: Of<"proof">; onChange: Change }) {
  const { off } = question;
  const [open, setOpen] = useState(off.length > 0);
  return (
    <>
      <Toggle
        on={open}
        label={t("Only some rules can be used")}
        onChange={(on) => {
          setOpen(on);
          if (!on) onChange({ ...question, off: [] });
        }}
      />
      {open && (
        <div className="flex flex-wrap gap-1.5">
          {RULES.map((rule) => {
            const on = !off.includes(rule);
            const { name } = RULE_WORDS[rule];
            return (
              <button
                key={rule}
                type="button"
                className={cn("quiz-pill", on && "quiz-pill-on")}
                aria-pressed={on}
                aria-label={name}
                title={name}
                onClick={() =>
                  onChange({
                    ...question,
                    off: on ? [...off, rule] : off.filter((one) => one !== rule),
                  })
                }
              >
                {ruleName(rule, { off: [], names: {} })}
              </button>
            );
          })}
        </div>
      )}
    </>
  );
}

function SymbolsFields({
  question,
  check,
  onChange,
}: Omit<WorkedFieldsProps, "question"> & { question: Of<"symbols"> }) {
  const { letters, formula } = question;
  const set = (next: typeof letters) => onChange({ ...question, letters: next });
  return (
    <>
      <div>
        <span className="quiz-label">{t("What the letters stand for")}</span>
        <div className="grid gap-1.5">
          {letters.map((one, n) => (
            <div key={n} className="quiz-row">
              <input
                className="quiz-line worked-letter"
                aria-label={t("Letter {number}", { number: n + 1 })}
                placeholder={n ? "M(x)" : "P"}
                value={one.letter}
                maxLength={12}
                autoComplete="off"
                spellCheck={false}
                onChange={(event) =>
                  set(letters.with(n, { ...one, letter: event.target.value }))
                }
              />
              <span className="h-4 w-px flex-none bg-border" aria-hidden />
              <input
                className="quiz-line"
                aria-label={t("What letter {number} stands for", { number: n + 1 })}
                placeholder={n ? t("x is a student") : t("It rains")}
                value={one.means}
                maxLength={200}
                onChange={(event) =>
                  set(letters.with(n, { ...one, means: event.target.value }))
                }
              />
              <button
                type="button"
                className="quiz-icon"
                aria-label={t("Remove letter {number}", { number: n + 1 })}
                title={t("Remove letter {number}", { number: n + 1 })}
                onClick={() => set(letters.toSpliced(n, 1))}
              >
                <X className="size-3.5" aria-hidden />
              </button>
            </div>
          ))}
        </div>
        {letters.length < 12 && (
          <button
            type="button"
            className="quiz-add-row"
            onClick={() => set([...letters, { letter: "", means: "" }])}
          >
            <Plus className="size-3.5" aria-hidden />
            {t("Add a letter")}
          </button>
        )}
      </div>
      <FormulaLine
        label={t("Right answer. Every sentence that says the same counts too.")}
        value={formula}
        onChange={(text) => onChange({ ...question, formula: text })}
      />
      <SignRow firstOrder />
      {formula.trim() && <Checked question={question} check={check} />}
    </>
  );
}

// ---------- What is right ----------

/** A right answer as the engines worked it out, in as little room as it takes. */
function Answer({ question, own }: { question: Worked; own: AskedKey }) {
  if (!isWorked(own)) return null;
  switch (own.kind) {
    case "table":
      return (
        <p className="text-xs text-muted-foreground">
          {t("It shows: {what}.", { what: saysWords(own.says) })}
        </p>
      );
    case "counterexample":
      return own.world ? (
        <p className="text-xs text-muted-foreground">
          {t("A case that works: {case}.", { case: worldWords(own.world) })}
        </p>
      ) : null;
    case "symbols":
      return <Formula text={own.text} />;
    case "proof":
      if (question.kind !== "proof") return null;
      return own.lines ? (
        <details className="worked-proof">
          <summary>{t("It can be proved. See a proof")}</summary>
          <WorkedAnswerShown question={question} answer={own} />
        </details>
      ) : (
        <p className="text-xs text-muted-foreground">
          {t(
            "The argument is valid, but we found no proof in time. Students see no example of one.",
          )}
        </p>
      );
    default:
      return <WorkedAnswerShown question={question} answer={own} />;
  }
}

// ---------- A version per student ----------

function Versions({ question, check, onChange }: WorkedFieldsProps) {
  const { from, to } = question.versions;
  const [on, setOn] = useState(from !== "" || to.length > 0);
  const [seen, setSeen] = useState(false);
  const set = (next: Partial<typeof question.versions>) =>
    onChange({ ...question, versions: { ...question.versions, ...next } });
  return (
    <div className="grid gap-3 border-t pt-3">
      <div className="flex min-h-8 flex-wrap items-center gap-2">
        <Toggle
          on={on}
          label={t("Each student gets their own version")}
          onChange={(next) => {
            setOn(next);
            if (!next) onChange({ ...question, versions: { from: "", to: [] } });
          }}
        />
        {on && check && check.versions.length > 1 && (
          <button
            type="button"
            className={cn(BUTTON, "ml-auto flex items-center gap-1.5")}
            aria-expanded={seen}
            onClick={() => setSeen(!seen)}
          >
            <Dices className="size-3.5" aria-hidden />
            {seen ? t("Hide them") : t("See some")}
          </button>
        )}
      </div>
      {on && (
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="quiz-label">
              {t("What changes, in the question and its answer")}
            </span>
            <input
              className="quiz-field"
              value={from}
              placeholder="01"
              maxLength={WORKED_MOST.version}
              autoComplete="off"
              spellCheck={false}
              onChange={(event) => set({ from: event.target.value })}
            />
          </label>
          <Area
            label={t("What other students get there, one on each line")}
            value={to.join("\n")}
            placeholder={"10\n001"}
            rows={2}
            maxLength={2000}
            onChange={(text) =>
              set({
                to: text
                  ? text
                      .split("\n")
                      .slice(0, WORKED_MOST.versions)
                      .map((line) => line.slice(0, WORKED_MOST.version))
                  : [],
              })
            }
          />
        </div>
      )}
      {on && seen && check && check.versions.length > 1 && (
        <ol className="grid gap-2">
          {check.versions.map((version, n) => (
            <li key={n} className="rounded-lg border px-3 py-2">
              <p className="mb-1">
                <TextWithMath text={version.prompt} />
              </p>
              <Answer question={question} own={version.key} />
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
