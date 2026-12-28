import {
  isWorked,
  quizPicturePath,
  type AskedQuestion,
  type AskedResult,
  type QuizPicture,
} from "@scholarkit/contracts";
import { t } from "@scholarkit/i18n";
import { Check } from "lucide-react";
import { createContext, useContext, useState } from "react";
import type { AskedDraft } from "./asked-answers";
import { Found, Point, RightAnswer, Verdict } from "./Marks";
import { Blanks } from "./questions/Blanks";
import { Choice } from "./questions/Choice";
import { Equation } from "./questions/Equation";
import { Match } from "./questions/Match";
import { NumberAnswer } from "./questions/Number";
import { Order } from "./questions/Order";
import { Short } from "./questions/Short";
import { TextWithMath } from "./Tex";
import { WorkedInput } from "./worked/Worked";

/** Where a picture is by its id. A page on another host than the API gives its own address. */
export const PictureAddress = createContext<(id: string) => string>(quizPicturePath);

/** The picture with a question or an exercise. */
export function Picture({ picture }: { picture: QuizPicture | null }) {
  const address = useContext(PictureAddress);
  if (!picture) return null;
  return (
    <img className="sk-quiz-picture" src={address(picture.id)} alt={picture.alt} />
  );
}

/** Where a student answers a teacher's question, in its kind's own way. */
export function AskedInput({
  question,
  draft,
  onChange,
  onEnter,
  disabled,
  result,
}: {
  question: AskedQuestion;
  draft: AskedDraft;
  onChange: (draft: AskedDraft) => void;
  /** Enter in a field for a number. */
  onEnter?: () => void;
  disabled?: boolean;
  /** After marking: shows the right answer where the answer was given. */
  result?: AskedResult | null;
}) {
  const key = result?.key;
  if (isWorked(question) && isWorked(draft))
    return (
      <WorkedInput
        question={question}
        draft={draft}
        onChange={onChange}
        onEnter={onEnter}
        disabled={disabled}
        found={result?.found}
        marked={Boolean(result)}
      />
    );
  if (question.kind === "choice" && draft.kind === "choice")
    return (
      <Choice
        choices={question.choices}
        multiple={question.multiple}
        picked={draft.picked}
        onChange={(picked) => onChange({ kind: "choice", picked })}
        disabled={disabled}
        answer={key?.kind === "choice" ? key : undefined}
      />
    );
  if (question.kind === "short" && draft.kind === "short")
    return (
      <Short
        text={draft.text}
        onChange={(text) => onChange({ kind: "short", text })}
        disabled={disabled}
        placeholder={t("In your own words")}
        maxLength={4000}
      />
    );
  if (question.kind === "blanks" && draft.kind === "blanks")
    return (
      <Blanks
        parts={question.parts}
        given={draft.given}
        onChange={(given) => onChange({ kind: "blanks", given })}
        disabled={disabled}
        gaps={result?.gaps}
      />
    );
  if (question.kind === "number" && draft.kind === "number")
    return (
      <NumberAnswer
        text={draft.text}
        unit={question.unit}
        onChange={(text) => onChange({ kind: "number", text })}
        onEnter={onEnter}
        disabled={disabled}
      />
    );
  if (question.kind === "equation" && draft.kind === "equation")
    return (
      <Equation
        latex={draft.latex}
        onChange={(latex) => onChange({ kind: "equation", latex })}
        disabled={disabled}
      />
    );
  if (question.kind === "order" && draft.kind === "order")
    return (
      <Order
        items={question.items}
        order={draft.order}
        onChange={(order) => onChange({ kind: "order", order })}
        disabled={disabled}
        answer={key?.kind === "order" ? key : undefined}
      />
    );
  if (question.kind === "match" && draft.kind === "match")
    return (
      <Match
        left={question.left}
        right={question.right}
        matched={draft.matched}
        onChange={(matched) => onChange({ kind: "match", matched })}
        disabled={disabled}
        answer={key?.kind === "match" ? key : undefined}
      />
    );
  return null;
}

