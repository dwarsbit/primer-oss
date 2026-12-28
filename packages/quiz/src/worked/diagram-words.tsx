import type { ArrowMark, DiagramEvidence } from "@scholarkit/contracts";
import { t, tn } from "@scholarkit/i18n";

/** An arrow in words, for who can't see it. */
export function arrowWords(word: string, from: string, to: string, way: boolean) {
  if (!way)
    return word
      ? t("Line between {from} and {to}: {word}", { from, to, word })
      : t("Line between {from} and {to}", { from, to });
  return word
    ? t("Arrow from {from} to {to}: {word}", { from, to, word })
    : t("Arrow from {from} to {to}", { from, to });
}

/** How the arrows went. The drawing and the list show which ones. */
export function DiagramFound({ found }: { found: DiagramEvidence }) {
  const count = (mark: ArrowMark) => found.arrows.filter((one) => one === mark).length;
  const [right, word, way, extra] = [
    count("right"),
    count("word"),
    count("way"),
    count("extra"),
  ];
  const says = [
    tn(
      right,
      "{count} of {all} arrows is right.",
      "{count} of {all} arrows are right.",
      {
        all: found.of,
      },
    ),
    word &&
      tn(
        word,
        "{count} goes the right way, but does something else there.",
        "{count} go the right way, but do something else there.",
      ),
    way && tn(way, "{count} points the other way.", "{count} point the other way."),
    extra && tn(extra, "{count} arrow doesn’t belong.", "{count} arrows don’t belong."),
    found.missing &&
      tn(found.missing, "{count} arrow is missing.", "{count} arrows are missing."),
    found.wrongBoxes.length &&
      tn(
        found.wrongBoxes.length,
        "{count} box doesn’t belong.",
        "{count} boxes don’t belong.",
      ),
    found.missingBoxes &&
      tn(found.missingBoxes, "{count} box is missing.", "{count} boxes are missing."),
  ].filter(Boolean);
  // All right needs no count.
  return says.length === 1 && right === found.of ? null : <p>{says.join(" ")}</p>;
}
