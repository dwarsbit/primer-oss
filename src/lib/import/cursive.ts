import {
  readBlanks,
  readExercise,
  readOrder,
  readQuiz,
} from "@scholarkit/editor/tutorial/blocks";
import { t } from "@scholarkit/i18n";
import { collector, Unread, type Found, type Read } from "./found";
import { markdownText } from "./text";

/**
 * The question blocks in Cursive's pages: quizzes, blanks, items to order and exercises
 * (packages/editor/src/tutorial/blocks.ts), whose Markdown becomes a quiz's plain text.
 */

const FENCE = /^(`{3,})(quiz|blanks|order|exercise)[ \t]*\n([\s\S]*?)\n?\1[ \t]*$/gm;

/** A page's title: its front matter's, else its file name. */
export const pageTitle = (path: string, source: string) =>
  /^---\r?\n(?:[\s\S]*?\n)?title:[ \t]*(["']?)(.+?)\1[ \t]*\r?\n[\s\S]*?^---/m
    .exec(source.startsWith("---") ? source : "")?.[2]
    ?.trim() || path.replace(/^.*\//, "").replace(/\.md$/i, "");

function questionOf(kind: string, yaml: string): { title: string; read: () => Read } {
  let pictures = 0;
  const plain = (markdown: string) => {
    const read = markdownText(markdown);
    pictures += read.pictures.length;
    return read.text;
  };
  const without = (fields: Read["fields"]): Read => ({
    fields,
    note: pictures
      ? t("Pictures stay in Cursive. Add them to the question here.")
      : undefined,
  });
  const broken = {
    title: "",
    read: () => {
      throw new Unread(t("Its block can't be read."));
    },
  };
  switch (kind) {
    case "quiz": {
      const quiz = readQuiz(yaml);
      if (!quiz) return broken;
      const prompt = plain(quiz.question);
      return {
        title: prompt,
        read: () =>
          without({
            kind: "choice",
            prompt,
            choices: quiz.options.map((option, n) => ({
              text: plain(option),
              right: quiz.answer.includes(n + 1),
              note: "",
            })),
            solution: plain(quiz.explanation),
          }),
      };
    }
    case "blanks": {
      const blanks = readBlanks(yaml);
      if (!blanks) return broken;
      const text = plain(blanks.text);
      return { title: text, read: () => without({ kind: "blanks", text }) };
    }
    case "order": {
      const order = readOrder(yaml);
      if (!order) return broken;
      const prompt = plain(order.prompt);
      return {
        title: prompt,
        read: () =>
          without({
            kind: "order",
            // Cursive shows its own line when a block has none.
            prompt: prompt || t("Put these in the right order."),
            items: order.items.map(plain),
          }),
      };
    }
    default: {
      const exercise = readExercise(yaml);
      if (!exercise) return broken;
      const prompt = plain(exercise.prompt);
      return {
        title: prompt,
        read: () =>
          without({
            kind: "short",
            prompt,
            hint: plain(exercise.hint),
            answer: plain(exercise.answer),
          }),
      };
    }
  }
}

/** The questions in a Cursive project's pages, in the order of the pages. */
export function readCursive(pages: Record<string, string>): Found {
  const found = collector();
  for (const [path, source] of Object.entries(pages).sort(([a], [b]) =>
    a.localeCompare(b, undefined, { numeric: true }),
  )) {
    const where = pageTitle(path, source);
    for (const [, , kind, yaml] of source.matchAll(FENCE)) {
      const { title, read } = questionOf(kind!, yaml!);
      found.add(title.split("\n")[0] || where, where, read);
    }
  }
  return { questions: found.questions, left: found.left };
}
