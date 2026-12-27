import {
  isWorked,
  type AskedKey,
  type AskedQuestion,
  type QuizMasterKey,
  type QuizMasterQuestion,
  type QuizMasterResult,
  type WorkedFound,
} from "@scholarkit/contracts";
import { formatList, t, tn } from "@scholarkit/i18n";
import { Check, CircleDashed, CircleDot, X } from "lucide-react";
import { Tex, TextWithMath } from "./Tex";
import { WorkedAnswerShown } from "./worked/Worked";
import { Evidence, followedWords, isUndecided } from "./worked/words";

const VERDICT = {
  right: { icon: Check, word: () => t("Right") },
  partly: { icon: CircleDot, word: () => t("Partly right") },
  wrong: { icon: X, word: () => t("Not quite") },
};

/** Right, partly right or not quite, over how an answer was marked. */
export function Verdict({
  verdict,
  found,
}: {
  verdict: keyof typeof VERDICT;
  found?: WorkedFound | null;
}) {
  const { icon: Icon, word } = isUndecided(found)
    ? { icon: CircleDashed, word: () => t("Not decided") }
    : found?.followed
      ? { icon: Check, word: () => followedWords().title }
      : VERDICT[verdict];
  return (
    <div className="sk-quiz-marks-title">
      <Icon size={16} aria-hidden />
      {word()}
    </div>
  );
}

/** What an engine found in the work, and what it was checked against. */
export function Found({
  question,
  found,
  earlier,
}: {
  question: QuizMasterQuestion | AskedQuestion;
  found: WorkedFound | null;
  /** The letter of the part it follows. */
  earlier?: string;
}) {
  if (!found || !isWorked(question)) return null;
  return (
    <>
      {found.followed && <p>{followedWords(earlier).why}</p>}
      {found.evidence && <Evidence question={question} found={found.evidence} />}
    </>
  );
}

/** A marking point, and whether the answer made it. */
export function Point({ point, met }: { point: string; met: boolean }) {
  return (
    <li data-met={met}>
      {met ? (
        <Check size={14} aria-label={t("Made")} />
      ) : (
        <X size={14} aria-label={t("Missing")} />
      )}
      <span>
        <TextWithMath text={point} />
      </span>
    </li>
  );
}

/** The right answer, in words, where the answer itself doesn't show it. */
export function RightAnswer({
  question,
  result,
}: {
  question: QuizMasterQuestion | AskedQuestion;
  result: { key: QuizMasterKey | AskedKey };
}) {
  const key = result.key;
  if (isWorked(key)) return <WorkedAnswerShown question={question} answer={key} />;
  if (key.kind === "number") {
    // A number without a unit has no space after it.
    const value = key.unit
      ? t("{value} {unit}", { value: key.value, unit: key.unit })
      : String(key.value);
    return (
      <p className="sk-quiz-answer">
        {key.tolerance > 0
          ? t("The answer: {value}, give or take {tolerance}.", {
              value,
              tolerance: key.tolerance,
            })
          : t("The answer: {value}.", { value })}
      </p>
    );
  }
  if (key.kind === "blanks")
    return (
      <p className="sk-quiz-answer">
        {tn(key.answers.length, "The answer:", "The answers:")}{" "}
        <TextWithMath text={formatList(key.answers.map(([first]) => first ?? ""))} />
      </p>
    );
  if (key.kind === "equation")
    return (
      <p className="sk-quiz-answer">
        {t("The answer:")} <Tex latex={key.latex} />
      </p>
    );
  if (key.kind === "short" || key.kind === "sketch")
    // A teacher may give the marking points alone.
    return !key.text.trim() ? null : (
      <p className="sk-quiz-answer">
        {t("A good answer:")} <TextWithMath text={key.text} />
      </p>
    );
  if (key.kind === "order" && question.kind === "order")
    return (
      <div className="sk-quiz-answer">
        {t("The right order:")}
        <ol>
          {key.order.map((item) => (
            <li key={item}>
              <TextWithMath text={question.items[item]!} />
            </li>
          ))}
        </ol>
      </div>
    );
  if (key.kind === "match" && question.kind === "match")
    return (
      <div className="sk-quiz-answer">
        {t("The right pairs:")}
        <ul>
          {key.matched.map((right, n) => (
            <li key={n}>
              <TextWithMath text={question.left[n]!} /> →{" "}
              <TextWithMath text={question.right[right]!} />
            </li>
          ))}
        </ul>
      </div>
    );
  if (key.kind === "label" && question.kind === "label")
    return (
      <div className="sk-quiz-answer">
        {t("The right labels:")}
        <ul>
          {key.placed.map((label, n) => (
            <li key={n}>
              <TextWithMath
                text={t("Gap {number}: {label}", {
                  number: n + 1,
                  label: question.labels[label]!,
                })}
              />
            </li>
          ))}
        </ul>
      </div>
    );
  return null;
}

/** How an answer was marked: right, partly or not, why, point by point, and the right answer. */
export function Marks({
  question,
  result,
  showAnswer = true,
  earlier,
}: {
  question: QuizMasterQuestion;
  result: QuizMasterResult;
  /** False while a second try is still open: the right answer would give it away. */
  showAnswer?: boolean;
  /** The letter of the part it follows, in a problem in parts. */
  earlier?: string;
}) {
  const pointsShown =
    result.points.length > 1 || question.kind === "short" || question.kind === "sketch";
  return (
    <div
      className="sk-quiz-marks"
      data-verdict={isUndecided(result.found) ? "open" : result.verdict}
      role="status"
    >
      <Verdict verdict={result.verdict} found={result.found} />
      <Found question={question} found={result.found} earlier={earlier} />
      {result.note && (
        <p>
          <TextWithMath text={result.note} />
        </p>
      )}
      {pointsShown && (
        <ul className="sk-quiz-points">
          {result.points.map((one, n) => (
            <Point key={n} point={one.point} met={one.met} />
          ))}
        </ul>
      )}
      {showAnswer && result.verdict !== "right" && (
        <RightAnswer question={question} result={result} />
      )}
      {showAnswer && result.why && (
        <p className="sk-quiz-why">
          <TextWithMath text={result.why} />
        </p>
      )}
    </div>
  );
}
