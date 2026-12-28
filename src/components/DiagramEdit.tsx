import "@scholarkit/diagrams/diagrams.css";
import { useEffect, useState } from "react";
import { DiagramDialog, drawingIn, EMPTY, toSvg } from "@scholarkit/diagrams";
import { t } from "@scholarkit/i18n";
import { drawingOf, drawnIn, type Drawn } from "@/lib/diagram-draw";

/** Figure's editor with the right answer of a question in it. */
export default function DiagramEdit({
  drawn,
  onSave,
  onClose,
}: {
  drawn: Drawn;
  onSave: (drawn: Drawn) => void;
  onClose: () => void;
}) {
  const [source, setSource] = useState<string | null>(null);
  // Only the diagram it opens with: what is drawn after that is the editor's.
  const [first] = useState(drawn);
  useEffect(() => {
    let current = true;
    void toSvg(drawingOf(first)).then((svg) => {
      if (current) setSource(svg);
    });
    return () => {
      current = false;
    };
  }, [first]);
  if (source === null) return null;
  return (
    <DiagramDialog
      name={t("Right answer")}
      source={source}
      onSave={async (svg) => onSave(drawnIn(drawingIn(svg) ?? EMPTY, first))}
      onClose={onClose}
    />
  );
}
