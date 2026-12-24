import { WORKED_MOST, type DrawnAutomaton } from "@scholarkit/contracts";
import {
  arrange,
  edgeKey,
  type AutomatonDoc,
  type FaDoc,
  type State,
} from "@scholarkit/automata";

/** An answer's drawing as the document Automata's editor works on. */
export const docOf = (drawn: DrawnAutomaton): FaDoc => ({
  kind: "fa",
  id: "answer",
  name: "",
  words: [],
  states: drawn.states,
  start: drawn.start,
  transitions: drawn.transitions,
  bends: drawn.bends ?? {},
});

/** Back to an answer, no larger than one can be. */
export function drawnOf(doc: AutomatonDoc): DrawnAutomaton {
  const states = doc.states.slice(0, WORKED_MOST.states);
  const ids = new Set(states.map(({ id }) => id));
  const bends = Object.entries(doc.bends ?? {});
  return {
    states: states.map(({ id, name, x, y, accept }) => ({
      id,
      name: name.slice(0, 12),
      x,
      y,
      accept: accept === true,
    })),
    start: doc.start !== null && ids.has(doc.start) ? doc.start : null,
    transitions: (doc.kind === "fa" ? doc.transitions : [])
      .filter(({ from, to }) => ids.has(from) && ids.has(to))
      .slice(0, WORKED_MOST.transitions)
      .map(({ from, to, read }) => ({ from, to, read: [...read][0] ?? "" })),
    ...(bends.length ? { bends: Object.fromEntries(bends) } : {}),
  };
}

const stands = (states: readonly State[]) =>
  states.map(({ id, x, y }) => `${id} ${x} ${y}`).join();

/**
 * A change made in the table. The drawing is laid out again, unless someone put its states
 * where they are.
 */
export function inTable(doc: FaDoc, change: (doc: FaDoc) => FaDoc): FaDoc {
  const own =
    doc.states.length > 1 && stands(arrange(doc).states) !== stands(doc.states);
  const next = change(doc);
  return own ? next : arrange({ ...next, bends: {} });
}

/** The states a cell of the table names, or null while one isn't there. */
export function statesIn(text: string, states: readonly State[]): string[] | null {
  const found = text
    .split(/[\s,;]+/)
    .filter(Boolean)
    .map((name) => {
      const own = name.toLowerCase();
      const same = states.filter((state) => state.name.toLowerCase() === own);
      // "1" is q1 when no other state ends in 1.
      const short = states.filter(
        (state) => /^\D+(\d+)$/.exec(state.name)?.[1] === own,
      );
      return same[0]?.id ?? (short.length === 1 ? short[0]!.id : null);
    });
  return found.every((id) => id !== null) ? [...new Set(found)] : null;
}

/** Where a state goes on a symbol, changed. */
export const goingTo = (
  doc: FaDoc,
  from: string,
  read: string,
  to: readonly string[],
): FaDoc => ({
  ...doc,
  transitions: [
    ...doc.transitions.filter((one) => one.from !== from || one.read !== read),
    ...to.map((id) => ({ from, to: id, read })),
  ],
});

/** What to point at in a drawing: the states of a path, and the arrows between them. */
export function pathLooks(doc: FaDoc, path: readonly string[]) {
  // Several states at once are written {q0, q1}.
  const steps = path.map((names) => {
    const all = new Set(names.replace(/^\{|\}$/g, "").split(", "));
    return doc.states.filter(({ name }) => all.has(name)).map(({ id }) => id);
  });
  const hot = new Set<string>();
  for (const [n, from] of steps.entries())
    for (const a of from)
      for (const b of steps[n + 1] ?? [])
        if (doc.transitions.some((one) => one.from === a && one.to === b))
          hot.add(edgeKey(a, b));
  return { on: new Set(steps.at(-1)), hot };
}
