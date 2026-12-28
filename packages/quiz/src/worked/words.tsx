import type {
  AskedWork,
  Evidence as Found,
  ChartLook,
  ChartTable,
  ReadingWhat,
  SmallWorld,
  TableSays,
  TestLook,
  TestSort,
  WorkedFound,
} from "@scholarkit/contracts";
import { formatList, formatNumber, t, tn } from "@scholarkit/i18n";
import { rich } from "@scholarkit/i18n/react";
import { Check, X } from "lucide-react";
import { DiagramFound } from "./diagram-words";
import { Formula, Word } from "./Signs";
import { isOpen, SolutionFound, solutionPrompt } from "./solution-words";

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
    case "reading":
      return readingPrompt(question);
    case "chart":
      return chartPrompt(question);
    case "test":
      return testPrompt(question);
    case "solution":
      return solutionPrompt(question);
    case "diagram":
      return question.words.length
        ? t("Draw an arrow for each effect, and choose what it does.")
        : t("Draw the arrows between the boxes.");
    case "molecule":
      return [
        question.given.arrows.length
          ? t("Draw the organic product of this reaction.")
          : t("Draw the molecule that the question asks for."),
        question.sides ? t("Show which way round it comes out.") : "",
      ]
        .filter(Boolean)
        .join(" ");
    case "stereo":
      return question.letters
        ? t("Say of every stereocenter whether it is R or S.")
        : t("Click every stereocenter in this molecule.");
    case "mechanism":
      return t("Draw the curved arrows of this step.");
  }
}

/** What to read. A name is one of the chart's own, such as "Adelie, Male". */
function readingPrompt({ ask, what, of: name, drawn }: Kind<"reading">): string {
  const most = ask === "most";
  if (ask !== "value")
    switch (what) {
      case "median":
        return most
          ? t("Which group has the largest median?")
          : t("Which group has the smallest median?");
      case "q1":
        return most
          ? t("Which group has the largest lower quartile?")
          : t("Which group has the smallest lower quartile?");
      case "q3":
        return most
          ? t("Which group has the largest upper quartile?")
          : t("Which group has the smallest upper quartile?");
      case "spread":
        return most
          ? t("In which group is the middle half spread the widest?")
          : t("In which group is the middle half closest together?");
      case "value":
        return most
          ? t("Which group has the largest value?")
          : t("Which group has the smallest value?");
    }
  switch (what) {
    case "median":
      return t("Read the median of {name}.", { name });
    case "q1":
      return t("Read the lower quartile of {name}.", { name });
    case "q3":
      return t("Read the upper quartile of {name}.", { name });
    case "spread":
      return t("How far apart are the quartiles of {name}?", { name });
    case "value":
      switch (drawn.middle) {
        case "mean":
          return t("Read the mean of {name}.", { name });
        case "median":
          return t("Read the median of {name}.", { name });
        case "total":
          return t("Read the total of {name}.", { name });
        case "count":
          return t("How many rows does {name} have?", { name });
        default:
          return t("Read the value of {name}.", { name });
      }
  }
}

/** What to show, for a drill. It names the question, and never the kind of chart. */
function chartPrompt({ task }: Kind<"chart">): string {
  if (!task) return t("Make a chart that answers the question.");
  const { show, what, by, middle, error, trend } = task;
  const groups = formatList(by.length ? by : [what]);
  const parts = (() => {
    switch (show) {
      case "count":
        return [t("Show how many rows there are for each {groups}.", { groups })];
      case "spread":
        return [
          t(
            "Compare how {what} is spread for each {groups}, with the median and the quartiles.",
            { what, groups },
          ),
        ];
      case "values":
        return by.length
          ? [
              t(
                "Show how all values of {what} are spread, with a color for each {groups}.",
                { what, groups },
              ),
            ]
          : [t("Show how all values of {what} are spread.", { what })];
      case "relation": {
        const [across = "", color] = by;
        return [
          t("Show how {what} depends on {across}, with a dot for each row.", {
            what,
            across,
          }),
          color ? t("Give each {color} its own color.", { color }) : "",
          trend ? t("Add the line that fits best.") : "",
        ];
      }
      case "change": {
        const [across = "", color] = by;
        return [
          t("Show how {what} changes with {across}.", { what, across }),
          color ? t("Give each {color} its own color.", { color }) : "",
        ];
      }
      case "middle":
        return [
          middle === "median"
            ? t("Compare the median {what} for each {groups}.", { what, groups })
            : middle === "total"
              ? t("Compare the total {what} for each {groups}.", { what, groups })
              : t("Compare the mean {what} for each {groups}.", { what, groups }),
        ];
    }
  })();
  if (error !== "none")
    parts.push(
      {
        sd: t("Show how much the rows in a group differ."),
        se: t("Show the standard error of each mean."),
        ci: t("Show how sure you can be of each mean, with 95% confidence."),
      }[error],
    );
  return parts.filter(Boolean).join(" ");
}

