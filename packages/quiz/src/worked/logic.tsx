// The work in logic, with Logic's screens. This file loads when a question needs it.

import "@scholarkit/logic-editor/styles.css";
import { t } from "@scholarkit/i18n";
import {
  check,
  emptyProof,
  formulaOf,
  RULES,
  rowsOf,
  type Checked,
  type ProofDoc,
  type World,
} from "@scholarkit/logic";
import {
  Formula,
  FormulaField,
  formulaProblem,
  isFirstOrder,
  KEYS,
  Note,
  PracticeTable,
  problemWords,
  ProofLines,
  Signs,
  StoreContext,
  useProofEditor,
  WorldView,
  type Spot,
} from "@scholarkit/logic-editor/parts";
import { tableSaysOf, WORKED_MOST, type SmallWorld } from "@scholarkit/contracts";
import {
  CornerDownLeft,
  CornerDownRight,
  CornerLeftUp,
  Trash2,
  Undo2,
} from "lucide-react";
import { useId, useMemo, useRef, useState, type ContextType } from "react";
import { useSteps } from "./history";
import type { WorkProps } from "./Worked";
import { saysWords } from "./words";

const APP = "sk-app sk-logic sk-quiz-work";
const LOOK = {};
const nothing = () => {};

/** A truth table to fill in, and what it shows. */
export function TableWork({
  question,
  draft,
  onChange,
  disabled = false,
  found,
  bare = false,
}: WorkProps<"table"> & {
  /** The table alone, without the choice of what it shows. */
  bare?: boolean;
}) {
  const [spot, setSpot] = useState<Spot | null>(null);
  const shown = found?.evidence?.is === "cells" ? found.evidence : null;
  const columns = question.columns.map((text, n) => ({
    id: String(n),
    title: <Formula text={text} />,
    label: text,
    asked: question.formulas.includes(text),
  }));
  const answers = Object.fromEntries(
    draft.cells.flatMap((cells, c) =>
      cells.flatMap((own, r) => (own === null ? [] : [[`${c}:${r}`, own]])),
    ),
  );
  return (
    <div className={`${APP} sk-quiz-table`}>
      <fieldset disabled={disabled}>
        <PracticeTable
          table={{
            letters: question.letters,
            rows: rowsOf(question.letters),
            formulas: [],
          }}
          columns={columns}
          look={LOOK}
          answers={answers}
          wrong={new Set(shown?.wrong.map(([c, r]) => `${c}:${r}`))}
          spot={disabled ? null : spot}
          onSpot={setSpot}
          onAnswer={(cell, value) => {
            const [column, row] = cell.split(":").map(Number);
            onChange({
              ...draft,
              cells: draft.cells.map((cells, c) =>
                c === column
                  ? cells.map((own, r) => (r === row ? (value ?? null) : own))
                  : cells,
              ),
            });
          }}
        />
        {!bare && (
          <div
            className="sk-quiz-says"
            role="radiogroup"
            aria-label={t("What the table shows")}
          >
            <span aria-hidden>{t("What the table shows")}</span>
            {tableSaysOf[question.mode].map((says) => (
              <button
                key={says}
                type="button"
                role="radio"
                className="sk-quiz-choice"
                aria-checked={draft.says === says}
                data-mark={
                  shown && draft.says === says
                    ? shown.says
                      ? "right"
                      : "wrong"
                    : undefined
                }
                onClick={() => onChange({ ...draft, says })}
              >
                {saysWords(says)}
              </button>
            ))}
          </div>
        )}
      </fieldset>
      {!disabled && (
        <p className="sk-quiz-muted sk-quiz-small">
          {t("Click a cell and type T or F, or click it again to change it.")}
        </p>
      )}
    </div>
  );
}

/** What someone can see while they write: only that a line can't be read. */
const READING = new Set(["formula", "unknown-rule", "rule-off", "unreadable-cite"]);

