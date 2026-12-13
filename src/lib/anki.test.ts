import { describe, expect, it } from "vitest";
import { plainText, readAnkiText } from "./anki";

describe("Anki import", () => {
  it("reads notes in plain text with their headers", () => {
    const text = [
      "﻿#separator:tab",
      "#html:true",
      "#tags column:3",
      "Mitochondria\tThe cell's <b>power plant</b><br>makes ATP\tbiology",
      '"A ""quoted"" front"\tback',
      "",
      "Front only",
    ].join("\n");
    expect(readAnkiText(text).map(({ front, back }) => ({ front, back }))).toEqual([
      { front: "Mitochondria", back: "The cell's power plant\nmakes ATP" },
      { front: 'A "quoted" front', back: "back" },
      { front: "Front only", back: "" },
    ]);
  });

  it("follows another separator and plain text", () => {
    const cards = readAnkiText(
      "#separator:Semicolon\n#html:false\nder Hund;the <dog>\n",
    );
    expect(cards).toEqual([
      {
        front: "der Hund",
        back: "the <dog>",
        source: { kind: "anki", label: "", quote: "", link: null },
      },
    ]);
  });

  it("undoes cloze marks and entities", () => {
    expect(plainText("{{c1::Paris::capital}} is in France &amp; &lt;EU&gt;")).toBe(
      "Paris is in France & <EU>",
    );
  });
});