/** What to find out, for a drill. Whether the same ones were measured is in the table. */
function testPrompt({ task }: Kind<"test">): string {
  if (!task) return t("Set up the test that answers the question.");
  const { sort, first, second, ranks } = task;
  const asked = {
    groups: t("Does {what} differ between the groups in {groups}?", {
      what: first,
      groups: second,
    }),
    moments: t("Did anything change between {first} and {second}?", { first, second }),
    numbers: t("Do {first} and {second} go together?", { first, second }),
    categories: t("Do {first} and {second} go together?", { first, second }),
  }[sort];
  return [
    asked,
    ranks
      ? t("Set up a test that uses only the order of the values.")
      : t("Set up the test that answers this."),
  ].join(" ");
}

export const sortName = (sort: TestSort): string =>
  ({
    groups: t("Compare groups"),
    moments: t("Compare moments"),
    numbers: t("Relate numbers"),
    categories: t("Relate categories"),
  })[sort];

/** A test that is right, in one sentence. */
export function testWords(columns: ChartTable, look: TestLook): string {
  const { sort, same, ranks } = look;
  const [first = "", second = ""] = [look.first, look.second].map((at) =>
    at === null ? "" : (columns[at]?.name ?? ""),
  );
  const one = {
    groups: same
      ? t(
          "Compare {what} between the groups in {groups}, with the same ones in each.",
          {
            what: first,
            groups: second,
          },
        )
      : t(
          "Compare {what} between the groups in {groups}, with different ones in each.",
          {
            what: first,
            groups: second,
          },
        ),
    moments: t("Compare {first} with {second}, as pairs of the same ones.", {
      first,
      second,
    }),
    numbers: t("Relate the numbers in {first} and {second}.", { first, second }),
    categories: t("Relate the categories in {first} and {second}.", { first, second }),
  }[sort];
  return ranks ? `${one} ${t("Use the order of the values.")}` : one;
}

/** The number in a chart, and how far off still counts. */
export const readWords = (value: number, tolerance: number): string =>
  t("It is {value}. Anything within {tolerance} counts.", {
    value: formatNumber(value, { maximumSignificantDigits: 4 }),
    tolerance: formatNumber(tolerance, { maximumSignificantDigits: 3 }),
  });

const boxWords = (what: ReadingWhat): string =>
  ({
    value: t("That is the value of this group."),
    median: t("That is the median, the line in the box."),
    q1: t("That is the lower quartile, the bottom of the box."),
    q3: t("That is the upper quartile, the top of the box."),
    spread: t("That is how far apart the quartiles are, the height of the box."),
  })[what];

type Point = Extract<Found, { is: "chart" }>["points"][number];

/** What a chart shows about one thing it has to have. */
function pointWords({ what, right, given }: Point): string {
  switch (what) {
    case "kind":
      if (right) return t("This kind of chart suits the question.");
      return {
        bars: t(
          "Bars show one number for each group. Another kind of chart answers this question.",
        ),
        box: t(
          "A box plot shows how values are spread in each group. Another kind of chart answers this question.",
        ),
        histogram: t(
          "A histogram shows how the values of one number are spread. Another kind of chart answers this question.",
        ),
        scatter: t(
          "A scatter plot shows how two numbers go together. Another kind of chart answers this question.",
        ),
        line: t(
          "A line shows how a number changes, such as over time. Another kind of chart answers this question.",
        ),
      }[given as ChartLook["kind"]];
    case "columns":
      return right
        ? t("The right columns are in the right places.")
        : t("Look again at which columns go up, across and into the colors.");
    case "middle":
      if (right)
        return {
          mean: t("It shows the mean of each group."),
          median: t("It shows the median of each group."),
          total: t("It shows the total of each group."),
        }[given as ChartLook["middle"]];
      return {
        mean: t("Your chart shows the mean. The question asks for something else."),
        median: t("Your chart shows the median. The question asks for something else."),
        total: t("Your chart shows the total. The question asks for something else."),
      }[given as ChartLook["middle"]];
    case "error":
      if (right) return t("The error bars show what the question asks.");
      return {
        none: t("Your chart has no error bars yet."),
        sd: t(
          "Your error bars show the standard deviation. That is how much the rows differ, not how sure you are of the mean.",
        ),
        se: t(
          "Your error bars show the standard error. That is one step of how far off the mean can be.",
        ),
        ci: t(
          "Your error bars show a 95% confidence interval. That is how sure you are of the mean.",
        ),
      }[given as ChartLook["error"]];
    case "trend":
      return right
        ? t("It has a line through the dots.")
        : t("There is no line through the dots yet.");
  }
}

