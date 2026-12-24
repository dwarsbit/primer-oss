// The work on automata, expressions and grammars, with Automata's editor. This file loads when a
// question needs it.

import "@scholarkit/automata-editor/styles.css";
import {
  boundsOf,
  edgesOf,
  ExpressionError,
  isContextFree,
  padded,
  readExpression,
  readGrammar,
  removeState,
  type FaDoc,
} from "@scholarkit/automata";
import {
  addState,
  changeState,
  Editor,
  expressionProblem,
  grammarProblem,
  Viewer,
} from "@scholarkit/automata-editor/parts";
import {
  WORKED_MOST,
  type DrawnAutomaton,
  type LanguageForm,
} from "@scholarkit/contracts";
import { t } from "@scholarkit/i18n";
import { Plus, X } from "lucide-react";
import { useId, useMemo, useRef, useState } from "react";
import { docOf, drawnOf, goingTo, inTable, pathLooks, statesIn } from "./drawn";
import { useSteps } from "./history";
import { Word } from "./Signs";
import type { WorkProps } from "./Worked";

const APP = "sk-app sk-automata sk-quiz-work";

/** An automaton to look at, as large as it needs to be. */
export function AutomatonPicture({
  automaton,
  label,
}: {
  automaton: DrawnAutomaton;
  label: string;
}) {
  const doc = useMemo(() => docOf(automaton), [automaton]);
  const edges = useMemo(() => edgesOf(doc), [doc]);
  const { height } = padded(boundsOf(doc.states, edges, doc.start));
  return (
    <div className={APP}>
      <div
        className="figure sk-quiz-drawn"
        style={{ height: Math.min(300, Math.max(130, height)) }}
      >
        <Viewer states={doc.states} edges={edges} start={doc.start} label={label} />
      </div>
    </div>
  );
}

/** An automaton to draw, or to fill in as a table: that also works by touch and by ear. */
export function AutomatonWork({
  question,
  draft,
  onChange,
  disabled = false,
  found,
}: WorkProps<"automaton">) {
  const { automaton } = draft;
  const doc = useMemo(() => docOf(automaton), [automaton]);
  const edges = useMemo(() => edgesOf(doc), [doc]);
  const { change, undo } = useSteps(automaton, (next) =>
    onChange({ kind: "automaton", automaton: next }),
  );
  const [table, setTable] = useState(
    () => window.matchMedia?.("(max-width: 640px)").matches ?? false,
  );
  const shown = found?.evidence;
  const looks = useMemo(
    () => (shown?.is === "word" && shown.path ? pathLooks(doc, shown.path) : undefined),
    [shown, doc],
  );
  return (
    <div className={`${APP} sk-quiz-automaton`}>
      <div className="figure is-automaton" data-table={table || undefined}>
        {disabled || table ? (
          <Viewer
            states={doc.states}
            edges={edges}
            start={doc.start}
            looks={looks}
            label={t("Your automaton")}
          />
        ) : (
          <Editor
            doc={doc}
            onChange={(next, key) => change(drawnOf(next), key)}
            looks={looks}
            label={t("Your automaton")}
            onUndo={undo}
          />
        )}
        {(disabled || table) && !doc.states.length && (
          <p className="canvas-hint">{t("There is no state yet.")}</p>
        )}
      </div>
      <div className="segments" role="group" aria-label={t("How you make it")}>
        <button type="button" aria-pressed={!table} onClick={() => setTable(false)}>
          {t("Drawing")}
        </button>
        <button type="button" aria-pressed={table} onClick={() => setTable(true)}>
          {t("Table")}
        </button>
      </div>
      {table && (
        <TransitionTable
          doc={doc}
          symbols={question.symbols}
          empty={!question.deterministic && !question.fewest}
          disabled={disabled}
          onChange={(edit) => change(drawnOf(inTable(doc, edit)))}
        />
      )}
    </div>
  );
}

