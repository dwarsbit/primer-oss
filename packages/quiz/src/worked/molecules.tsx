// Molecules to draw, to point atoms out in and to draw curved arrows on, with Molecule's screens.
// This file loads when a question needs it.

import "@scholarkit/molecule-editor/molecule.css";
import {
  drawingOfSmall,
  renumbered,
  smallOf,
  stepsOf,
  type Drawing,
  type Look,
} from "@scholarkit/molecule";
import { handedOf } from "@scholarkit/molecule/chemistry";
import {
  MoleculeView,
  PickAtoms,
  Picture,
  type Tool,
} from "@scholarkit/molecule-editor";
import { WORKED_MOST, type DrawnMolecule, type WorkedKey } from "@scholarkit/contracts";
import { t, tn } from "@scholarkit/i18n";
import { useMemo, useState } from "react";
import { useSteps } from "./history";
import type { WorkProps } from "./Worked";

const APP = "sk-app sk-quiz-work";

/** The letters R and S are what a question can ask for, so a picture shows them only when told. */
const read = (drawing: DrawnMolecule, look: Partial<Look> = {}): Drawing =>
  drawingOfSmall(drawing, { stereo: false, ...look });

/** Molecules to look at. The label must not name them: that can be the answer. */
export function MoleculePicture({
  drawing,
  label,
  look,
}: {
  drawing: DrawnMolecule;
  label: string;
  look?: { stereo?: boolean; pairs?: boolean };
}) {
  const [stereo, pairs] = [look?.stereo ?? false, look?.pairs ?? false];
  const shown = useMemo(
    () => read(drawing, { stereo, pairs }),
    [drawing, stereo, pairs],
  );
  const handed = useMemo(() => (stereo ? handedOf(shown) : undefined), [shown, stereo]);
  return (
    <div className="sk-quiz-molecule-shown">
      <Picture
        drawing={shown}
        handed={handed}
        width={620}
        height={320}
        most={38}
        label={label}
      />
    </div>
  );
}

/** What someone needs to draw one molecule: no reaction arrows, words or curved arrows. */
const TOOLS: ReadonlySet<Tool> = new Set([
  ...(["select", "one", "two", "three", "up", "down", "chain"] as const),
  ...(["benzene", "ring", "atom", "plus", "minus", "erase"] as const),
]);

/** What reacts in a reaction of one step, without the arrow and what comes after it. */
function reactingIn(given: DrawnMolecule): DrawnMolecule | null {
  const reaction = read(given);
  const steps = stepsOf(reaction);
  // Without an arrow, all of it is what reacts.
  const before = !reaction.arrows.length
    ? [reaction]
    : steps.length === 1
      ? steps[0]!.before
      : [];
  if (!before.some((one) => one.atoms.length)) return null;
  const { atoms, bonds } = smallOf({
    ...reaction,
    atoms: before.flatMap((one) => one.atoms),
    bonds: before.flatMap((one) => one.bonds),
  });
  return { atoms, bonds, arrows: [], notes: [], curves: [] };
}

/** A molecule the student draws. Any drawing of the right one counts. */
export function MoleculeWork({
  question,
  draft,
  onChange,
  disabled = false,
  found,
}: WorkProps<"molecule">) {
  const { change, undo } = useSteps(draft.drawing, (drawing) =>
    onChange({ kind: "molecule", drawing }),
  );
  const drawing = useMemo(() => read(draft.drawing), [draft.drawing]);
  const evidence = found?.evidence;
  const bad = useMemo(
    () => new Set(evidence?.is === "molecule" ? evidence.atoms : []),
    [evidence],
  );
  const start = useMemo(() => {
    const reacting = reactingIn(question.given);
    return reacting && smallOf(renumbered(read(reacting)));
  }, [question.given]);
  // A new canvas, so that all of it shows.
  const [started, setStarted] = useState(false);
  if (disabled)
    return (
      <div className={APP}>
        {drawing.atoms.length ? (
          <div className="sk-quiz-molecule-pick">
            <PickAtoms
              drawing={drawing}
              picked={new Map([...bad].map((id) => [id, "bad"]))}
              label={t("Your molecule")}
            />
          </div>
        ) : (
          <p className="sk-quiz-muted">{t("Nothing is drawn yet.")}</p>
        )}
      </div>
    );
  return (
    <div className={APP}>
      <div className="sk-quiz-molecule">
        <MoleculeView
          key={String(started)}
          plain
          drawing={drawing}
          tools={TOOLS}
          bad={bad}
          undo={undo}
          onChange={(next, key) => {
            const { atoms, bonds } = next;
            if (atoms.length <= WORKED_MOST.atoms && bonds.length <= WORKED_MOST.bonds)
              change(smallOf({ ...next, arrows: [], notes: [], curves: [] }), key);
          }}
        />
      </div>
      {start && !draft.drawing.atoms.length && (
        <button
          type="button"
          className="mol-button sk-quiz-molecule-start"
          onClick={() => {
            change(start);
            setStarted(true);
          }}
        >
          {t("Start with what reacts")}
        </button>
      )}
    </div>
  );
}

