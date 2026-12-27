// @vitest-environment happy-dom
import type { AskedWork, ChartLook } from "@scholarkit/contracts";
import { chartLook } from "@scholarkit/contracts";
import { act, useState } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { emptyWork, workOf, type WorkedDraft } from "./answers";
import { ChartWork } from "./charts";
import { ReadingWork } from "./reading";
import { Evidence, workPrompt } from "./words";

const reading: Extract<AskedWork, { kind: "reading" }> = {
  kind: "reading",
  drawn: {
    wide: "<svg><text>wide</text></svg>",
    narrow: "<svg><text>narrow</text></svg>",
    shows: "bars",
    what: "Mass (g)",
    by: ["Species"],
    middle: "mean",
    error: "sd",
  },
  ask: "value",
  what: "value",
  of: "Gentoo",
  names: [],
};
const chart: Extract<AskedWork, { kind: "chart" }> = {
  kind: "chart",
  columns: [
    { name: "Species", type: "text", cells: ["Adelie", "Gentoo"] },
    { name: "Mass (g)", type: "number", cells: ["3700", "5000"] },
  ],
  task: null,
};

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

describe("reading a chart", () => {
  it("is said with the chart's own words, by what is read", () => {
    expect(workPrompt(reading)).toBe("Read the mean of Gentoo.");
    expect(workPrompt({ ...reading, ask: "most", what: "spread", of: "" })).toBe(
      "In which group is the middle half spread the widest?",
    );
  });

  it("shows the picture with a name, and takes a number as it is typed", async () => {
    const onChange = vi.fn();
    const draft = { kind: "reading", text: "", name: null } as const;
    const place = await show(
      <ReadingWork question={reading} draft={draft} onChange={onChange} />,
    );
    expect(place.querySelector("[role=img]")!.getAttribute("aria-label")).toBe(
      "Bar chart of Mass (g) by Species.",
    );
    expect(place.textContent).toContain("The thin lines show the standard deviation.");
    expect(workOf({ ...draft, text: "5.000,5" })).toEqual({
      kind: "reading",
      value: 5000.5,
      name: null,
    });
    expect(workOf({ ...draft, text: "about" })).toBeNull();
  });

  it("offers the groups when one of them is the answer", async () => {
    const onChange = vi.fn();
    const place = await show(
      <ReadingWork
        question={{ ...reading, ask: "most", names: ["Adelie", "Gentoo"] }}
        draft={{ kind: "reading", text: "", name: null }}
        onChange={onChange}
      />,
    );
    const [, second] = place.querySelectorAll<HTMLElement>("[role=radio]");
    act(() => second!.click());
    expect(onChange).toHaveBeenCalledWith({
      kind: "reading",
      text: "",
      name: "Gentoo",
    });
  });
});

describe("making a chart", () => {
  function Try({ onDraft }: { onDraft: (draft: WorkedDraft) => void }) {
    const [draft, setDraft] = useState(emptyWork(chart));
    if (draft.kind !== "chart") return null;
    return (
      <ChartWork
        question={chart}
        draft={draft}
        onChange={(next) => {
          setDraft(next);
          onDraft(next);
        }}
      />
    );
  }

  it("starts without a kind, and nothing to check", async () => {
    expect(workOf(emptyWork(chart))).toBeNull();
    let last = emptyWork(chart);
    const place = await show(<Try onDraft={(draft) => (last = draft)} />);
    expect(place.querySelector('[aria-pressed="true"]')).toBeNull();
    expect(place.textContent).toContain("Choose a kind of chart to start.");
    expect(place.textContent).toContain("Data: 2 rows");
    const bars = place.querySelector<HTMLElement>(".cht-kinds button")!;
    act(() => bars.click());
    expect(last).toMatchObject({ look: { kind: "bars", x: null, y: null } });
    expect(workOf(last)).toBeNull();
  });

  it("drops a column that another kind has no place for", async () => {
    const onChange = vi.fn();
    const look: ChartLook = chartLook.parse({ kind: "bars", x: 0, y: 1 });
    const place = await show(
      <ChartWork
        question={chart}
        draft={{ kind: "chart", look }}
        onChange={onChange}
      />,
    );
    expect(place.querySelector("svg path")).not.toBeNull();
    const kinds = place.querySelectorAll<HTMLElement>(".cht-kinds button");
    act(() => kinds[3]!.click());
    expect(onChange.mock.lastCall![0].look).toMatchObject({
      kind: "scatter",
      x: null,
      y: 1,
    });
  });

  it("says what is right and what isn't", async () => {
    const place = await show(
      <Evidence
        question={chart}
        found={{
          is: "chart",
          points: [
            { what: "kind", right: true, given: "bars" },
            { what: "error", right: false, given: "sd" },
          ],
        }}
      />,
    );
    expect(place.textContent).toContain("1 of 2 is right.");
    expect(place.textContent).toContain("Your error bars show the standard deviation.");
    expect(place.querySelectorAll("li[data-right]")).toHaveLength(1);
  });

  it("asks a drill in the names of the columns", () => {
    const task = {
      show: "middle",
      what: "Mass (g)",
      by: ["Species", "Sex"],
      middle: "mean",
      error: "ci",
      trend: false,
    } as const;
    expect(workPrompt({ ...chart, task: { ...task, by: [...task.by] } })).toBe(
      "Compare the mean Mass (g) for each Species and Sex. Show how sure you can be of each mean, with 95% confidence.",
    );
  });
});
