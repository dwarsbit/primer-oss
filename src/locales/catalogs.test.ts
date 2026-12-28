import { extract } from "@scholarkit/i18n/extract";
import { describe, expect, it } from "vitest";

describe("catalogs", () => {
  it("hold every message the code uses, and only those", () => {
    // Out of date: run `pnpm i18n` in apps/primer.
    // The editor's dialogs, the update card, the account menu, the settings and the quiz show their text too.
    const { changed } = extract({
      srcDir: [
        "src",
        "node_modules/@scholarkit/editor/src",
        "node_modules/@scholarkit/updates/src",
        "node_modules/@scholarkit/account-menu/src",
        "node_modules/@scholarkit/settings/src",
        "node_modules/@scholarkit/quiz/src",
        "node_modules/@scholarkit/automata-editor/src/parts.ts",
        "node_modules/@scholarkit/logic-editor/src/parts.ts",
        "node_modules/@scholarkit/chart-editor/src",
        "node_modules/@scholarkit/chart/src/testing/words.ts",
        "node_modules/@scholarkit/diagrams/src",
        "node_modules/@scholarkit/molecule-editor/src",
        "node_modules/@scholarkit/menu/src",
      ],
      localesDir: "src/locales",
      check: true,
    });
    expect(changed).toEqual([]);
  }, 30_000); // It reads every source file: slow on a busy CI runner.
});
