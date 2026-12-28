// @vitest-environment happy-dom
import { testLook, type AskedWork } from "@scholarkit/contracts";
import { ContextMenuHost } from "@scholarkit/menu";
import { act, useState } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { emptyWork, workOf, type DraftOf } from "./answers";
import { TestShown, TestWork } from "./testing";
import { Evidence, testWords, workPrompt } from "./words";

const cells = (text: string) => text.split(" ");
const question: Extract<AskedWork, { kind: "test" }> = {
  kind: "test",
  columns: [
    { name: "Runner", type: "number", cells: cells("1 2 3 4 5 6") },
    { name: "Old", type: "number", cells: cells("23.0 25.1 26.7 27.6 24.7 29.3") },
    { name: "New", type: "number", cells: cells("22.8 25.0 26.6 27.4 24.1 28.5") },
  ],
  task: null,
};
const right = testLook.parse({ sort: "moments", first: 1, second: 2, same: true });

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

const click = async (text: string) => {
  const found = [...document.querySelectorAll<HTMLElement>("button, [role^=menuitem]")];
  const one = found.find((own) => own.textContent?.includes(text));
  if (!one) throw new Error(`No ${text}`);
  await act(async () => one.click());
};

describe("choosing a test", () => {
  it("suggests nothing, and has an answer once everything is chosen", async () => {
    let now = emptyWork(question) as DraftOf<"test">;
    expect(workOf(now)).toBeNull();
    const Own = () => {
      const [draft, setDraft] = useState(now);
      now = draft;
      return (
        <>
          <TestWork
            question={question}
            draft={draft}
            onChange={(next) => setDraft(next as DraftOf<"test">)}
          />
          <ContextMenuHost />
        </>
      );
    };
    const place = await show(<Own />);
    expect(place.textContent).toContain("The result shows when your test is right.");
    await click("Compare moments");
    await click("First moment");
    await click("Old");
    await click("Second moment");
    await click("New");
    expect(workOf(now)).toBeNull();
    await click("Who or what was measured");
    await click("The same ones each time");
    expect(workOf(now)).toEqual({ kind: "test", look: right });
    expect(place.querySelectorAll("td[data-used]")).toHaveLength(12);
  });

  it("says why a test for separate groups doesn't fit", async () => {
    const place = await show(
      <Evidence
        question={question}
        found={{
          is: "test",
          points: [
            { what: "sort", right: true, given: "moments" },
            { what: "columns", right: true, given: "" },
            { what: "same", right: false, given: "different" },
          ],
        }}
      />,
    );
    expect(place.textContent).toContain("2 of 3 are right.");
    expect(place.textContent).toContain("Look for a test that compares pairs.");
  });

  it("shows what a right test says", async () => {
    const place = await show(<TestShown columns={question.columns} look={right} />);
    expect(place.textContent).toMatch(/Paired t-test/);
    expect(testWords(question.columns, right)).toBe(
      "Compare Old with New, as pairs of the same ones.",
    );
  });

  it("asks a drill's question without naming the test", () => {
    const task = {
      sort: "moments",
      first: "Old",
      second: "New",
      ranks: false,
    } as const;
    expect(workPrompt({ ...question, task })).toBe(
      "Did anything change between Old and New? Set up the test that answers this.",
    );
  });
});