type TestPoint = Extract<Found, { is: "test" }>["points"][number];

/** What a test shows about one thing that has to be right. */
function testPointWords({ what, right, given }: TestPoint): string {
  switch (what) {
    case "sort":
      if (right) return t("This is what the question asks.");
      return {
        groups: t(
          "Comparing groups shows whether a number differs between groups. The question asks something else.",
        ),
        moments: t(
          "Comparing moments shows whether the same ones changed. The question asks something else.",
        ),
        numbers: t(
          "Relating numbers shows whether two numbers rise and fall together. The question asks something else.",
        ),
        categories: t(
          "Relating categories shows whether two kinds of groups go together. The question asks something else.",
        ),
      }[given as TestSort];
    case "columns":
      return right
        ? t("The right columns are in the right places.")
        : t("Look again at which columns the question is about.");
    case "same":
      if (right)
        return given === "same"
          ? t(
              "The same ones were measured each time, so their numbers belong together.",
            )
          : t("Each number is of someone or something else.");
      return given === "same"
        ? t(
            "Each number is of someone or something else, so no two of them belong together.",
          )
        : t(
            "The same ones were measured each time, so their numbers come in pairs. Look for a test that compares pairs.",
          );
    case "ranks":
      return right
        ? t("It uses the order of the values.")
        : t("The question asks for a test that uses the order of the values.");
  }
}

type Difference = Extract<Found, { is: "molecule" }>["points"][number];

/** What a drawn molecule shows about one thing it has to have. Elements go by their symbol. */
function differenceWords({ what, right, el, near, given, needs }: Difference): string {
  const count = Number(given);
  switch (what) {
    case "room":
      return tn(
        count,
        "One {el} has {count} bond. It can have {most}.",
        "One {el} has {count} bonds. It can have {most}.",
        { el, most: needs },
      );
    case "atoms":
      if (right) return t("It has the right atoms.");
      return given && needs
        ? t("It has {more} too many, and {fewer} too few.", {
            more: given,
            fewer: needs,
          })
        : given
          ? t("It has {more} too many.", { more: given })
          : t("It has {fewer} too few.", { fewer: needs });
    case "hydrogens":
      return given
        ? tn(
            count,
            "It has {count} hydrogen too many. Look again at the bonds and the charges.",
            "It has {count} hydrogens too many. Look again at the bonds and the charges.",
          )
        : tn(
            Number(needs),
            "It has {count} hydrogen too few. Look again at the bonds and the charges.",
            "It has {count} hydrogens too few. Look again at the bonds and the charges.",
          );
    case "charge":
      return t("Its charge is {given}. It should be {needs}.", {
        given: signed(given),
        needs: signed(needs),
      });
    case "joined":
      return right
        ? t("The atoms are joined in the right way.")
        : t("The atoms are right, but they are joined in another way.");
    case "double":
      return right
        ? t("The double bond is {side}, as it should be.", { side: needs })
        : given
          ? t("The double bond is {given}. It should be the other way round.", {
              given,
            })
          : t("Draw which side of the double bond each group is on.");
    case "center": {
      const beside = near ? t("The {el} beside {near}", { el, near }) : null;
      if (right)
        return beside
          ? t("{atom} is {side}, as it should be.", { atom: beside, side: needs })
          : t("One stereocenter is {side}, as it should be.", { side: needs });
      if (!given)
        return beside
          ? t("{atom} has no wedge yet.", { atom: beside })
          : t("One stereocenter has no wedge yet.");
      return beside
        ? t("{atom} is {given}. It should be the other way round.", {
            atom: beside,
            given,
          })
        : t("One stereocenter is {given}. It should be the other way round.", {
            given,
          });
    }
    case "wedges":
      return t("The groups are on the wrong sides of the ring or the double bond.");
    case "extra":
      return tn(
        count,
        "There is {count} molecule too many.",
        "There are {count} molecules too many.",
      );
    case "missing":
      return tn(
        count,
        "{count} molecule is still missing.",
        "{count} molecules are still missing.",
      );
  }
}
const signed = (charge: string) => {
  const own = Number(charge);
  return own > 0 ? `+${own}` : own < 0 ? `−${-own}` : "0";
};

