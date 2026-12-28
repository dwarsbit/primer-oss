import "@scholarkit/molecule-editor/molecule.css";
import { useMemo, useState, type ReactNode } from "react";
import { Hexagon, X } from "lucide-react";
import {
  drawingOfSmall,
  newDrawing,
  renumbered,
  smallOf,
  type Drawing,
} from "@scholarkit/molecule";
import { askLookup, MoleculeDialog, Picture } from "@scholarkit/molecule-editor";
import {
  WORKED_MOST,
  type DrawnMolecule,
  type TeacherQuestion,
} from "@scholarkit/contracts";
import { BUTTON } from "@scholarkit/editor/components/Dialog";
import { cn } from "@scholarkit/editor/lib/cn";
import { t } from "@scholarkit/i18n";
import { Switch } from "@scholarkit/settings";
import { Pick } from "./WorkedPick";

type Drawn = Extract<TeacherQuestion, { kind: "molecule" | "stereo" | "mechanism" }>;

const NOTHING: DrawnMolecule = {
  atoms: [],
  bonds: [],
  arrows: [],
  notes: [],
  curves: [],
};
const lookup = askLookup();

/** The drawing as a question keeps it, or an error that says what doesn't fit. */
function kept(drawing: Drawing): DrawnMolecule {
  const { atoms, bonds, arrows, notes, curves } = drawing;
  if (atoms.length > WORKED_MOST.atoms || bonds.length > WORKED_MOST.bonds)
    throw new Error(
      t("A question holds {count} atoms. Remove some of the drawing.", {
        count: WORKED_MOST.atoms,
      }),
    );
  if (
    arrows.length > WORKED_MOST.arrows ||
    notes.length > WORKED_MOST.notes ||
    curves.length > WORKED_MOST.curves
  )
    throw new Error(t("There are too many arrows or words in it for one question."));
  return smallOf(renumbered(drawing));
}

/** One drawing of the question: a picture of it, and the button that opens it in Molecule. */
function Drawn({
  label,
  shown,
  make,
  edit,
  pairs = false,
  onChange,
  onRemove,
}: {
  label: string;
  shown: DrawnMolecule;
  make: string;
  edit: string;
  /** Lone pairs show in it. */
  pairs?: boolean;
  /** Throws an error that says why the drawing can't be used. */
  onChange: (drawing: DrawnMolecule) => void;
  onRemove?: () => void;
}) {
  const [open, setOpen] = useState<Drawing | null>(null);
  const drawing = useMemo(() => drawingOfSmall(shown, { pairs }), [shown, pairs]);
  const drawn = shown.atoms.length > 0 || shown.arrows.length > 0;
  return (
    <div>
      <span className="quiz-label">{label}</span>
      {drawn && (
        <div className="sk-app mb-2 max-w-xl rounded-lg border bg-card p-3">
          <Picture drawing={drawing} width={540} height={220} most={36} label={label} />
        </div>
      )}
      <div className="flex items-center gap-2">
        <button
          type="button"
          className={cn(BUTTON, "flex items-center gap-1.5")}
          onClick={() =>
            setOpen(
              drawn ? drawing : drawingOfSmall(smallOf(newDrawing("")), { pairs }),
            )
          }
        >
          <Hexagon className="size-3.5" aria-hidden />
          {drawn ? edit : make}
        </button>
        {drawn && onRemove && (
          <button
            type="button"
            className="quiz-icon"
            aria-label={t("Remove this drawing")}
            title={t("Remove this drawing")}
            onClick={onRemove}
          >
            <X className="size-3.5" aria-hidden />
          </button>
        )}
      </div>
      {open && (
        <MoleculeDialog
          drawing={open}
          lookup={lookup}
          existing={drawn}
          look={false}
          onSave={async (next) => onChange(kept(next))}
          onClose={() => setOpen(null)}
        />
      )}
    </div>
  );
}

/** What a teacher draws for a question about molecules, and what counts. */
export default function MoleculeFields({
  question,
  onChange,
  children,
}: {
  question: Drawn;
  onChange: (question: TeacherQuestion) => void;
  /** What the engine says of it. */
  children: ReactNode;
}) {
  const said = question.drawing.atoms.length > 0 && children;
  switch (question.kind) {
    case "molecule":
      return (
        <>
          <Drawn
            label={t(
              "What students see, such as what reacts and an arrow with the conditions. You can leave it out.",
            )}
            shown={question.given}
            make={t("Draw what reacts")}
            edit={t("Edit what reacts")}
            onChange={(given) => onChange({ ...question, given })}
            onRemove={() => onChange({ ...question, given: NOTHING })}
          />
          <Drawn
            label={t("Right answer. Every drawing of the same molecule counts too.")}
            shown={question.drawing}
            make={t("Draw the answer")}
            edit={t("Edit the answer")}
            onChange={(drawing) => {
              if (drawing.arrows.length)
                throw new Error(
                  t(
                    "Draw only the answer here, without an arrow. What reacts goes in the first drawing.",
                  ),
                );
              onChange({ ...question, drawing });
            }}
          />
          {said}
          <div className="flex items-center gap-2.5">
            <Switch
              checked={question.sides}
              onChange={(sides) => onChange({ ...question, sides })}
              label={t("R and S, and E and Z, have to be right too")}
            />
            <span aria-hidden>{t("R and S, and E and Z, have to be right too")}</span>
          </div>
        </>
      );
    case "stereo":
      return (
        <>
          <Drawn
            label={t("The molecule students see")}
            shown={question.drawing}
            make={t("Draw the molecule")}
            edit={t("Edit the molecule")}
            onChange={(drawing) => onChange({ ...question, drawing })}
          />
          <Pick
            label={t("What students do")}
            value={question.letters ? "letters" : "find"}
            options={[
              ["find", t("Find the stereocenters")],
              ["letters", t("Say R or S for each")],
            ]}
            onChange={(what) => onChange({ ...question, letters: what === "letters" })}
          />
          {said}
        </>
      );
    case "mechanism":
      return (
        <>
          <Drawn
            label={t(
              "The step with its curved arrows. Students get it without them, and draw them themselves.",
            )}
            shown={question.drawing}
            make={t("Draw the step")}
            edit={t("Edit the step")}
            pairs
            onChange={(drawing) => onChange({ ...question, drawing })}
          />
          {said}
        </>
      );
  }
}
