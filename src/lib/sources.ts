import * as Y from "yjs";
import type { PrimerCardInput } from "@scholarkit/contracts";
import type { Course } from "@scholarkit/degree/year";
import { readPages } from "@scholarkit/editor/lib/project-doc";
import { connectToServer, type Connect } from "@scholarkit/editor/lib/sync";
import { readFlashcards } from "@scholarkit/editor/tutorial/blocks";
import { t } from "@scholarkit/i18n";

/**
 * Where cards come from besides writing them: the flashcard blocks in a course's lecture notes
 * (Cursive), and the highlights in its readings (Binder). Each project is opened over the same
 * live sync the apps use, read once, and closed.
 */

/** A project's files, by path, as they are now. */
export async function readProject(
  id: string,
  connect: Connect = connectToServer,
): Promise<Record<string, string>> {
  const doc = new Y.Doc();
  try {
    const connection = await connect(id, doc);
    connection.close();
    return readPages(doc);
  } finally {
    doc.destroy();
  }
}

/** A card found in material, with where it is, before it is kept. */
export interface FoundCard {
  /** Unique in what was found: picks and keys go by it. */
  key: string;
  card: PrimerCardInput;
  /** Where it is: "Lecture 5.md", "Field 2018". */
  where: string;
}

const FENCE = /^(`{3,})flashcards[ \t]*\n([\s\S]*?)\n\1[ \t]*$/gm;

/** A page's title: its file name without the folder and `.md`. */
const titleOf = (path: string) => path.replace(/^.*\//, "").replace(/\.md$/i, "");

/** The flashcard blocks of a Cursive project's pages, each card with its page. */
export function flashcardsIn(
  project: string,
  pages: Record<string, string>,
  topicOf: (page: string) => string | null = () => null,
): FoundCard[] {
  const found: FoundCard[] = [];
  for (const [path, source] of Object.entries(pages).sort(([a], [b]) =>
    a.localeCompare(b, undefined, { numeric: true }),
  )) {
    if (!path.toLowerCase().endsWith(".md")) continue;
    let block = 0;
    for (const match of source.matchAll(FENCE)) {
      const cards = readFlashcards(match[2])?.cards ?? [];
      cards.forEach((card, n) => {
        if (!card.front.trim()) return;
        found.push({
          key: `${path}#${block}.${n}`,
          where: titleOf(path),
          card: {
            front: card.front.trim(),
            back: card.back.trim(),
            topic: topicOf(path),
            source: {
              kind: "cursive",
              label: t("Your notes: {page}", { page: titleOf(path) }),
              quote: "",
              link: { app: "cursive", project, file: path, page: null },
            },
          },
        });
      });
      block++;
    }
  }
  return found;
}

/** One highlight of a Binder item, as its highlights file keeps it. */
export interface Highlight {
  id: string;
  category: string;
  /** "p. 4", "ch. 2", "t. 03:44", or empty. */
  place: string;
  text: string;
  topics: string[];
}

const LINE =
  /^- \*\*([^*]+)\*\*(?: · ((?:p|ch|t)\. [^·]+?))? · “(.*)”((?: · \[\[[^\]]+\]\])*) \^([A-Za-z0-9]+)\s*$/;

/** The highlights of an item's highlights file, in the order they were made. */
export function readHighlights(source: string): Highlight[] {
  const found: Highlight[] = [];
  for (const line of source.split("\n")) {
    const match = LINE.exec(line.trim());
    if (!match) continue;
    found.push({
      category: match[1].trim(),
      place: match[2]?.trim() ?? "",
      text: match[3].trim(),
      topics: [...match[4].matchAll(/\[\[([^\]]+)\]\]/g)].map((one) =>
        one[1].replace(/\.md$/i, "").replace(/^.*\//, ""),
      ),
      id: match[5],
    });
  }
  return found;
}

/** The highlights file of an item: `items/Field 2018.md` → `items/Field 2018.highlights.md`. */
export const highlightsPath = (item: string) =>
  item.replace(/\.md$/i, "") + ".highlights.md";

/**
 * A highlight as a card to finish: the highlighted words on the back, and a front that asks for
 * them, which the person rewrites before keeping it.
 */
export function highlightCard(
  highlight: Highlight,
  item: { binder: string; path: string; title: string },
  topic: string | null,
): FoundCard {
  const page = /^p\. (\d+)$/.exec(highlight.place)?.[1];
  return {
    key: `${item.binder}/${item.path}^${highlight.id}`,
    where: item.title,
    card: {
      front: frontFor(highlight),
      back: highlight.text,
      topic,
      source: {
        kind: "binder",
        label: [item.title, highlight.place].filter(Boolean).join(", "),
        quote: highlight.text,
        link: {
          app: "binder",
          project: item.binder,
          file: item.path,
          page: page ? Number(page) : null,
        },
      },
    },
  };
}

/** A first front for a highlight: the term of a definition, else a question by its category. */
function frontFor(highlight: Highlight): string {
  const term = /^(.{2,60}?)(?::| is | are | means )/.exec(highlight.text)?.[1];
  if (highlight.category.toLowerCase() === "definition" && term) return term.trim();
  switch (highlight.category.toLowerCase()) {
    case "claim":
      return t("What does the reading claim here?");
    case "method":
      return t("How was it done?");
    case "finding":
      return t("What did they find?");
    default:
      return t("What does this passage say?");
  }
}

/** The readings of a course that are in Binder, each with its tracker title. */
export function readingsOf(course: Course) {
  return course.items.flatMap((item) =>
    item.kind === "reading" && item.binder
      ? [{ binder: item.binder.binder, path: item.binder.path, title: item.title }]
      : [],
  );
}

/** The Cursive project with a course's lecture notes, if it has one. */
export const notesOf = (course: Course) => course.notes ?? null;

/**
 * The topic a notes page is on: the topic taught in the lecture whose notes page it is, when
 * exactly one is.
 */
export function topicForPage(course: Course, path: string): string | null {
  const lecture = course.items.find(
    (item) => item.kind === "lecture" && item.page?.path === path,
  );
  if (!lecture) return null;
  const number = /(\d+)\s*$/.exec(lecture.title)?.[1];
  const taught = course.topics.filter(
    (topic) =>
      topic.lecture.trim() &&
      (topic.lecture.trim() === number || topic.lecture.trim() === lecture.title),
  );
  return taught.length === 1 ? taught[0].title : null;
}