/** A proof to write in lines. Whether a line follows shows once it is marked. */
export function ProofWork({
  question,
  draft,
  onChange,
  disabled = false,
  marked = false,
}: WorkProps<"proof">) {
  const root = useRef<HTMLDivElement>(null);
  const doc = useMemo<ProofDoc>(
    () => ({
      ...emptyProof(""),
      id: "answer",
      premises: question.premises,
      conclusion: question.conclusion,
      lines: draft.lines,
      rules: { off: RULES.filter((rule) => question.off.includes(rule)), names: {} },
    }),
    [question, draft.lines],
  );
  const steps = useSteps(draft.lines, (lines) => onChange({ kind: "proof", lines }));
  const store = {
    useShelf: () => ({ docs: [doc] }),
    add: nothing,
    replace: nothing,
    undo: nothing,
    redo: nothing,
    change: (next, key) => {
      if (disabled || next.kind !== "proof") return;
      steps.change(
        next.lines.slice(0, WORKED_MOST.lines).map(({ depth, text, rule, cites }) => ({
          depth: Math.min(depth, 12),
          text: text.slice(0, WORKED_MOST.formula),
          rule: rule.slice(0, 20),
          cites: cites.slice(0, 60),
        })),
        key,
      );
    },
  } satisfies ContextType<typeof StoreContext>;
  return (
    <StoreContext.Provider value={store}>
      <div className={`${APP} sk-quiz-proof`}>
        <fieldset disabled={disabled}>
          <Proof
            doc={doc}
            root={root}
            marked={marked}
            undo={steps.undo}
            busy={disabled}
          />
        </fieldset>
      </div>
    </StoreContext.Provider>
  );
}

function Proof({
  doc,
  root,
  marked,
  busy,
  undo,
}: {
  doc: ProofDoc;
  root: React.RefObject<HTMLDivElement | null>;
  marked: boolean;
  /** It can only be looked at. */
  busy: boolean;
  undo: (() => void) | null;
}) {
  const editor = useProofEditor(doc, root);
  const [typing, setTyping] = useState<number | null>(null);
  const firstOrder = isFirstOrder(doc);
  const checked = useMemo<Checked>(() => {
    const own = check(doc);
    if (marked) return own;
    return {
      ...own,
      verdicts: own.verdicts.map((verdict, i) =>
        verdict.is === "bad" &&
        READING.has(verdict.problem.why) &&
        (own.lines[i]?.text.trim() || own.lines[i]?.typed.trim())
          ? verdict
          : { is: "open" },
      ),
    };
  }, [doc, marked]);
  return (
    <>
      <div
        onFocus={(event) => {
          const line = (event.target as Element)
            .closest("[data-line]")
            ?.getAttribute("data-line");
          setTyping(line ? Number(line) : null);
        }}
        onBlur={() => setTyping(null)}
      >
        <ProofLines
          doc={doc}
          checked={checked}
          editor={editor}
          typing={typing}
          firstOrder={firstOrder}
          root={root}
          below={(line) => {
            const verdict = checked.verdicts[line];
            return verdict?.is === "bad" && line !== typing ? (
              <Note is="bad">
                {problemWords(verdict.problem, checked.lines[line]!, doc.rules)}
              </Note>
            ) : null;
          }}
        />
      </div>
      {!busy && (
        <div
          className="sk-quiz-bar"
          role="toolbar"
          aria-label={t("Tools for the proof")}
        >
          <button
            type="button"
            className="button"
            title={t("New line ({keys})", { keys: KEYS.line })}
            onClick={editor.line}
          >
            <CornerDownLeft aria-hidden />
            {t("Line")}
          </button>
          <button
            type="button"
            className="button"
            title={t("Start a subproof with an assumption ({keys})", {
              keys: KEYS.assume,
            })}
            onClick={editor.assume}
          >
            <CornerDownRight aria-hidden />
            {t("Assume")}
          </button>
          <button
            type="button"
            className="button"
            title={t("End the subproof ({keys})", { keys: KEYS.end })}
            disabled={!editor.canEnd}
            onClick={editor.end}
          >
            <CornerLeftUp aria-hidden />
            {t("End subproof")}
          </button>
          <button
            type="button"
            className="icon-button"
            title={t("Remove this line")}
            aria-label={t("Remove this line")}
            disabled={!doc.lines.length}
            onClick={() => editor.remove()}
          >
            <Trash2 aria-hidden />
          </button>
          <button
            type="button"
            className="icon-button"
            title={t("Undo")}
            aria-label={t("Undo")}
            disabled={!undo}
            onClick={() => undo?.()}
          >
            <Undo2 aria-hidden />
          </button>
          <Signs firstOrder={firstOrder} />
        </div>
      )}
    </>
  );
}

