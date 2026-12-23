/**
 * Text from elsewhere as a quiz writes it: plain text with math between $…$. Moodle keeps HTML,
 * Cursive Markdown.
 */

/** Math in the forms Moodle's filters take, as $…$ on one line. */
export const quizMath = (text: string) =>
  text
    .replace(/\\\(([\s\S]+?)\\\)/g, (_, latex: string) => inline(latex))
    .replace(/\\\[([\s\S]+?)\\\]/g, (_, latex: string) => inline(latex))
    .replace(/\$\$([\s\S]+?)\$\$/g, (_, latex: string) => inline(latex));

const inline = (latex: string) => `$${latex.replace(/\s+/g, " ").trim()}$`;

const tidyLines = (text: string) =>
  text
    .replace(/[ \t\u00a0]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

const BLOCKS = new Set(
  "ADDRESS ARTICLE BLOCKQUOTE DD DIV DL DT FIGCAPTION FIGURE H1 H2 H3 H4 H5 H6 OL P PRE SECTION TABLE TR UL".split(
    " ",
  ),
);
/** The ones that keep an empty line around them. */
const PARAGRAPHS = new Set("BLOCKQUOTE H1 H2 H3 H4 H5 H6 P PRE TABLE".split(" "));

const RAISED = "⁰¹²³⁴⁵⁶⁷⁸⁹";
const LOWERED = "₀₁₂₃₄₅₆₇₈₉";
/** x<sup>2</sup> as x², and what has no small letters as x^(n+1). */
function small(text: string, digits: string, mark: string) {
  const inner = text.trim();
  if (!inner) return "";
  if (/^\d+$/.test(inner)) return [...inner].map((one) => digits[Number(one)]).join("");
  return inner.length === 1 ? mark + inner : `${mark}(${inner})`;
}

export interface PlainHtml {
  text: string;
  /** The pictures in it, in order. */
  pictures: Array<{ src: string; alt: string }>;
}

/** HTML as plain text. Parsed as a document that never shows: nothing in it runs or loads. */
export function htmlText(html: string): PlainHtml {
  const pictures: PlainHtml["pictures"] = [];
  const read = (node: Node): string => {
    if (node.nodeType === 3) return (node.textContent ?? "").replace(/\s+/g, " ");
    if (node.nodeType !== 1) return "";
    const element = node as Element;
    const name = element.tagName.toUpperCase();
    if (name === "SCRIPT" || name === "STYLE" || name === "TEMPLATE") return "";
    if (name === "BR") return "\n";
    if (name === "IMG") {
      pictures.push({
        src: element.getAttribute("src") ?? "",
        alt: element.getAttribute("alt")?.trim() ?? "",
      });
      return " ";
    }
    if (name === "PRE") return `\n\n${element.textContent ?? ""}\n\n`;
    const inner = [...element.childNodes].map(read).join("");
    if (name === "SUP") return small(inner, RAISED, "^");
    if (name === "SUB") return small(inner, LOWERED, "_");
    if (name === "LI") return `\n- ${inner.trim()}`;
    if (name === "TD" || name === "TH")
      return element.nextElementSibling ? `${inner.trim()} | ` : inner.trim();
    if (PARAGRAPHS.has(name)) return `\n\n${inner}\n\n`;
    return BLOCKS.has(name) ? `\n${inner}\n` : inner;
  };
  const body = new DOMParser().parseFromString(
    `<!doctype html><body>${html}`,
    "text/html",
  ).body;
  return { text: tidyLines(quizMath(read(body))), pictures };
}

/** Text that may hold HTML, as Moodle's own format does. */
export const maybeHtml = (text: string): PlainHtml =>
  /<\/?[a-z][^>]*>|&(?:[a-z]+|#\d+);/i.test(text)
    ? htmlText(text.replace(/\n/g, "<br>"))
    : { text: tidyLines(quizMath(text)), pictures: [] };

/** Markdown as Cursive writes it, as plain text. */
export function markdownText(markdown: string): PlainHtml {
  const pictures: PlainHtml["pictures"] = [];
  const plain = (text: string) =>
    text
      .replace(/!\[([^\]]*)\]\(([^)]*)\)/g, (_, alt: string, src: string) => {
        pictures.push({ src, alt });
        return "";
      })
      .replace(/^(?:`{3,}|~{3,}).*$/gm, "")
      .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
      .replace(/^\s*#{1,6}\s+/gm, "")
      .replace(/^\s*>\s?/gm, "")
      .replace(/`([^`\n]+)`/g, "$1")
      .replace(/(\*\*|~~|==)(?=\S)([\s\S]*?\S)\1/g, "$2")
      .replace(/(?<![\w*])\*(?=\S)([^*\n]*?\S)\*(?![\w*])/g, "$1")
      .replace(/(?<![\w_])_(?=[^\s_])([^_\n]*?[^\s_])_(?![\w_])/g, "$1")
      .replace(/\\([\\`*_{}[\]()#+\-.!|~=<>])/g, "$1");
  // Math stays as it is: its stars and underscores mean something else.
  const text = quizMath(markdown)
    .split(/(\$(?!\s)[^$\n]+?(?<!\s)\$)/)
    .map((part, n) => (n % 2 ? part : plain(part)))
    .join("");
  return { text: tidyLines(text), pictures };
}
