import { t } from "@scholarkit/i18n";
import {
  collector,
  gapless,
  numberOf,
  tidy,
  typed,
  Unread,
  type Found,
  type Read,
} from "./found";
import { maybeHtml } from "./text";

/**
 * Moodle's GIFT: questions in plain text, an empty line between them, the answers in braces
 * (https://docs.moodle.org/en/GIFT_format). A backslash keeps ~ = # { } : from meaning anything.
 */

const SPECIAL = "~=#{}:\\";
/** Escaped characters stand aside as private-use ones while the text is taken apart. */
const HIDDEN = 0xe000;
const hide = (text: string) =>
  text
    // \n is a new line, but \neq and \nu are math.
    .replace(/\\\\|\\n(?!(?:e|eq|eg|u|abla|ot|otin|i|mid|leq|geq)\b)/g, (one) =>
      one === "\\\\" ? String.fromCharCode(HIDDEN + SPECIAL.length - 1) : "\n",
    )
    .replace(/\\([~=#{}:])/g, (_, one: string) =>
      String.fromCharCode(HIDDEN + SPECIAL.indexOf(one)),
    );
const show = (text: string) =>
  text.replace(/[\ue000-\ue006]/g, (one) => SPECIAL[one.charCodeAt(0) - HIDDEN]!);

/** Shown text: its format tag gone, HTML and math as a quiz writes them. */
const plain = (text: string) =>
  maybeHtml(show(text.trim().replace(/^\[(?:html|moodle|plain|markdown)\]/i, ""))).text;

interface Option {
  right: boolean;
  /** Its share of the points, or null without one. */
  weight: number | null;
  text: string;
  feedback: string;
}

function optionsOf(answers: string): Option[] {
  return [...answers.matchAll(/([=~])([^=~]*)/g)].map(([, mark, rest]) => {
    const [said, ...feedback] = rest!.split("#");
    const weight = /^\s*%(-?\d+(?:\.\d+)?)%/.exec(said!);
    return {
      right: mark === "=",
      weight: weight ? Number(weight[1]) : null,
      text: said!.slice(weight?.[0].length ?? 0).trim(),
      feedback: feedback.join("#"),
    };
  });
}

/** "3.14:0.01" or "3..4" as a number and how far off is still right. */
function rangeOf(text: string): { value: number; tolerance: number } | null {
  const said = show(text).trim();
  const range = /^(.+?)\.\.(.+)$/.exec(said);
  if (range) {
    const low = numberOf(range[1]!);
    const high = numberOf(range[2]!);
    return low === null || high === null
      ? null
      : { value: tidy((low + high) / 2), tolerance: tidy(Math.abs(high - low) / 2) };
  }
  const [number, off = "0"] = said.split(":");
  const value = numberOf(number!);
  const tolerance = numberOf(off);
  return value === null || tolerance === null
    ? null
    : { value, tolerance: Math.abs(tolerance) };
}

function questionOf(before: string, inside: string, after: string): Read {
  const [answers = "", general = ""] = inside.split("####");
  const solution = plain(general);
  const tail = plain(after) ? plain(after) : null;
  const prompt = plain(before);
  const said = answers.trim();

  if (!said)
    return {
      fields: { kind: "short", prompt: gapless(prompt, tail), solution },
      note: t("An essay question: write the answer students compare theirs with."),
    };

  const truth = /^(T|TRUE|F|FALSE)\s*(?:#([^#]*))?(?:#([^#]*))?$/i.exec(said);
  if (truth) {
    const isTrue = /^t/i.test(truth[1]!);
    const wrong = plain(truth[2] ?? "");
    return {
      fields: {
        kind: "choice",
        prompt: gapless(prompt, tail),
        choices: [
          { text: t("True"), right: isTrue, note: isTrue ? "" : wrong },
          { text: t("False"), right: !isTrue, note: isTrue ? wrong : "" },
        ],
        solution: [plain(truth[3] ?? ""), solution].filter(Boolean).join("\n\n"),
      },
    };
  }

  if (said.startsWith("#")) {
    const rest = said.slice(1).trim();
    const several = /^[=~]/.test(rest)
      ? optionsOf(rest).filter((one) => one.right || (one.weight ?? 0) > 0)
      : [
          {
            right: true,
            weight: null,
            text: rest.split("#")[0]!,
            feedback: rest.split("#").slice(1).join("#"),
          },
        ];
    const best =
      several.find((one) => one.weight === null || one.weight >= 100) ?? several[0];
    const range = best && rangeOf(best.text);
    if (!range) throw new Unread(t("Its number can't be read."));
    return {
      fields: {
        kind: "number",
        prompt: gapless(prompt, tail),
        ...range,
        solution: [plain(best.feedback), solution].filter(Boolean).join("\n\n"),
      },
      note:
        several.length > 1
          ? t("It took more than one number. Only the best one is right here.")
          : undefined,
    };
  }

  const options = optionsOf(said);
  if (!options.length) throw new Unread(t("Its answers can't be read."));

  if (options.every((one) => one.right && one.text.includes("->"))) {
    const pairs = options.map((one) => {
      const cut = one.text.indexOf("->");
      return {
        left: plain(one.text.slice(0, cut)),
        right: plain(one.text.slice(cut + 2)),
      };
    });
    const kept = pairs.filter((pair) => pair.left);
    return {
      fields: { kind: "match", prompt: gapless(prompt, tail), pairs: kept, solution },
      note: kept.length < pairs.length ? extraRights() : undefined,
    };
  }

  if (options.every((one) => one.right)) {
    const best = options.filter((one) => one.weight === null || one.weight >= 100);
    return {
      fields: {
        ...typed(
          prompt,
          (best.length ? best : options).map((one) => plain(one.text)),
          tail,
        ),
        solution: [plain(options[0]!.feedback), solution].filter(Boolean).join("\n\n"),
      },
      note: best.length && best.length < options.length ? partly() : undefined,
    };
  }

  const one = options.some((option) => option.right);
  const right = (option: Option) => (one ? option.right : (option.weight ?? 0) > 0);
  return {
    fields: {
      kind: "choice",
      prompt: gapless(prompt, tail),
      choices: options.map((option) => ({
        text: plain(option.text),
        right: right(option),
        note: plain(option.feedback),
      })),
      solution,
    },
    note:
      one && options.some((option) => !option.right && (option.weight ?? 0) > 0)
        ? partly()
        : undefined,
  };
}

/** Answers worth part of the points. */
export const partly = () =>
  t("Answers that were partly right don't count as right here.");
/** A match with more right sides than left ones. */
export const extraRights = () => t("Extra answers without a match are left out.");

/** The questions of a GIFT file. */
export function readGift(source: string): Found {
  const found = collector();
  let where = "";
  const read = (block: string) => {
    let text = hide(block).trim();
    if (!text) return;
    let title = "";
    text = text.replace(/^::([\s\S]*?)::\s*/, (_, name: string) => {
      title = show(name).trim();
      return "";
    });
    const from = text.indexOf("{");
    const to = text.indexOf("}", from);
    const asks = plain(from < 0 ? text : text.slice(0, from)).split("\n")[0]!;
    found.add(asks || title, where, () => {
      if (from < 0) throw new Unread(t("It's a text without a question."));
      if (to < 0) throw new Unread(t("Its answers can't be read."));
      return questionOf(
        text.slice(0, from),
        text.slice(from + 1, to),
        text.slice(to + 1),
      );
    });
  };
  let block: string[] = [];
  const end = () => {
    read(block.join("\n"));
    block = [];
  };
  for (const line of source.replace(/^\ufeff/, "").split(/\r\n?|\n/)) {
    if (/^\s*\/\//.test(line)) continue;
    const category = /^\s*\$CATEGORY:\s*(.*)$/i.exec(line);
    if (category) {
      end();
      where = categoryName(category[1]!);
    } else if (line.trim()) block.push(line);
    else end();
  }
  end();
  return { questions: found.questions, left: found.left };
}

/** "$course$/top/Week 3/Regression" is "Regression". */
export function categoryName(path: string): string {
  // A slash in a name is written twice.
  const names = path.trim().split(/(?<!\/)\/(?!\/)/);
  const name = (names[names.length - 1] ?? "").replaceAll("//", "/").trim();
  return /^\$.*\$$/.test(name) || name === "top" ? "" : name;
}
