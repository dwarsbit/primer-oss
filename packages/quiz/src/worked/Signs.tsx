import { Fragment } from "react";

const SIDED = "∧∨→↔=≠";

/** A formula of logic in math type: letters slanted, signs upright with room around them. */
export function Formula({ text }: { text: string }) {
  return (
    <span className="sk-quiz-formula">
      {text.split(/\s*([∧∨→↔=≠])\s*/).map((part, n) =>
        SIDED.includes(part) && part ? (
          // The spaces are for who copies it or hears it.
          <b key={n}>{` ${part} `}</b>
        ) : (
          <Fragment key={n}>{part}</Fragment>
        ),
      )}
    </span>
  );
}

/** A word of a language, an expression or a state's name, upright. */
export const Word = ({ text }: { text: string }) => (
  <span className="sk-quiz-formula" data-upright>
    {text || "ε"}
  </span>
);