const letterKey = (letter: string) => `${letter}/0`;

/** A case to make: which sentences are true, or a few things and what is true of them. */
export function CounterexampleWork({
  question,
  draft,
  onChange,
  disabled = false,
  marked,
}: WorkProps<"counterexample">) {
  const id = useId();
  const { world } = draft;
  const argument = useMemo(() => {
    const read = (text: string) => {
      const formula = formulaOf(text);
      return formula ? [{ text, formula }] : [];
    };
    const [conclusion] = read(question.conclusion);
    return conclusion && { premises: question.premises.flatMap(read), conclusion };
  }, [question]);
  const change = (next: SmallWorld) =>
    onChange({ kind: "counterexample", world: next });
  if (question.letters.length && !question.predicates.length && !question.names.length)
    return (
      <div className={`${APP} sk-quiz-case`}>
        {question.letters.map((letter) => {
          const on = (world.holds[letterKey(letter)] ?? []).length > 0;
          return (
            <div key={letter} role="group" aria-labelledby={`${id}${letter}`}>
              <span id={`${id}${letter}`}>
                <Formula text={letter} />
              </span>
              <span className="segments">
                {[true, false].map((value) => (
                  <button
                    key={String(value)}
                    type="button"
                    aria-pressed={on === value}
                    disabled={disabled}
                    onClick={() =>
                      change({
                        ...world,
                        holds: {
                          ...world.holds,
                          [letterKey(letter)]: value ? [[]] : [],
                        },
                      })
                    }
                  >
                    {value ? t("True") : t("False")}
                  </button>
                ))}
              </span>
            </div>
          );
        })}
      </div>
    );
  if (!argument) return null;
  return (
    <div className={`${APP} sk-quiz-world`}>
      <WorldView
        argument={argument}
        world={world}
        look={LOOK}
        values={marked === true}
        most={WORKED_MOST.things}
        onChange={
          disabled
            ? undefined
            : ({ size, names, holds }: World) => change({ size, names, holds })
        }
      />
    </div>
  );
}

/** A sentence to write in symbols. */
export function SymbolsWork({
  draft: { text },
  onChange,
  disabled = false,
}: WorkProps<"symbols">) {
  const help = useId();
  const problem = text.trim() ? formulaProblem(text) : null;
  return (
    <div className={`${APP} sk-quiz-language`}>
      <fieldset disabled={disabled}>
        <FormulaField
          className="field"
          label={t("Your sentence in symbols")}
          value={text}
          describedBy={problem ? help : undefined}
          onChange={(next) => {
            const typed = next.slice(0, WORKED_MOST.formula);
            onChange({
              kind: "symbols",
              text: typed,
              ...(formulaOf(typed) ? {} : { unread: true }),
            });
          }}
        />
        {/* Quantifiers too: leaving them out would give away that the sentence has none. */}
        {!disabled && <Signs firstOrder />}
      </fieldset>
      {problem && !disabled && (
        <p id={help} className="sk-quiz-muted">
          {problem}
        </p>
      )}
    </div>
  );
}
