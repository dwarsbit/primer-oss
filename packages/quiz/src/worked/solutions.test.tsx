// @vitest-environment happy-dom
import type { AskedWork, SolutionEvidence, WorkedFound } from "@scholarkit/contracts";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { workOf } from "./answers";
import { isOpen, SolutionFound, solutionPrompt, wrongLine } from "./solution-words";
import { solutionKeys, SolutionWork } from "./solutions";

const question: Extract<AskedWork, { kind: "solution" }> = {
  kind: "solution",
  goal: "solve",
  name: "x",
  from: "x^2-6x+5=0",
  steps: true,
  follows: null,
  uses: null,
};
const evidence: SolutionEvidence = {
  is: "solution",
  lines: [
    { is: "right", rounded: false },
    { is: "loses", value: "x=1", slip: "other-root", from: 0 },
    { is: "right", rounded: false },
  ],
  reached: false,
  unfinished: false,
  found: { right: 1, of: 2 },
  noConstant: false,
  shown: true,
};
const found: WorkedFound = { followed: false, evidence };

let clear = () => {};
afterEach(() => clear());

async function show(element: React.ReactNode) {
  const place = document.createElement("div");
  document.body.append(place);
  const root = createRoot(place);
  await act(async () => root.render(element));
  clear = () => {
    act(() => root.unmount());
    place.remove();
  };
  return place;
}

describe("a worked solution", () => {
  it("says what to do when it comes without words", () => {
    expect(solutionPrompt(question)).toBe("Solve for $x$.");
    expect(solutionPrompt({ ...question, name: "" })).toBe(
      "Find the values that fit every equation.",
    );
  });

  it("is handed in without the empty lines at its end, and not when nothing is written", () => {
    expect(workOf({ kind: "solution", lines: ["", " "] })).toBeNull();
    expect(workOf({ kind: "solution", lines: ["(x-3)^2=4", "", "x=1", ""] })).toEqual({
      kind: "solution",
      lines: ["(x-3)^2=4", "", "x=1"],
    });
  });

  it("shows what is wrong under the line itself", async () => {
    const place = await show(
      <SolutionWork
        question={question}
        draft={{ kind: "solution", lines: ["(x-3)^2=4", "x-3=2", "x=5", ""] }}
        onChange={() => {}}
        disabled
        found={found}
      />,
    );
    const lines = [...place.querySelectorAll("li")];
    expect(lines.map((line) => line.dataset.mark)).toEqual([
      undefined,
      "right",
      "wrong",
      "right",
    ]);
    expect(lines[2]!.textContent).toContain("This line loses an answer.");
    expect(lines[2]!.textContent).toContain(
      "What is squared can also be below 0, so there are two answers.",
    );
    expect(wrongLine(found)).toBe(3);
  });

  it("counts the steps and the answers", async () => {
    const place = await show(<SolutionFound found={evidence} />);
    expect(place.textContent).toBe(
      "2 of 3 steps are right. You found 1 of the 2 answers.",
    );
  });

  it("is open only when no line is wrong", () => {
    expect(isOpen({ ...evidence, reached: null })).toBe(false);
    expect(isOpen({ ...evidence, reached: null, lines: [{ is: "unknown" }] })).toBe(
      true,
    );
  });

  it("has keys for what the formula has", () => {
    const names = (from: string) => solutionKeys(from).map(({ name }) => name);
    expect(names("x^2=4")).not.toContain("Matrix");
    expect(names("\\begin{pmatrix}1&2\\end{pmatrix}")).toContain("Matrix");
    expect(names("2x\\leq 4")).toContain("At most");
    expect(names("\\left(x\\right)=4")).not.toContain("At most");
  });
});
