// @vitest-environment happy-dom
import type { AskedItem, AskedResult } from "@scholarkit/contracts";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { QuizRun, type RunAnswer } from "./Run";
// A question loads these screens when it needs them. Loaded here, a busy machine can't make the wait for them run out.
import "./worked/automata";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let host: HTMLElement | null = null;
afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
  root = null;
});

const base = { picture: null, hint: "" };
const items: AskedItem[] = [
  {
    ...base,
    id: "q1",
    kind: "choice",
    prompt: "Which?",
    hint: "The second",
    choices: ["One", "Two"],
    multiple: false,
  },
  {
    id: "e1",
    kind: "exercise",
    title: "",
    text: "Three groups of ten.",
    picture: null,
    parts: [
      { ...base, id: "p1", kind: "blanks", prompt: "", parts: ["F is ", "."] },
      { ...base, id: "p2", kind: "short", prompt: "What next?" },
    ],
  },
];
const result = (over: Partial<AskedResult>): AskedResult => ({
  verdict: "right",
  self: false,
  points: [],
  met: null,
  gaps: [],
  notes: [],
  solution: "",
  key: { kind: "choice", picked: [1] },
  found: null,
  ...over,
});

const RESULTS: Record<string, AskedResult> = {
  q1: result({
    verdict: "wrong",
    notes: [{ choice: 0, note: "Not the first." }],
    solution: "Because two.",
  }),
  p1: result({ gaps: [true], key: { kind: "blanks", answers: [["7", "7.0"]] } }),
  p2: result({
    verdict: null,
    self: true,
    points: ["A follow-up test", "Which pairs"],
    key: { kind: "short", text: "Tukey's test." },
  }),
};

async function render(props: Partial<React.ComponentProps<typeof QuizRun>> = {}) {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () =>
    root!.render(
      <QuizRun
        items={items}
        reveal="each"
        onAnswer={async (id) => RESULTS[id]!}
        onMet={async (id, met) => ({ ...RESULTS[id]!, met, verdict: "partly" })}
        onFinish={async () => []}
        onAgain={() => {}}
        {...props}
      />,
    ),
  );
  return host;
}
const press = (name: string) =>
  act(async () => {
    const button = [...host!.querySelectorAll("button")].find(
      (one) => one.textContent?.trim() === name && !one.disabled,
    );
    if (!button) throw new Error(`No button “${name}”`);
    button.click();
  });
const type = (field: Element, text: string) =>
  act(async () => {
    const proto =
      field instanceof HTMLTextAreaElement ? HTMLTextAreaElement : HTMLInputElement;
    Object.getOwnPropertyDescriptor(proto.prototype, "value")!.set!.call(field, text);
    field.dispatchEvent(new Event("input", { bubbles: true }));
  });

describe("a teacher's quiz", () => {
  it("checks each answer, lets the student mark their own, and says how it went", async () => {
    const page = await render();
    await press("Hint");
    expect(page.textContent).toContain("The second");
    await press("One");
    await press("Check answer");
    expect(page.textContent).toContain("Not the first.");
    expect(page.textContent).toContain("Because two.");
    // The answer stays.
    expect(page.querySelector<HTMLButtonElement>(".sk-quiz-choice")!.disabled).toBe(
      true,
    );
    await press("Next");

    expect(page.textContent).toContain("Three groups of ten.");
    await type(page.querySelector(".sk-quiz-blank")!, "7");
    await press("Check answer");
    await type(page.querySelector("textarea")!, "Compare the pairs");
    await press("Check answer");
    expect(page.textContent).toContain("Tukey's test.");
    await press("A follow-up test");
    await press("Save 1 of 2");
    expect(page.textContent).toContain("Partly right");
    await press("See how you did");

    expect(page.textContent).toContain("1 of 3 right");
    expect(page.textContent).toContain("One more is partly right.");
    expect(
      [...page.querySelectorAll("li[data-mark]")].map((li) => li.textContent),
    ).toHaveLength(3);
  });

  it("keeps answers without their marks until the end, and lets them change", async () => {
    const sent = vi.fn(async () => null);
    const page = await render({
      reveal: "end",
      onAnswer: sent,
      onFinish: async () =>
        [
          { id: "q1", answer: { kind: "choice", picked: [1] }, result: result({}) },
          {
            id: "p2",
            answer: { kind: "short", text: "Compare" },
            result: RESULTS.p2!,
          },
        ] satisfies RunAnswer[],
    });
    await press("One");
    await press("Next");
    await press("Back");
    await press("Two");
    await press("Next");
    await press("Back");
    await press("Next");
    // Sent once for each change, not again when nothing changed.
    expect(sent.mock.calls).toEqual([
      ["q1", { kind: "choice", picked: [0] }],
      ["q1", { kind: "choice", picked: [1] }],
    ]);
    await press("See how you did");
    expect(page.textContent).toContain("1 of 3 right");
    expect(page.textContent).toContain("Compare one answer yourself to finish.");
    expect(page.textContent).toContain("No answer");
  });

  it("goes on where the student left, and says when an answer wasn't sent", async () => {
    const page = await render({
      answers: [
        { id: "q1", answer: { kind: "choice", picked: [0] }, result: RESULTS.q1! },
      ],
      onAnswer: async () => {
        throw new Error("The server can't be reached.");
      },
    });
    expect(page.textContent).toContain("2 of 2");
    await type(page.querySelector(".sk-quiz-blank")!, "7");
    await press("Check answer");
    expect(page.querySelector('[role="alert"]')!.textContent).toBe(
      "The server can't be reached.",
    );
  });

  it("marks a part against what the student made before, and says so", async () => {
    const words = { symbols: ["0", "1"], given: null };
    const own = result({
      found: { evidence: null, followed: true },
      key: { kind: "language", text: "(0|1)*01" },
    });
    const page = await render({
      items: [
        {
          id: "e1",
          kind: "exercise",
          title: "Words that end in 01",
          text: "",
          picture: null,
          parts: [
            {
              ...base,
              ...words,
              id: "a",
              kind: "language",
              prompt: "Write a word.",
              form: "word",
              least: 0,
              follows: null,
            },
            {
              ...base,
              ...words,
              id: "b",
              kind: "language",
              prompt: "Write an expression.",
              form: "expression",
              least: 0,
              follows: "a",
            },
          ],
        },
      ],
      answers: [
        {
          id: "a",
          answer: { kind: "language", text: "10" },
          result: result({ verdict: "wrong", key: { kind: "language", text: "01" } }),
        },
      ],
      onAnswer: async () => own,
    });
    expect(page.textContent).toContain("Words that end in 01");
    expect(page.textContent).toContain("Write an expression.");
    // The screens for automata and logic load when a question needs them, slowly on a busy machine.
    const field = await vi.waitFor(async () => {
      await act(async () => {});
      const found = page.querySelector(".sk-quiz-language :is(input, textarea)");
      if (!found) throw new Error("No field yet");
      return found;
    }, 10_000);
    await type(field, "(0|1)*10");
    await press("Check answer");
    expect(page.textContent).toContain("Right for your own earlier answer");
    expect(page.textContent).toContain("Part a wasn’t right");
  });
});
