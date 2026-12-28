// The demo page: every kind of question, answered and marked without a server.
// Run `pnpm demo`; ?dark shows dark mode, ?q=sketch one kind, ?q=problem one in parts, ?q=solution, diagram or pick one with its
// work beside it, ?marked shows the marks.

import type { AskedResult, QuizMasterResult } from "@scholarkit/contracts";
import { ContextMenuHost } from "@scholarkit/menu";
import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  AnswerInput,
  answerOf,
  emptyDraft,
  Hint,
  Marks,
  QuestionKind,
  QuestionPrompt,
  QuizRun,
  Quote,
  type Draft,
} from "../src";
import "./demo.css";
import { PROBLEM, SAMPLES, WORK } from "./samples";

const params = new URLSearchParams(location.search);
if (params.has("dark")) document.documentElement.classList.add("dark");

function Sample({ index }: { index: number }) {
  const { question, result, topic } = SAMPLES[index]!;
  const [draft, setDraft] = useState<Draft>(() => emptyDraft(question));
  const [hint, setHint] = useState(params.has("hint"));
  const [marked, setMarked] = useState<QuizMasterResult | null>(
    params.has("marked") ? { found: null, ...result, id: question.id } : null,
  );
  const answer = answerOf(draft);
  // The answers as they would be sent, for a look in the console: `demoAnswers`.
  useEffect(() => {
    const shown = window as unknown as { demoAnswers?: Record<string, unknown> };
    shown.demoAnswers = { ...shown.demoAnswers, [question.id]: answer };
  }, [answer, question.id]);
  return (
    <section className="demo-card">
      <QuestionKind question={question} about={topic} />
      <QuestionPrompt question={question} />
      {hint && question.hint && <Hint hint={question.hint} />}
      <AnswerInput
        question={question}
        draft={draft}
        onChange={setDraft}
        disabled={marked !== null}
        result={marked ?? undefined}
      />
      {marked && <Marks question={question} result={marked} />}
      {marked?.from && (
        <Quote
          quote={marked.from.quote}
          source="Field (2018), chapter 8"
          page={marked.from.page}
          app="binder"
          onOpen={() => {}}
        />
      )}
      <div className="demo-foot">
        <span className="sk-quiz-grow">
          {question.kind === "sketch" &&
            "Your sketch goes to our model to be marked, and isn't kept."}
        </span>
        {question.hint && !hint && !marked && (
          <button type="button" className="demo-button" onClick={() => setHint(true)}>
            Hint
          </button>
        )}
        {marked ? (
          <button type="button" className="demo-button" onClick={() => setMarked(null)}>
            Try again
          </button>
        ) : (
          <button
            type="button"
            className="demo-button"
            data-primary
            disabled={!answer}
            onClick={() => setMarked({ found: null, ...result, id: question.id })}
          >
            Check
          </button>
        )}
      </div>
    </section>
  );
}

function Demo() {
  const only = params.get("q");
  const shown = SAMPLES.flatMap((one, n) =>
    !only || one.question.kind === only ? [n] : [],
  );
  return (
    <main className="demo">
      <div className="demo-head">
        <h1>Practice's question tools</h1>
        <button
          type="button"
          className="demo-button"
          onClick={() => document.documentElement.classList.toggle("dark")}
        >
          Light or dark
        </button>
      </div>
      {shown.map((n) => (
        <Sample key={n} index={n} />
      ))}
    </main>
  );
}

/** A problem in parts, beside its work. Part b is right for the student's own part a. */
function ProblemDemo() {
  const key = SAMPLES.find(({ question }) => question.id === "w1")!.result;
  const mark = (id: string): AskedResult => ({
    verdict: id === "a" ? "wrong" : "right",
    self: false,
    points: [],
    met: null,
    gaps: [],
    notes: [],
    solution: "",
    key:
      id === "a"
        ? (key.key as AskedResult["key"])
        : id === "b"
          ? { kind: "language", text: "(c|cp)*" }
          : { kind: "short", text: "It has a fixed number of states." },
    found:
      id === "a"
        ? {
            followed: false,
            evidence: { is: "word", word: "cpp", accepts: true, path: null },
          }
        : id === "b"
          ? { followed: true, evidence: null }
          : null,
  });
  return (
    <main className="demo" data-wide>
      <section className="demo-card">
        <QuizRun
          items={PROBLEM}
          reveal="each"
          onAnswer={(id) => Promise.resolve(mark(id))}
          onMet={(id) => Promise.resolve(mark(id))}
          onFinish={() => Promise.resolve([])}
          onAgain={() => location.reload()}
        />
      </section>
    </main>
  );
}

/** A question whose work stands beside it, marked in one way whatever the answer. */
function WorkDemo({ work }: { work: (typeof WORK)[string] }) {
  return (
    <main className="demo" data-wide>
      <section className="demo-card">
        <QuizRun
          items={[work.question]}
          reveal="each"
          onAnswer={() => Promise.resolve(work.result)}
          onMet={() => Promise.resolve(work.result)}
          onFinish={() => Promise.resolve([])}
          onAgain={() => location.reload()}
        />
      </section>
    </main>
  );
}

const work = WORK[params.get("q") ?? ""];
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {work ? (
      <WorkDemo work={work} />
    ) : params.get("q") === "problem" ? (
      <ProblemDemo />
    ) : (
      <Demo />
    )}
    <ContextMenuHost />
  </StrictMode>,
);