/**
 * How an answer was marked, the teacher's notes, the right answer and why. An answer the student
 * marks shows the right one to compare with first, and `onMet` keeps what they ticked. Without
 * `onMet` someone else looks, and it says that the student hasn't marked it.
 */
export function AskedMarks({
  question,
  result,
  onMet,
  busy,
  earlier,
}: {
  question: AskedQuestion;
  result: AskedResult;
  onMet?: (met: boolean[]) => void;
  busy?: boolean;
  /** The letter of the part it follows, in an exercise. */
  earlier?: string;
}) {
  if (result.verdict === null)
    return onMet ? (
      <Compare question={question} result={result} onMet={onMet} busy={busy ?? false} />
    ) : (
      <div className="sk-quiz-marks" data-verdict="open">
        <p className="sk-quiz-muted">
          {t("The student compares this one, and hasn't yet.")}
        </p>
        <RightAnswer question={question} result={result} />
      </div>
    );
  const { met } = result;
  return (
    <div className="sk-quiz-marks" data-verdict={result.verdict} role="status">
      <Verdict verdict={result.verdict} found={result.self ? null : result.found} />
      {!result.self && (
        <Found question={question} found={result.found} earlier={earlier} />
      )}
      {result.notes.map(({ choice, note }) => (
        <p key={choice}>
          <TextWithMath text={note} />
        </p>
      ))}
      {met && result.points.length > 0 && (
        <ul className="sk-quiz-points">
          {result.points.map((point, n) => (
            <Point key={n} point={point} met={met[n] ?? false} />
          ))}
        </ul>
      )}
      {(result.verdict !== "right" || question.kind === "short") && (
        <RightAnswer question={question} result={result} />
      )}
      {result.solution && (
        <p className="sk-quiz-why">
          <TextWithMath text={result.solution} />
        </p>
      )}
    </div>
  );
}

/** An answer code can't mark: the right one beside it, and what the student's own has of it. */
function Compare({
  question,
  result,
  onMet,
  busy,
}: {
  question: AskedQuestion;
  result: AskedResult;
  onMet: (met: boolean[]) => void;
  busy: boolean;
}) {
  const { points } = result;
  const [met, setMet] = useState(() => points.map(() => false));
  const made = met.filter(Boolean).length;
  return (
    <div className="sk-quiz-compare">
      <p className="sk-quiz-compare-title">{t("Compare your answer")}</p>
      <Found question={question} found={result.found} />
      <RightAnswer question={question} result={result} />
      {result.solution && (
        <p className="sk-quiz-why">
          <TextWithMath text={result.solution} />
        </p>
      )}
      {points.length > 0 ? (
        <>
          <p className="sk-quiz-muted sk-quiz-small">
            {t("Tick what your answer has")}
          </p>
          {points.map((point, n) => (
            <button
              key={n}
              type="button"
              role="checkbox"
              aria-checked={met[n]}
              className="sk-quiz-tick"
              onClick={() => setMet(met.map((one, at) => (at === n ? !one : one)))}
            >
              <span className="sk-quiz-tick-box" aria-hidden>
                {met[n] && <Check size={12} />}
              </span>
              <span className="sk-quiz-grow">
                <TextWithMath text={point} />
              </span>
            </button>
          ))}
          <div className="sk-quiz-actions">
            <button
              type="button"
              className="sk-quiz-button"
              data-primary
              disabled={busy}
              onClick={() => onMet(met)}
            >
              {t("Save {made} of {count}", { made, count: points.length })}
            </button>
          </div>
        </>
      ) : (
        <div className="sk-quiz-actions">
          <button
            type="button"
            className="sk-quiz-button"
            disabled={busy}
            onClick={() => onMet([false])}
          >
            {t("Mine is different")}
          </button>
          <button
            type="button"
            className="sk-quiz-button"
            data-primary
            disabled={busy}
            onClick={() => onMet([true])}
          >
            {t("Mine matches")}
          </button>
        </div>
      )}
    </div>
  );
}
