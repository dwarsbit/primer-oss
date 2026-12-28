import type { QuizPicture } from "@scholarkit/contracts";
import { t } from "@scholarkit/i18n";
import { Check, CircleDot, X } from "lucide-react";
import type { ReactNode } from "react";
import { partLetter } from "./asked-answers";
import { Picture } from "./Asked";
import { TextWithMath } from "./Tex";
import { SideSlotHost } from "./worked/slot";

/**
 * The question at the left and the work at the right, as large as there is room for. In a narrow
 * place, such as a phone, the work comes under the question.
 */
export function Beside({ side, children }: { side: ReactNode; children: ReactNode }) {
  return (
    <SideSlotHost>
      <div className="sk-quiz-beside">
        <div>
          <div className="sk-quiz-side">{side}</div>
          <div className="sk-quiz-sheet">{children}</div>
        </div>
      </div>
    </SideSlotHost>
  );
}

export interface ProblemPart {
  id: string;
  prompt: string;
  /** How it was marked; "given" when it has an answer that isn't marked yet. */
  mark?: "right" | "partly" | "wrong" | "given";
}

const MARKS = {
  right: { icon: Check, name: () => t("Right") },
  partly: { icon: CircleDot, name: () => t("Partly right") },
  wrong: { icon: X, name: () => t("Not quite") },
  given: { icon: CircleDot, name: () => t("Answered") },
};

/** A problem in parts: what it is about, and its parts to go to. */
export function Problem({
  title,
  text,
  picture = null,
  parts,
  at,
  onAt,
}: {
  title: string;
  text: string;
  picture?: QuizPicture | null;
  parts: readonly ProblemPart[];
  /** The part at hand. */
  at: number;
  /** Without it the parts come one after the other. */
  onAt?: (at: number) => void;
}) {
  return (
    <>
      {(title || text || picture) && (
        <div className="sk-quiz-exercise">
          {title && <h3>{title}</h3>}
          <p className="sk-quiz-text">
            <TextWithMath text={text} />
          </p>
          <Picture picture={picture} />
        </div>
      )}
      <ol className="sk-quiz-parts">
        {parts.map(({ id, prompt, mark }, n) => {
          const shown = mark && MARKS[mark];
          return (
            <li key={id}>
              <button
                type="button"
                className="sk-quiz-part"
                data-mark={mark}
                aria-current={n === at ? "step" : undefined}
                disabled={!onAt && n !== at}
                onClick={() => onAt?.(n)}
              >
                <b className="sk-quiz-letter">{partLetter(n)}</b>
                <span className="sk-quiz-grow sk-quiz-text">
                  <TextWithMath text={prompt} />
                </span>
                {shown && <shown.icon size={16} aria-label={shown.name()} />}
              </button>
            </li>
          );
        })}
      </ol>
    </>
  );
}
