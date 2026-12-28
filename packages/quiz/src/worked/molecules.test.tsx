// @vitest-environment happy-dom
import type { AskedWork, DrawnMolecule } from "@scholarkit/contracts";
import { newDrawing, smallOf } from "@scholarkit/molecule";
import { fromSmiles } from "@scholarkit/molecule-editor";
import { act, useState } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { emptyWork, workOf, type WorkedDraft } from "./answers";
import { MechanismWork, MoleculeWork, StereoWork } from "./molecules";
import { Evidence, workPrompt } from "./words";

const picture = (smiles: string): DrawnMolecule => smallOf(fromSmiles(smiles)!);
const nothing = smallOf(newDrawing(""));

/** Ethanol and an arrow after it. */
const given: DrawnMolecule = {
  ...picture("CCO"),
  arrows: [
    {
      id: "to",
      from: { x: 4, y: 0 },
      to: { x: 7, y: 0 },
      kind: "one",
      above: "PCC",
      below: "",
    },
  ],
};
const product: Extract<AskedWork, { kind: "molecule" }> = {
  kind: "molecule",
  given,
  sides: false,
  told: true,
};
const stereo: Extract<AskedWork, { kind: "stereo" }> = {
  kind: "stereo",
  drawing: picture("CC(O)CC"),
  letters: false,
};
const step: Extract<AskedWork, { kind: "mechanism" }> = {
  kind: "mechanism",
  drawing: given,
};

let clear = () => {};
afterEach(() => {
  clear();
  vi.unstubAllGlobals();
});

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
const click = (place: HTMLElement, label: string) => {
  const found = [...place.querySelectorAll<HTMLElement>("button")].find(
    (one) => (one.getAttribute("aria-label") ?? one.textContent) === label,
  );
  if (!found) throw new Error(`No button ${label}`);
  act(() => found.click());
};

/** A question whose draft is kept, as the page does. */
function Try({
  question,
  onDraft,
}: {
  question: typeof product | typeof stereo;
  onDraft: (draft: WorkedDraft) => void;
}) {
  const [draft, setDraft] = useState(() => emptyWork(question));
  const onChange = (next: WorkedDraft) => {
    setDraft(next);
    onDraft(next);
  };
  if (question.kind === "molecule" && draft.kind === "molecule")
    return <MoleculeWork question={question} draft={draft} onChange={onChange} />;
  if (question.kind === "stereo" && draft.kind === "stereo")
    return <StereoWork question={question} draft={draft} onChange={onChange} />;
  return null;
}

describe("drawing a molecule", () => {
  it("starts empty, or with what reacts and without the arrow", async () => {
    let last = emptyWork(product);
    expect(workOf(last)).toBeNull();
    const place = await show(
      <Try question={product} onDraft={(next) => (last = next)} />,
    );
    expect(place.querySelector('[aria-label="Curved arrow"]')).toBeNull();
    click(place, "Start with what reacts");
    if (last.kind !== "molecule") throw new Error(last.kind);
    expect(last.drawing.atoms.map(({ el }) => el).sort()).toEqual(["C", "C", "O"]);
    expect(last.drawing.arrows).toEqual([]);
    expect(workOf(last)).toMatchObject({ kind: "molecule" });
    expect(place.textContent).not.toContain("Start with what reacts");
    click(place, "Undo");
    expect(workOf(last)).toBeNull();
  });

  it("offers no start where nothing reacts", async () => {
    const place = await show(
      <Try question={{ ...product, given: nothing }} onDraft={() => {}} />,
    );
    expect(place.textContent).not.toContain("Start with what reacts");
  });

  it("says what is right and what isn't", async () => {
    const point = { right: true, el: "", near: "", given: "", needs: "" };
    const place = await show(
      <Evidence
        question={product}
        found={{
          is: "molecule",
          atoms: [],
          points: [
            { ...point, what: "atoms" },
            { ...point, what: "hydrogens", right: false, given: "2" },
          ],
        }}
      />,
    );
    expect(place.textContent).toContain("It has the right atoms.");
    expect(place.textContent).toContain("It has 2 hydrogens too many.");
    expect(place.querySelectorAll("li[data-right]")).toHaveLength(1);
  });
});

describe("stereocenters", () => {
  // The carbon with the O: the only one with three bonds.
  const { atoms, bonds } = stereo.drawing;
  const at = atoms.findIndex(
    ({ id }) => bonds.filter(({ a, b }) => a === id || b === id).length === 3,
  );
  const atom = atoms[at]!.id;

  it("has a button for every atom, which goes on and off", async () => {
    let last = emptyWork(stereo);
    const place = await show(
      <Try question={stereo} onDraft={(next) => (last = next)} />,
    );
    const buttons = [...place.querySelectorAll<HTMLElement>(".mol-atoms button")];
    expect(buttons).toHaveLength(5);
    act(() => buttons[at]!.click());
    expect(last).toEqual({ kind: "stereo", centers: [{ atom, side: null }] });
    expect(place.textContent).toContain("1 atom chosen");
    expect(buttons[at]!.getAttribute("aria-pressed")).toBe("true");
    act(() => buttons[at]!.click());
    expect(workOf(last)).toBeNull();
  });

  it("goes from R to S and off again where letters are asked", async () => {
    let last: WorkedDraft = emptyWork(stereo);
    const place = await show(
      <Try question={{ ...stereo, letters: true }} onDraft={(next) => (last = next)} />,
    );
    const press = () =>
      act(() => place.querySelectorAll<HTMLElement>(".mol-atoms button")[at]!.click());
    press();
    expect(last).toMatchObject({ centers: [{ atom, side: "R" }] });
    press();
    expect(last).toMatchObject({ centers: [{ atom, side: "S" }] });
    press();
    expect(last).toMatchObject({ centers: [] });
  });
});

describe("curved arrows", () => {
  const open = () =>
    show(
      <MechanismWork
        question={step}
        draft={{ kind: "mechanism", curves: [] }}
        onChange={() => {}}
      />,
    );

  it("has only the tools for them", async () => {
    const place = await open();
    expect(place.querySelectorAll(".mol-tools button")).toHaveLength(2);
    expect(place.querySelector(".mol-elements")).toBeNull();
    expect(workPrompt(step)).toBe("Draw the curved arrows of this step.");
  });

  it("shows the whole reaction above what reacts on a phone", async () => {
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    const place = await open();
    expect(
      place.querySelector('[aria-label="The reaction in the question"]'),
    ).not.toBeNull();
    expect(place.querySelector(".mol-stage")!.textContent).not.toContain("PCC");
  });
});
