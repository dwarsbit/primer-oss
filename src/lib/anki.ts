import type { PrimerCardInput } from "@scholarkit/contracts";

/**
 * Anki's "Notes in Plain Text" export (.txt): a note a line, its fields split by a tab (or the
 * separator its `#separator:` header names), HTML when `#html:true`. The first field is the
 * front, the second the back; a note with one field is a front alone. Tags and other fields
 * are left out.
 */
export function readAnkiText(text: string): PrimerCardInput[] {
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/);
  let separator = "\t";
  let html = true;
  const cards: PrimerCardInput[] = [];
  for (const line of lines) {
    const header = /^#([a-z ]+):(.*)$/i.exec(line);
    if (header) {
      const [key, value] = [header[1].trim().toLowerCase(), header[2].trim()];
      if (key === "separator") separator = SEPARATORS[value.toLowerCase()] ?? value;
      if (key === "html") html = value.toLowerCase() === "true";
      continue;
    }
    if (!line.trim()) continue;
    const fields = splitFields(line, separator).map((field) =>
      html ? plainText(field) : field.trim(),
    );
    const [front = "", back = ""] = fields;
    if (!front) continue;
    cards.push({
      front: front.slice(0, 4000),
      back: back.slice(0, 8000),
      source: { kind: "anki", label: "", quote: "", link: null },
    });
  }
  return cards;
}

const SEPARATORS: Record<string, string> = {
  tab: "\t",
  comma: ",",
  semicolon: ";",
  pipe: "|",
  space: " ",
  colon: ":",
};

/** A line's fields: a field in double quotes may hold the separator, and "" for a quote. */
function splitFields(line: string, separator: string): string[] {
  const fields: string[] = [];
  let at = 0;
  while (at <= line.length) {
    if (line[at] === '"') {
      let value = "";
      let n = at + 1;
      for (; n < line.length; n++) {
        if (line[n] === '"' && line[n + 1] === '"') {
          value += '"';
          n++;
        } else if (line[n] === '"') break;
        else value += line[n];
      }
      fields.push(value);
      at = line.indexOf(separator, n);
      if (at < 0) break;
      at += separator.length;
    } else {
      const end = line.indexOf(separator, at);
      fields.push(end < 0 ? line.slice(at) : line.slice(at, end));
      if (end < 0) break;
      at = end + separator.length;
    }
  }
  return fields;
}

/** HTML as plain text: line breaks kept, tags gone, entities read, cloze marks undone. */
export function plainText(html: string): string {
  const text = html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(div|p|li)>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    // {{c1::answer::hint}} → answer
    .replace(/\{\{c\d+::(.*?)(?:::[^}]*)?\}\}/g, "$1");
  return text
    .split("\n")
    .map((line) => line.trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