/** A row for each state, with where it goes on every symbol. */
function TransitionTable({
  doc,
  symbols,
  empty,
  disabled,
  onChange,
}: {
  doc: FaDoc;
  symbols: readonly string[];
  /** Whether it may go on without reading: a column for ε. */
  empty: boolean;
  disabled: boolean;
  onChange: (edit: (doc: FaDoc) => FaDoc) => void;
}) {
  const id = useId();
  const drawn = doc.transitions.map(({ read }) => read);
  const columns = [
    ...new Set([...symbols, ...drawn.filter(Boolean).toSorted()]),
    ...(empty || drawn.includes("") ? [""] : []),
  ];
  return (
    <div className="sk-quiz-states">
      <table>
        <thead>
          <tr>
            <th scope="col">{t("State")}</th>
            {columns.map((symbol) => (
              <th key={symbol} scope="col">
                {t("On")} <Word text={symbol} />
              </th>
            ))}
            <th scope="col">{t("Start")}</th>
            <th scope="col">{t("Accepts")}</th>
            {!disabled && <td />}
          </tr>
        </thead>
        <tbody>
          {doc.states.map((state) => (
            <tr key={state.id}>
              <th scope="row">
                <input
                  className="field"
                  aria-label={t("Name of state {name}", { name: state.name })}
                  value={state.name}
                  maxLength={12}
                  disabled={disabled}
                  autoComplete="off"
                  spellCheck={false}
                  onChange={(event) => {
                    const name = event.target.value;
                    onChange((all) => changeState(all, state.id, { name }));
                  }}
                />
              </th>
              {columns.map((symbol) => (
                <td key={symbol}>
                  <NextStates
                    doc={doc}
                    from={state.id}
                    read={symbol}
                    label={t("From {state} on {symbol}", {
                      state: state.name,
                      symbol: symbol || "ε",
                    })}
                    disabled={disabled}
                    onChange={(to) =>
                      onChange((all) => goingTo(all, state.id, symbol, to))
                    }
                  />
                </td>
              ))}
              <td>
                <input
                  type="radio"
                  name={id}
                  aria-label={t("{state} is the start state", { state: state.name })}
                  checked={doc.start === state.id}
                  disabled={disabled}
                  onChange={() => onChange((all) => ({ ...all, start: state.id }))}
                />
              </td>
              <td>
                <input
                  type="checkbox"
                  aria-label={t("{state} accepts", { state: state.name })}
                  checked={state.accept === true}
                  disabled={disabled}
                  onChange={(event) => {
                    const accept = event.target.checked;
                    onChange((all) => changeState(all, state.id, { accept }));
                  }}
                />
              </td>
              {!disabled && (
                <td>
                  <button
                    type="button"
                    className="icon-button"
                    title={t("Remove {name}", { name: state.name })}
                    aria-label={t("Remove {name}", { name: state.name })}
                    onClick={() => onChange((all) => removeState(all, state.id))}
                  >
                    <X aria-hidden />
                  </button>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
      {!disabled && (
        <button
          type="button"
          className="button"
          disabled={doc.states.length >= WORKED_MOST.states}
          onClick={() =>
            onChange((all) => {
              const right = Math.max(0, ...all.states.map(({ x }) => x + 140));
              return addState(all, { x: right, y: all.states[0]?.y ?? 0 }).doc;
            })
          }
        >
          <Plus aria-hidden />
          {t("Add a state")}
        </button>
      )}
    </div>
  );
}

/** The states one state goes to on a symbol, by name. */
function NextStates({
  doc,
  from,
  read,
  label,
  disabled,
  onChange,
}: {
  doc: FaDoc;
  from: string;
  read: string;
  label: string;
  disabled: boolean;
  onChange: (to: string[]) => void;
}) {
  const [typed, setTyped] = useState<string | null>(null);
  const names = new Map(doc.states.map(({ id, name }) => [id, name]));
  const written = doc.transitions
    .filter((one) => one.from === from && one.read === read)
    .map(({ to }) => names.get(to))
    .join(", ");
  const unknown = typed !== null && statesIn(typed, doc.states) === null;
  return (
    <input
      className="field"
      aria-label={label}
      aria-invalid={unknown || undefined}
      title={unknown ? t("Type the name of a state, such as q0.") : undefined}
      placeholder="–"
      value={typed ?? written}
      maxLength={120}
      disabled={disabled}
      autoComplete="off"
      autoCapitalize="none"
      spellCheck={false}
      onChange={(event) => {
        setTyped(event.target.value);
        const to = statesIn(event.target.value, doc.states);
        if (to) onChange(to);
      }}
      onBlur={() => {
        if (!unknown) setTyped(null);
      }}
    />
  );
}

/** What is wrong with an expression or a grammar as it stands, or null. */
function problemIn(form: LanguageForm, text: string): string | null {
  if (form === "word" || !text.trim()) return null;
  if (form === "expression")
    try {
      readExpression(text);
      return null;
    } catch (error) {
      if (error instanceof ExpressionError) return expressionProblem(error, text);
      throw error;
    }
  const grammar = readGrammar(text);
  const [first] = grammar.problems;
  if (first) return grammarProblem(first);
  return isContextFree(grammar)
    ? null
    : t("Write one variable before each arrow, and nothing beside it.");
}

const KEYS: Record<LanguageForm, string[]> = {
  expression: ["|", "*", "(", ")", "ε"],
  grammar: ["→", "|", "ε"],
  word: [],
};

/** An expression, a grammar or a word to write. */
export function LanguageWork({
  question: { form },
  draft: { text },
  onChange,
  disabled,
}: WorkProps<"language">) {
  const field = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  const help = useId();
  const write = (next: string) => {
    const typed = form === "grammar" ? next.replace(/->/g, "→") : next;
    onChange({
      kind: "language",
      text: typed,
      ...(problemIn(form, typed) ? { unread: true } : {}),
    });
  };
  const insert = (sign: string) => {
    const { current: own } = field;
    if (!own) return;
    own.focus();
    own.setRangeText(sign, own.selectionStart ?? 0, own.selectionEnd ?? 0, "end");
    write(own.value);
  };
  const problem = problemIn(form, text);
  const props = {
    ref: field,
    className: "field math",
    value: text,
    disabled,
    spellCheck: false,
    autoComplete: "off",
    autoCorrect: "off",
    autoCapitalize: "none",
    "aria-describedby": problem ? help : undefined,
    onChange: (event: { target: { value: string } }) => write(event.target.value),
  };
  return (
    <div className={`${APP} sk-quiz-language`}>
      {form === "grammar" ? (
        <textarea
          {...props}
          rows={Math.max(4, text.split("\n").length + 1)}
          aria-label={t("Your grammar")}
          placeholder={"S → a S b | ε"}
          maxLength={WORKED_MOST.grammar}
        />
      ) : (
        <input
          {...props}
          aria-label={form === "word" ? t("Your word") : t("Your expression")}
          maxLength={form === "word" ? WORKED_MOST.word : WORKED_MOST.expression}
        />
      )}
      {!disabled && KEYS[form].length > 0 && (
        <div className="sk-quiz-signs" role="group" aria-label={t("Signs")}>
          {KEYS[form].map((sign) => (
            <button
              key={sign}
              type="button"
              className="key"
              // The field keeps the focus.
              onPointerDown={(event) => event.preventDefault()}
              onClick={() => insert(sign)}
            >
              {sign}
            </button>
          ))}
        </div>
      )}
      {problem && !disabled && (
        <p id={help} className="sk-quiz-muted">
          {problem}
        </p>
      )}
    </div>
  );
}
