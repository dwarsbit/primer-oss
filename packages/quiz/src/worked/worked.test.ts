import { describe, expect, it } from "vitest";
import type { AskedWork, DrawnAutomaton } from "@scholarkit/contracts";
import { emptyWork, fitsCard, workOf } from "./answers";
import { docOf, drawnOf, goingTo, pathLooks, statesIn } from "./drawn";

const drawn: DrawnAutomaton = {
  states: [
    { id: "a", name: "q0", x: 0, y: 0, accept: false },
    { id: "b", name: "q1", x: 150, y: 0, accept: true },
  ],
  start: "a",
  transitions: [
    { from: "a", to: "a", read: "0" },
    { from: "a", to: "b", read: "1" },
  ],
};
const words = { symbols: ["0", "1"], given: null, follows: null };

describe("the work someone hands in", () => {
  it("is nothing while nothing is made", () => {
    const asked: AskedWork[] = [
      { kind: "automaton", ...words, deterministic: false, fewest: false },
      { kind: "language", ...words, form: "expression", least: 0 },
      { kind: "proof", premises: ["P"], conclusion: "P", off: [] },
      { kind: "symbols", letters: [] },
    ];
    for (const one of asked) expect(workOf(emptyWork(one))).toBeNull();
  });

  it("leaves out empty lines at the end of a proof", () => {
    const line = (text: string) => ({ depth: 0, text, rule: "", cites: "" });
    const work = workOf({
      kind: "proof",
      lines: [line("P"), line(""), line("Q"), line(""), line("")],
    } as unknown as Parameters<typeof workOf>[0]);
    expect(work).toMatchObject({ lines: [{ text: "P" }, { text: "" }, { text: "Q" }] });
  });

  it("fits on a card only as words", () => {
    const language = { kind: "language", ...words, form: "expression", least: 0 };
    expect(fitsCard(language as AskedWork)).toBe(true);
    expect(fitsCard({ ...language, follows: "q1" } as AskedWork)).toBe(false);
    expect(
      fitsCard({
        ...language,
        given: { as: "drawing", automaton: drawn },
      } as AskedWork),
    ).toBe(false);
    expect(fitsCard({ kind: "automaton" })).toBe(false);
    expect(fitsCard({ kind: "choice" })).toBe(true);
    expect(fitsCard({ kind: "label" })).toBe(false);
  });
});

describe("a drawn automaton", () => {
  it("comes back from the editor as it was", () => {
    expect(drawnOf(docOf(drawn))).toEqual(drawn);
  });

  it("reads the states in a cell, by name or number", () => {
    const { states } = docOf(drawn);
    expect(statesIn("q1", states)).toEqual(["b"]);
    expect(statesIn("0, Q1 1", states)).toEqual(["a", "b"]);
    expect(statesIn("", states)).toEqual([]);
    expect(statesIn("q7", states)).toBeNull();
  });

  it("changes where a state goes on one symbol", () => {
    const next = goingTo(docOf(drawn), "a", "1", ["a", "b"]);
    expect(next.transitions).toEqual([
      { from: "a", to: "a", read: "0" },
      { from: "a", to: "a", read: "1" },
      { from: "a", to: "b", read: "1" },
    ]);
  });

  it("points at the way a word went", () => {
    const { on, hot } = pathLooks(docOf(drawn), ["q0", "q0", "{q0, q1}"]);
    expect([...on].sort()).toEqual(["a", "b"]);
    expect(hot.size).toBe(2);
    expect(pathLooks(docOf(drawn), ["q0", "∅"]).on.size).toBe(0);
  });
});
