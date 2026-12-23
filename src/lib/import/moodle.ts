import { t } from "@scholarkit/i18n";
import {
  collector,
  gapFor,
  numberOf,
  typed,
  Unread,
  type Found,
  type FoundPicture,
  type Read,
} from "./found";
import { categoryName, extraRights, partly } from "./gift";
import { htmlText, maybeHtml, type PlainHtml } from "./text";

/**
 * Moodle XML, as Moodle's question bank exports it (https://docs.moodle.org/en/Moodle_XML_format):
 * a <quiz> of <question type="…"> with HTML texts, and pictures in it as base64.
 */

const children = (parent: Element, name: string) =>
  [...parent.children].filter((one) => one.tagName.toLowerCase() === name);
const child = (parent: Element | undefined, name: string) =>
  parent && children(parent, name)[0];
const words = (parent: Element | undefined, name: string) =>
  child(parent, name)?.textContent?.trim() ?? "";

/** The <text> in an element, as plain text. */
function textIn(element: Element | undefined): PlainHtml {
  const text = words(element, "text");
  const format = element?.getAttribute("format") ?? "";
  return format === "html" || !format ? htmlText(escaped(text)) : maybeHtml(text);
}
/** "a < b" without a format isn't a tag. */
const escaped = (text: string) => text.replace(/<(?![a-z/!])/gi, "&lt;");

const PICTURES: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
};

function fileOf(name: string, type: string, base64: string): File | null {
  try {
    const bytes = Uint8Array.from(atob(base64.replace(/\s+/g, "")), (one) =>
      one.charCodeAt(0),
    );
    return bytes.length ? new File([bytes], name, { type }) : null;
  } catch {
    return null;
  }
}

