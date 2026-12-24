import type {
  AskedWork,
  Evidence as Found,
  SmallWorld,
  TableSays,
  WorkedFound,
} from "@scholarkit/contracts";
import { formatList, t, tn } from "@scholarkit/i18n";
import { rich } from "@scholarkit/i18n/react";
import { Formula, Word } from "./Signs";

type Kind<K extends AskedWork["kind"]> = Extract<AskedWork, { kind: K }>;

/** What to do, for a question without words of its own: a drill comes without them. */
export function workPrompt(question: AskedWork): string {
  switch (question.kind) {
    case "automaton":
      return question.given?.as === "drawing"
        ? question.fewest
          ? t("Draw the smallest deterministic automaton that accepts the same words.")
          : question.deterministic
            ? t("Draw a deterministic automaton that accepts the same words.")
            : t("Draw an automaton that accepts the same words.")
        : question.fewest
          ? t(
              "Draw the smallest deterministic automaton that accepts the words of this expression.",
            )
          : question.deterministic
            ? t(
                "Draw a deterministic automaton that accepts the words of this expression.",
              )
            : t("Draw an automaton that accepts the words of this expression.");
    case "language":
      if (question.form === "word")
        return question.given?.as === "drawing"
          ? tn(
              question.least,
              "Write a word of at least {count} symbol that this automaton accepts.",
              "Write a word of at least {count} symbols that this automaton accepts.",
            )
          : tn(
              question.least,
              "Write a word of at least {count} symbol that this expression describes.",
              "Write a word of at least {count} symbols that this expression describes.",
            );
      return question.form === "grammar"
        ? t("Write a grammar for the words this automaton accepts.")
        : t("Write a regular expression for the words this automaton accepts.");
    case "table":
      return question.mode === "argument"
        ? t("Fill in the truth table. Is this argument valid?")
        : question.mode === "compare"
          ? t("Fill in the truth table. Do these two formulas say the same?")
          : t(
              "Fill in the truth table. Is this formula always true, never, or sometimes?",
            );
    case "proof":
      return t("Prove this argument.");
    case "counterexample":
      return t(
        "This argument isn’t valid. Find a case where the premises are true and the conclusion is false.",
      );
    case "symbols":
      return t("Write this sentence in symbols.");
  }
}

/** What a truth table can show, as a student picks it. */
export const saysWords = (says: TableSays): string =>
  ({
    always: t("Always true"),
    never: t("Never true"),
    sometimes: t("Sometimes true"),
    valid: t("Valid"),
    invalid: t("Not valid"),
    same: t("They say the same"),
    different: t("They don’t say the same"),
  })[says];

/** Premises and a conclusion on one line. */
export function Argument({
  premises,
  conclusion,
}: {
  premises: readonly string[];
  conclusion: string;
}) {
  return (
    <p className="sk-quiz-argument">
      {premises.map((text, n) => (
        <span key={n}>
          <Formula text={text} />
          {n < premises.length - 1 && ","}
        </span>
      ))}
      <span>
        <span aria-hidden>∴</span>
        <span className="sk-quiz-hidden">{t("so")}</span> <Formula text={conclusion} />
      </span>
    </p>
  );
}

/** A small world in a few words: "P is true and Q is false", or what is true of which things. */
export function worldWords(world: SmallWorld, sentences: readonly string[] = []) {
  const holds = Object.entries(world.holds).map(([key, tuples]) => {
    const [name = "", places = "0"] = key.split("/");
    return { name, places: Number(places), tuples };
  });
  const letters = [
    ...new Set([
      ...sentences,
      ...holds.flatMap(({ name, places }) => (places ? [] : [name])),
    ]),
  ].map((name) =>
    holds.some((one) => one.name === name && !one.places && one.tuples.length)
      ? t("{name} is true", { name })
      : t("{name} is false", { name }),
  );
  const predicates = holds.filter(({ places }) => places > 0);
  const names = Object.entries(world.names);
  if (!predicates.length && !names.length) return formatList(letters);
  const one = (tuple: readonly number[]) =>
    tuple.length > 1
      ? `(${tuple.map((i) => i + 1).join(", ")})`
      : String((tuple[0] ?? 0) + 1);
  return formatList([
    tn(world.size, "there is {count} thing", "there are {count} things"),
    ...names.map(([name, thing]) =>
      t("{name} is thing {number}", { name, number: thing + 1 }),
    ),
    ...predicates.map(({ name, tuples }) =>
      tuples.length
        ? t("{name} is true of {things}", { name, things: formatList(tuples.map(one)) })
        : t("{name} is true of nothing", { name }),
    ),
    ...letters,
  ]);
}

const word = (text: unknown) => <Word text={String(text)} />;

function wordFound(
  question: Kind<"automaton" | "language">,
  { word: text, accepts }: Extract<Found, { is: "word" }>,
) {
  const values = { word: text };
  if (question.kind === "automaton")
    return accepts
      ? rich(
          "Your automaton accepts <0>{word}</0>. It should reject it.",
          [word],
          values,
        )
      : rich(
          "Your automaton rejects <0>{word}</0>. It should accept it.",
          [word],
          values,
        );
  if (question.form === "word")
    return rich("<0>{word}</0> isn’t one of the words.", [word], values);
  if (question.form === "grammar")
    return accepts
      ? rich(
          "Your grammar makes <0>{word}</0>, which isn’t one of the words.",
          [word],
          values,
        )
      : rich(
          "Your grammar can’t make <0>{word}</0>, which is one of the words.",
          [word],
          values,
        );
  return accepts
    ? rich(
        "Your expression describes <0>{word}</0>, which isn’t one of the words.",
        [word],
        values,
      )
    : rich(
        "Your expression leaves out <0>{word}</0>, which is one of the words.",
        [word],
        values,
      );
}

