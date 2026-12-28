// @vitest-environment happy-dom
import type { AskedWork, DiagramEvidence } from "@scholarkit/contracts";
import { ContextMenuHost } from "@scholarkit/menu";
import { act, useState } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { emptyWork, workOf, type WorkedDraft } from "./answers";
import { arrowWords, DiagramFound } from "./diagram-words";
import { DiagramWork } from "./diagrams";

const at = (x: number, y: number) => ({ x, y, w: 120, h: 46 });
const question: Extract<AskedWork, { kind: "diagram" }> = {
  kind: "diagram",
  boxes: [
    { id: "a", text: "Pituitary gland", at: at(0, 0) },
    { id: "b", text: "Adrenal cortex", at: at(300, 0) },
  ],
  words: ["inhibits", "stimulates"],
  way: true,
};
const toPick = {
  ...question,
  boxes: question.boxes.map((one) => ({ ...one, at: null })),
};

let clear = () => {};
afterEach(() => clear());

async function show(element: React.ReactNode) {
  const place = document.createElement("div");
  document.body.append(place);
  const root = createRoot(place);
  await act(async () =>
    root.render(
      <>
        {element}
        <ContextMenuHost />
      </>,
    ),
  );
  clear = () => {
    act(() => root.unmount());
    place.remove();
  };
  return place;
}

const button = (name: string) =>
  [...document.querySelectorAll<HTMLElement>("button")].find(
    (one) => (one.getAttribute("aria-label") ?? one.textContent)?.trim() === name,
  )!;
/** A choice in the menu that is open. */
const choose = (name: string) =>
  act(async () =>
    [...document.querySelectorAll<HTMLElement>("[role^=menuitem]")]
      .find((one) => one.textContent?.trim() === name)!
      .click(),
  );
const click = (name: string) => act(async () => button(name).click());

function Try({
  asked,
  onDraft,
}: {
  asked: typeof question;
  onDraft: (draft: WorkedDraft) => void;
}) {
  const [draft, setDraft] = useState(emptyWork(asked));
  if (draft.kind !== "diagram") return null;
  return (
    <DiagramWork
      question={asked}
      draft={draft}
      onChange={(next) => {
        setDraft(next);
        onDraft(next);
      }}
    />
  );
}

describe("a diagram to draw", () => {
  it("gets an arrow by clicking two boxes, and a word for it", async () => {
    let last = emptyWork(question);
    expect(workOf(last)).toBeNull();
    const place = await show(
      <Try asked={question} onDraft={(draft) => (last = draft)} />,
    );
    await click("Pituitary gland");
    expect(place.textContent).toContain("Now click the box it goes to.");
    await click("Adrenal cortex");
    await click("Arrow from Pituitary gland to Adrenal cortex");
    await choose("stimulates");
    expect(workOf(last)).toMatchObject({
      kind: "diagram",
      arrows: [{ from: "a", to: "b", word: "stimulates" }],
    });
    await click("Undo");
    await click("Undo");
    expect(last).toMatchObject({ arrows: [] });
  });

  it("can be made in the list, which puts the boxes on the sheet", async () => {
    let last = emptyWork(toPick);
    const place = await show(
      <Try asked={toPick} onDraft={(draft) => (last = draft)} />,
    );
    expect(place.querySelectorAll(".sk-quiz-box")).toHaveLength(0);
    await click("List");
    await click("From box: From box");
    await choose("Adrenal cortex");
    await click("To box: To box");
    await choose("Pituitary gland");
    expect(last).toMatchObject({ arrows: [{ from: "b", to: "a", word: "" }] });
    expect(place.querySelectorAll(".sk-quiz-box")).toHaveLength(2);
  });

  it("loses its arrows with a box that is taken off the sheet", async () => {
    let last = emptyWork(toPick);
    await show(<Try asked={toPick} onDraft={(draft) => (last = draft)} />);
    await click("Pituitary gland");
    await click("Adrenal cortex");
    const [first, second] = document.querySelectorAll<HTMLElement>(".sk-quiz-box");
    await act(async () => first!.click());
    await act(async () => second!.click());
    expect(last).toMatchObject({ arrows: [{ from: "a", to: "b" }] });
    await act(async () => first!.click());
    await click("Remove");
    expect(last).toMatchObject({ boxes: [{ id: "b" }], arrows: [] });
  });
});

describe("how a diagram went", () => {
  const evidence: DiagramEvidence = {
    is: "diagram",
    arrows: ["right", "right", "word", "way"],
    of: 5,
    missing: 1,
    wrongBoxes: [],
    missingBoxes: 0,
  };
  it("is counted, and the arrows are named for a screen reader", async () => {
    const place = await show(<DiagramFound found={evidence} />);
    expect(place.textContent).toBe(
      "2 of 5 arrows are right. 1 goes the right way, but does something else there. 1 points the other way. 1 arrow is missing.",
    );
    expect(arrowWords("inhibits", "A", "B", true)).toBe("Arrow from A to B: inhibits");
    expect(arrowWords("", "A", "B", false)).toBe("Line between A and B");
  });

  it("needs no count when all is right", async () => {
    const place = await show(
      <DiagramFound found={{ ...evidence, arrows: ["right"], of: 1, missing: 0 }} />,
    );
    expect(place.querySelector("p")).toBeNull();
  });
});