/** The first picture of a text that came with it, and whether others stay behind. */
function pictureOf(
  element: Element | undefined,
  { pictures }: PlainHtml,
): { picture?: FoundPicture; missing: boolean } {
  if (!element || !pictures.length) return { missing: false };
  for (const { src, alt } of pictures) {
    const inline = /^data:(image\/(?:png|jpeg|gif|webp));base64,(.*)$/s.exec(src);
    const name = decoded(src.replace(/^@@PLUGINFILE@@\//, "").replace(/\?.*$/, ""));
    const type = PICTURES[/\.([a-z]+)$/i.exec(name)?.[1]?.toLowerCase() ?? ""];
    const kept = children(element, "file").find(
      (one) =>
        `${one.getAttribute("path") ?? "/"}${one.getAttribute("name") ?? ""}`.replace(
          /^\//,
          "",
        ) === name,
    );
    const file = inline
      ? fileOf("picture", inline[1]!, inline[2]!)
      : type && kept
        ? fileOf(name, type, kept.textContent ?? "")
        : null;
    if (file)
      return {
        picture: { file, alt: alt.slice(0, 500) },
        missing: pictures.length > 1,
      };
  }
  return { missing: true };
}

const decoded = (text: string) => {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
};

const fraction = (answer: Element) => Number(answer.getAttribute("fraction") ?? 0) || 0;

/** The gaps of [[1]] and [[2]] in a text, each with the word that belongs there. */
function placed(text: string, options: string[]): string {
  if (!/\[\[\d+\]\]/.test(text)) throw new Unread(t("Its gaps can't be read."));
  return text.replace(/\[\[(\d+)\]\]/g, (_, n: string) => {
    const gap = gapFor([options[Number(n) - 1] ?? ""]);
    if (!gap) throw new Unread(t("Its gaps can't be read."));
    return gap;
  });
}

const typedNow = () =>
  t(
    "Students picked from a list. Here they type the word: check that they can know it.",
  );

/** Moodle's cloze: {1:SHORTANSWER:=right~%50%nearly} in the text. */
function cloze(text: string): { text: string; picked: boolean } {
  let picked = false;
  let gaps = 0;
  const written = text.replace(
    /\{\d*:([A-Z_]+):((?:\\.|[^}\\])*)\}/g,
    (_, kind: string, body: string) => {
      if (/^(?:MULTIRESPONSE|MR)/.test(kind))
        throw new Unread(t("It has a list to tick more than one answer in."));
      if (/^(?:MULTICHOICE|MC)/.test(kind)) picked = true;
      const right = body
        .split(/(?<!\\)~/)
        .map((one) => /^\s*(?:=|%100(?:\.0+)?%)([\s\S]*)$/.exec(one)?.[1])
        .filter((one): one is string => one !== undefined)
        .map((one) => one.split(/(?<!\\)#/)[0]!.replace(/\\(.)/g, "$1"))
        // How far off a number may be has no place in a gap.
        .map((one) => (/^(?:NUMERICAL|NM)/.test(kind) ? one.split(":")[0]! : one));
      const gap = gapFor(right);
      if (!gap) throw new Unread(t("Its gaps can't be read."));
      gaps++;
      return gap;
    },
  );
  if (!gaps) throw new Unread(t("Its gaps can't be read."));
  return { text: written, picked };
}

function questionOf(question: Element, type: string, asked: PlainHtml): Read {
  const prompt = asked.text;
  const answers = children(question, "answer");
  const base = {
    prompt,
    hint: textIn(child(question, "hint")).text.slice(0, 1000),
    solution: textIn(child(question, "generalfeedback")).text,
  };
  switch (type) {
    case "multichoice": {
      const single = words(question, "single") !== "false";
      const best = Math.max(...answers.map(fraction));
      const right = (answer: Element) =>
        fraction(answer) > 0 && (!single || fraction(answer) === best);
      return {
        fields: {
          ...base,
          kind: "choice",
          choices: answers.map((answer) => ({
            text: textIn(answer).text,
            right: right(answer),
            note: textIn(child(answer, "feedback")).text,
          })),
        },
        note: answers.some((answer) => fraction(answer) > 0 && !right(answer))
          ? partly()
          : undefined,
      };
    }
    case "truefalse":
      return {
        fields: {
          ...base,
          kind: "choice",
          choices: answers.map((answer) => ({
            text:
              words(answer, "text").toLowerCase() === "true" ? t("True") : t("False"),
            right: fraction(answer) > 0,
            note: textIn(child(answer, "feedback")).text,
          })),
        },
      };
    case "shortanswer": {
      const full = answers.filter((answer) => fraction(answer) >= 100);
      // A star takes any text: around a word it is left out, inside one it can't be kept.
      const said = full.map((answer) =>
        maybeHtml(words(answer, "text"))
          .text.replace(/^\*+|(?<!\\)\*+$/g, "")
          .trim(),
      );
      const kept = said.filter((one) => one && !/(?<!\\)\*/.test(one));
      if (!kept.length) throw new Unread(t("Its answers can't be read."));
      return {
        fields: {
          ...base,
          ...typed(
            prompt,
            kept.map((one) => one.replaceAll("\\*", "*")),
          ),
        },
        note: answers.some((one) => fraction(one) > 0 && fraction(one) < 100)
          ? partly()
          : full.some((one) => /(?<!\\)\*/.test(words(one, "text")))
            ? t("Its answers had a * for any text. Check what counts as right.")
            : undefined,
      };
    }
    case "numerical": {
      const full = answers.filter((answer) => fraction(answer) >= 100);
      const value = full[0] ? numberOf(words(full[0], "text")) : null;
      if (value === null) throw new Unread(t("Its number can't be read."));
      const units = child(question, "units");
      const unit = units
        ? children(units, "unit").find((one) => Number(words(one, "multiplier")) === 1)
        : undefined;
      return {
        fields: {
          ...base,
          kind: "number",
          value,
          tolerance: Math.abs(numberOf(words(full[0], "tolerance")) ?? 0),
          unit: words(unit, "unit_name"),
        },
        note:
          full.length > 1
            ? t("It took more than one number. Only the best one is right here.")
            : undefined,
      };
    }
    case "matching": {
      const pairs = children(question, "subquestion").map((one) => ({
        left: textIn(one).text,
        right: maybeHtml(words(child(one, "answer"), "text")).text,
      }));
      const kept = pairs.filter((pair) => pair.left);
      return {
        fields: { ...base, kind: "match", pairs: kept },
        note: kept.length < pairs.length ? extraRights() : undefined,
      };
    }
    case "ordering":
      return {
        fields: {
          ...base,
          kind: "order",
          items: [...answers]
            .sort((a, b) => fraction(a) - fraction(b))
            .map((answer) => textIn(answer).text),
        },
      };
    case "essay": {
      const answer = textIn(child(question, "graderinfo")).text;
      return {
        fields: { ...base, kind: "short", answer },
        note: answer
          ? t("An essay question: its notes for graders are the answer students see.")
          : t("An essay question: write the answer students compare theirs with."),
      };
    }
    case "gapselect":
    case "ddwtos": {
      const options = children(
        question,
        type === "ddwtos" ? "dragbox" : "selectoption",
      ).map((one) => maybeHtml(words(one, "text")).text);
      return {
        fields: { ...base, kind: "blanks", prompt: "", text: placed(prompt, options) },
        note: typedNow(),
      };
    }
    case "cloze":
    case "multianswer": {
      const { text, picked } = cloze(prompt);
      return {
        fields: { ...base, kind: "blanks", prompt: "", text },
        note: picked ? typedNow() : undefined,
      };
    }
    case "description":
      throw new Unread(t("It's a text without a question."));
    default:
      throw new Unread(
        t("Moodle's “{type}” questions have no match in Primer.", { type }),
      );
  }
}

/** The questions of a Moodle XML file, or null when it isn't one. */
export function readMoodle(source: string): Found | null {
  const file = new DOMParser().parseFromString(
    source.replace(/^\ufeff/, "").trimStart(),
    "application/xml",
  );
  const quiz = file.documentElement;
  // A broken file is parsed up to where it breaks, with the error in it.
  if (
    quiz?.tagName.toLowerCase() !== "quiz" ||
    file.getElementsByTagName("parsererror").length
  )
    return null;
  const found = collector();
  let where = "";
  for (const question of children(quiz, "question")) {
    const type = question.getAttribute("type") ?? "";
    if (type === "category") {
      where = categoryName(words(child(question, "category"), "text"));
      continue;
    }
    const text = child(question, "questiontext");
    const asked = textIn(text);
    const title = asked.text.split("\n")[0] || words(child(question, "name"), "text");
    found.add(title, where, () => {
      const read = questionOf(question, type, asked);
      const { picture, missing } = pictureOf(text, asked);
      const notes = [
        read.note,
        missing ? t("Not all its pictures came along.") : undefined,
      ].filter(Boolean);
      return { ...read, picture, note: notes.join(" ") || undefined };
    });
  }
  return { questions: found.questions, left: found.left };
}