/** The states an automaton goes through on a word, as a row. */
function Path({ word: text, path }: { word: string; path: readonly string[] }) {
  const symbols = [...text];
  return (
    <p className="sk-quiz-path">
      {path.map((state, n) => (
        <span key={n}>
          {n > 0 && (
            <span className="sk-quiz-path-step">
              <Word text={symbols[n - 1] ?? ""} /> <span aria-hidden>→</span>
            </span>
          )}
          <span
            className="sk-quiz-path-state"
            data-last={n === path.length - 1 || undefined}
          >
            {state}
          </span>
        </span>
      ))}
    </p>
  );
}

/** What was found in the work, in words. */
export function Evidence({ question, found }: { question: AskedWork; found: Found }) {
  switch (found.is) {
    case "word":
      if (question.kind !== "automaton" && question.kind !== "language") return null;
      return (
        <>
          <p>{wordFound(question, found)}</p>
          {found.path && found.path.length > 1 && (
            <Path word={found.word} path={found.path} />
          )}
        </>
      );
    case "choice":
      return (
        <p>
          {found.symbol
            ? rich(
                "It accepts the right words, but it isn’t deterministic: state <0>{state}</0> has two ways to go on <0>{symbol}</0>.",
                [word],
                { state: found.state, symbol: found.symbol },
              )
            : rich(
                "It accepts the right words, but it isn’t deterministic: state <0>{state}</0> has a transition on <0>ε</0>.",
                [word],
                { state: found.state },
              )}
        </p>
      );
    case "states":
      return (
        <p>
          {t(
            "It accepts the right words, but it has {states} states, and {fewest} are enough.",
            { states: found.states, fewest: found.fewest },
          )}
        </p>
      );
    case "no-start":
      return <p>{t("No state is the start yet, so it accepts nothing.")}</p>;
    case "unreadable":
      return <p>{t("We can’t read this answer.")}</p>;
    case "short":
      return (
        <p>
          {tn(
            found.least,
            "It is one of the words, but it needs at least {count} symbol.",
            "It is one of the words, but it needs at least {count} symbols.",
          )}
        </p>
      );
    case "up-to-length":
      return (
        <p>
          {tn(
            found.length,
            "We compared every word of up to {count} symbol.",
            "We compared every word of up to {count} symbols.",
          )}
        </p>
      );
    case "cells":
      return (
        <>
          {found.wrong.length > 0 && (
            <p>
              {tn(
                found.wrong.length,
                "{count} cell is wrong or still empty.",
                "{count} cells are wrong or still empty.",
              )}
            </p>
          )}
          {!found.says && <p>{t("Look again at what the table shows.")}</p>}
        </>
      );
    case "lines":
      return (
        <>
          {found.wrong.length > 0 && (
            <p>
              {tn(
                found.wrong.length,
                "Line {lines} doesn’t follow.",
                "Lines {lines} don’t follow.",
                { lines: formatList(found.wrong.map(String)) },
              )}
            </p>
          )}
          {!found.ends && (
            <p>
              {t("The proof doesn’t end with the conclusion, outside every subproof.")}
            </p>
          )}
        </>
      );
    case "premise":
      return (
        <p>
          {t("Premise {number} is false in this case. All premises have to be true.", {
            number: found.premise,
          })}
        </p>
      );
    case "conclusion":
      return (
        <p>
          {t(
            "The premises are true in this case, but the conclusion is too. It has to be false.",
          )}
        </p>
      );
    case "case": {
      const letters =
        question.kind === "symbols"
          ? question.letters.flatMap(({ letter }) =>
              /^\p{Lu}$/u.test(letter) ? [letter] : [],
            )
          : [];
      const world = worldWords(
        found.world,
        // A predicate isn't a sentence.
        letters.filter((letter) =>
          Object.keys(found.world.holds).every(
            (key) => key === `${letter}/0` || !key.startsWith(`${letter}/`),
          ),
        ),
      );
      return (
        <p>
          {found.holds
            ? t("Yours is true and the right one is false when {case}.", {
                case: world,
              })
            : t("Yours is false and the right one is true when {case}.", {
                case: world,
              })}
        </p>
      );
    }
    case "up-to-size":
      return (
        <p>
          {tn(
            found.size,
            "We compared them in every case with {count} thing.",
            "We compared them in every case with up to {count} things.",
          )}
        </p>
      );
    case "undecided":
      return (
        <p>
          {t(
            "We couldn’t tell in time whether this is right. That doesn’t make it wrong.",
          )}
        </p>
      );
  }
}

/** Over the marks of work that was right for the student's own earlier part. */
export const followedWords = (earlier?: string) => ({
  title: t("Right for your own earlier answer"),
  why: earlier
    ? t(
        "Part {letter} wasn’t right, so we checked this against what you made there. You don’t lose points twice.",
        { letter: earlier },
      )
    : t(
        "The part before wasn’t right, so we checked this against what you made there. You don’t lose points twice.",
      ),
});

export const isUndecided = (found: WorkedFound | null | undefined) =>
  found?.evidence?.is === "undecided";