type Move = Extract<Found, { is: "arrows" }>["moves"][number];
/** What one curved arrow does. */
const moveWords = ({ what, a, b, to, more }: Move): string =>
  what === "forms"
    ? more
      ? t("One arrow makes the bond between {a} and {b} a double or triple one.", {
          a,
          b,
        })
      : t("One arrow makes a new bond between {a} and {b}.", { a, b })
    : more
      ? t("One arrow opens a bond between {a} and {b}, and {to} gets the electrons.", {
          a,
          b,
          to,
        })
      : t(
          "One arrow breaks the bond between {a} and {b}, and {to} gets the electrons.",
          {
            a,
            b,
            to,
          },
        );

type Trouble = Extract<Found, { is: "arrows" }>["problems"][number];
const troubleWords = ({ what, el, has, most }: Trouble): string =>
  what === "no-pair"
    ? t("An arrow starts at {el}, which has no lone pair to give.", { el })
    : what === "nowhere"
      ? t("An arrow has to go to another atom, or to a bond beside it.")
      : tn(
          has,
          "The arrows leave {el} with {count} bond. It can have {most}.",
          "The arrows leave {el} with {count} bonds. It can have {most}.",
          { el, most },
        );

/** Points with a check or a cross in front. */
const Points = ({ all }: { all: ReadonlyArray<{ right: boolean; words: string }> }) => (
  <ul className="sk-quiz-points">
    {all.map(({ right, words }, n) => (
      <li key={n} data-right={right || undefined}>
        {right ? (
          <Check role="img" aria-label={t("Right")} />
        ) : (
          <X role="img" aria-label={t("Not right")} />
        )}
        {words}
      </li>
    ))}
  </ul>
);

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
    case "read":
      return <p>{readWords(found.value, found.tolerance)}</p>;
    case "misread":
      return (
        <p>
          {found.what
            ? boxWords(found.what)
            : t("That is the number of {name}.", { name: found.name ?? "" })}
        </p>
      );
    case "chart":
    case "test": {
      const right = found.points.filter((point) => point.right).length;
      const said =
        found.is === "chart"
          ? found.points.map((point) => ({ ...point, words: pointWords(point) }))
          : found.points.map((point) => ({ ...point, words: testPointWords(point) }));
      return (
        <>
          {right < found.points.length && (
            <p>
              {tn(right, "{count} of {all} is right.", "{count} of {all} are right.", {
                all: found.points.length,
              })}
            </p>
          )}
          <Points all={said} />
        </>
      );
    }
    case "molecule":
      return (
        <Points
          all={found.points.map((point) => ({
            right: point.right,
            words: differenceWords(point),
          }))}
        />
      );
    case "centers": {
      const { right, wrong, turned, missing } = found;
      return (
        <>
          {right.length > 0 && wrong.length + turned.length + missing > 0 && (
            <p>{tn(right.length, "{count} is right.", "{count} are right.")}</p>
          )}
          {missing > 0 && (
            <p>
              {tn(
                missing,
                "{count} is missing. Look for another carbon with four different groups.",
                "{count} are missing. Look for carbons with four different groups.",
              )}
            </p>
          )}
          {wrong.length > 0 && (
            <p>
              {tn(
                wrong.length,
                "{count} isn’t a stereocenter. It has two groups that are the same, or a double bond.",
                "{count} aren’t stereocenters. They have two groups that are the same, or a double bond.",
              )}
            </p>
          )}
          {turned.length > 0 && (
            <p>
              {tn(
                turned.length,
                "{count} has the other letter. Look from the side away from the smallest group.",
                "{count} have the other letter. Look from the side away from the smallest group.",
              )}
            </p>
          )}
        </>
      );
    }
    case "arrows": {
      const { moves, missing, problems, gives } = found;
      return (
        <>
          <Points
            all={[
              ...moves.map((move) => ({ right: move.right, words: moveWords(move) })),
              ...problems.map((one) => ({ right: false, words: troubleWords(one) })),
            ]}
          />
          {missing > 0 && !problems.some(({ what }) => what === "nowhere") && (
            <p>
              {tn(
                missing,
                "{count} move of electrons is still missing.",
                "{count} moves of electrons are still missing.",
              )}
            </p>
          )}
          {gives.length > 0 && (
            <p>
              {t("Your arrows give {formulas}, and that isn’t what is drawn.", {
                formulas: formatList(gives),
              })}
            </p>
          )}
        </>
      );
    }
    case "solution":
      return <SolutionFound found={found} />;
    case "diagram":
      return <DiagramFound found={found} />;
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
  found?.evidence?.is === "undecided" ||
  (found?.evidence?.is === "solution" && isOpen(found.evidence));
