import { useEffect, useMemo, useState, type ReactNode } from "react";
import { LoaderCircle } from "lucide-react";
import type { QuizAttempt } from "@scholarkit/contracts";
import { messageOf, PRIMARY_BUTTON } from "@scholarkit/editor/components/Dialog";
import { t, tn } from "@scholarkit/i18n";
import { TextWithMath } from "@scholarkit/quiz";
import { missedCards } from "@/lib/keep";
import { server } from "@/lib/server";
import { go } from "@/lib/views";

/** What a student missed in a teacher's quiz, to keep as cards in a deck of its own. */
export function KeepMissed({
  attempt: id,
  header,
  onKept,
}: {
  attempt: string;
  header: (title: ReactNode, detail?: ReactNode) => ReactNode;
  /** The deck is there: the decks and counts load again. */
  onKept: () => Promise<unknown>;
}) {
  const [attempt, setAttempt] = useState<QuizAttempt | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let live = true;
    server.quizTry(id).then(
      (found) => live && setAttempt(found),
      (error: unknown) => live && setProblem(messageOf(error)),
    );
    return () => {
      live = false;
    };
  }, [id]);
  const { cards, left } = useMemo(
    () => (attempt ? missedCards(attempt) : { cards: [], left: 0 }),
    [attempt],
  );

  if (!attempt)
    return (
      <>
        {header(t("Keep what you missed"))}
        <div className="grid flex-1 place-items-center p-6 text-[13px] text-muted-foreground">
          {problem ?? (
            <LoaderCircle className="size-5 animate-spin" aria-label={t("Loading")} />
          )}
        </div>
      </>
    );
  const keep = async () => {
    setBusy(true);
    setProblem(null);
    try {
      const deck = await server.newDeck({ name: attempt.quiz.title });
      await server.addCards(deck.id, cards);
      await onKept();
      go({ kind: "cards", deck: deck.id });
    } catch (error) {
      setProblem(messageOf(error));
      setBusy(false);
    }
  };
  return (
    <>
      {header(t("Keep what you missed"), attempt.quiz.title)}
      <div className="page-body">
        <div className="practice-page grid gap-4 text-[13px]">
          {cards.length === 0 ? (
            <p className="text-muted-foreground">
              {left > 0
                ? t(
                    "What you missed is a picture, a drawing or a proof, and a card can't hold one. Look at it again in the quiz.",
                  )
                : t("You missed nothing in this quiz, so there is nothing to keep.")}
            </p>
          ) : (
            <>
              <div>
                <h2 className="text-[15px] font-semibold">
                  {tn(
                    cards.length,
                    "Keep the one you missed as a card",
                    "Keep the {count} you missed as cards",
                  )}
                </h2>
                <p className="mt-1 text-muted-foreground">
                  {t(
                    "They go in a deck of their own, and Review brings each back before you forget it.",
                  )}
                  {left > 0 &&
                    ` ${tn(
                      left,
                      "One is about a picture, a drawing or a proof, so it stays out.",
                      "{count} are about a picture, a drawing or a proof, so they stay out.",
                    )}`}
                </p>
              </div>
              <ul className="grid gap-2">
                {cards.map((card, n) => (
                  <li key={n} className="rounded-lg border px-3.5 py-3">
                    <p className="font-medium whitespace-pre-wrap">
                      <TextWithMath text={card.front} />
                    </p>
                    <p className="mt-2 border-t pt-2 whitespace-pre-wrap text-muted-foreground">
                      <TextWithMath text={card.back ?? ""} />
                    </p>
                  </li>
                ))}
              </ul>
              {problem && <p className="text-destructive">{problem}</p>}
              <button
                type="button"
                className={`${PRIMARY_BUTTON} justify-self-start`}
                disabled={busy}
                onClick={() => void keep()}
              >
                {tn(cards.length, "Keep one card", "Keep {count} cards")}
              </button>
            </>
          )}
        </div>
      </div>
    </>
  );
}