/** The atoms of a molecule to click: all stereocenters, or R or S for each. */
export function StereoWork({
  question,
  draft,
  onChange,
  disabled = false,
  found,
}: WorkProps<"stereo">) {
  const drawing = useMemo(() => read(question.drawing), [question.drawing]);
  const { centers } = draft;
  const evidence = found?.evidence?.is === "centers" ? found.evidence : null;
  const pick = (atom: string) => {
    const at = centers.find((one) => one.atom === atom);
    const others = centers.filter((one) => one !== at);
    // With letters it goes R, S and off again.
    const side: "R" | "S" | null = !question.letters
      ? null
      : !at
        ? "R"
        : at.side === "R"
          ? "S"
          : null;
    const next = at && !side ? others : [...others, { atom, side }];
    onChange({ kind: "stereo", centers: next });
  };
  const looks = new Map(
    centers.map(({ atom }) => [
      atom,
      evidence?.right.includes(atom)
        ? ("good" as const)
        : evidence?.wrong.includes(atom) || evidence?.turned.includes(atom)
          ? ("bad" as const)
          : ("on" as const),
    ]),
  );
  return (
    <div className={APP}>
      <div className="sk-quiz-molecule-pick">
        <PickAtoms
          drawing={drawing}
          picked={looks}
          letters={
            new Map(centers.flatMap(({ atom, side }) => (side ? [[atom, side]] : [])))
          }
          label={t("The molecule in the question")}
          onPick={disabled ? undefined : pick}
        />
      </div>
      <p className="sk-quiz-muted" role="status">
        {centers.length > 0
          ? tn(centers.length, "{count} atom chosen", "{count} atoms chosen")
          : question.letters
            ? t("Click a stereocenter for R, and once more for S.")
            : t("Click the atoms in the drawing.")}
      </p>
    </div>
  );
}

/** Curved arrows on a reaction that stays as it is. */
export function MechanismWork({
  question,
  draft,
  onChange,
  disabled = false,
  found,
}: WorkProps<"mechanism">) {
  const { change, undo } = useSteps(draft.curves, (curves) =>
    onChange({ kind: "mechanism", curves }),
  );
  // On a phone a whole reaction is too small to draw on: only what reacts is, with the reaction above it.
  const [narrow] = useState(
    () => window.matchMedia?.("(max-width: 640px)").matches ?? false,
  );
  const reacting = useMemo(
    () => (narrow ? reactingIn(question.drawing) : null),
    [narrow, question.drawing],
  );
  const drawing = useMemo(
    () =>
      read(
        { ...(reacting ?? question.drawing), curves: draft.curves },
        { pairs: true },
      ),
    [reacting, question.drawing, draft.curves],
  );
  const evidence = found?.evidence;
  const bad = useMemo(
    () => new Set(evidence?.is === "arrows" ? evidence.curves : []),
    [evidence],
  );
  if (disabled)
    return (
      <div className={APP}>
        <div className="sk-quiz-molecule-pick">
          <MoleculePicture
            drawing={{ ...question.drawing, curves: draft.curves }}
            look={{ pairs: true }}
            label={tn(
              draft.curves.length,
              "The reaction with your {count} curved arrow",
              "The reaction with your {count} curved arrows",
            )}
          />
        </div>
      </div>
    );
  return (
    <div className={APP}>
      {reacting && (
        <MoleculePicture
          drawing={question.drawing}
          look={{ pairs: true }}
          label={t("The reaction in the question")}
        />
      )}
      <div className="sk-quiz-molecule" data-wide>
        <MoleculeView
          plain
          locked
          drawing={drawing}
          bad={bad}
          undo={undo}
          onChange={({ curves }, key) => {
            if (curves.length <= WORKED_MOST.curves) change(curves, key);
          }}
        />
      </div>
      <p className="sk-quiz-muted">
        {reacting
          ? t("Drag from a lone pair or a bond to where its electrons go.")
          : t(
              "Drag from a lone pair or a bond to where its electrons go. Only what reacts gets arrows.",
            )}
      </p>
    </div>
  );
}

/** The stereocenters of a molecule, with their letters. */
export function CentersShown({
  drawing,
  centers,
}: {
  drawing: DrawnMolecule;
  centers: Extract<WorkedKey, { kind: "stereo" }>["centers"];
}) {
  const shown = useMemo(() => read(drawing), [drawing]);
  const letters = centers.flatMap(({ atom, side }): [string, string][] =>
    side ? [[atom, side]] : [],
  );
  return (
    <PickAtoms
      drawing={shown}
      picked={new Map(centers.map(({ atom }) => [atom, "good"]))}
      letters={new Map(letters)}
      label={t("The molecule with its stereocenters")}
    />
  );
}
