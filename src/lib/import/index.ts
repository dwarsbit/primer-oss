import { t } from "@scholarkit/i18n";
import type { Found } from "./found";
import { readGift } from "./gift";
import { readMoodle } from "./moodle";

/** The largest file to import: Moodle XML holds its pictures. */
export const IMPORT_MOST_MB = 30;

/** The questions in a file from another tool: Moodle XML by its first tag, else GIFT. */
export function readImport(source: string): Found {
  if (/^\ufeff?\s*</.test(source) && !/^\ufeff?\s*<(?:p|b|i|br|div)\b/i.test(source)) {
    const found = readMoodle(source);
    if (!found)
      throw new Error(
        t("This isn't a Moodle XML file. In Moodle, export the questions again."),
      );
    return found;
  }
  // Bytes of a zip or a document say nothing in GIFT.
  if (source.includes("\0") || source.startsWith("PK"))
    throw new Error(
      t("This file isn't text. Export your questions as GIFT or Moodle XML."),
    );
  return readGift(source);
}
