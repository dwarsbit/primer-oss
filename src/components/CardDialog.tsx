import { useState } from "react";
import type { PrimerCard, PrimerCardInput, PrimerDeck } from "@scholarkit/contracts";
import {
  BUTTON,
  Dialog,
  PRIMARY_BUTTON,
  QUIET_BUTTON,
  messageOf,
} from "@scholarkit/editor/components/Dialog";
import { Select } from "@scholarkit/editor/components/Select";
import { cn } from "@scholarkit/editor/lib/cn";
import { t } from "@scholarkit/i18n";

export const FIELD =
  "w-full rounded-md border bg-background px-2.5 py-1.5 text-[13px] outline-none focus:border-ring";
/** The Select's value for no topic. */
const NO_TOPIC = "\u0000none";

/**
 * Write a card, or change one: its front and back, its topic, and, for one that is kept, its
 * deck, Suspend and Delete.
 */
export function CardDialog({
  card,
  deck,
  decks,
  topics,
  onAdd,
  onChange,
  onRemove,
  onClose,
}: {
  /** The card to change; null writes a new one. */
  card: PrimerCard | null;
  /** The deck a new card goes to. */
  deck: PrimerDeck;
  decks: PrimerDeck[];
  /** The topics of the deck's course, by name. */
  topics: string[];
  onAdd: (card: PrimerCardInput) => Promise<void>;
  onChange: (
    card: PrimerCard,
    change: Partial<
      Pick<PrimerCard, "front" | "back" | "topic" | "deck" | "suspended">
    >,
  ) => Promise<void>;
  onRemove: (card: PrimerCard) => Promise<void>;
  onClose: () => void;
}) {
  const [front, setFront] = useState(card?.front ?? "");
  const [back, setBack] = useState(card?.back ?? "");
  const [topic, setTopic] = useState(card?.topic ?? NO_TOPIC);
  const [moveTo, setMoveTo] = useState(card?.deck ?? deck.id);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [another, setAnother] = useState(0);

  const run = async (work: () => Promise<void>, close = true) => {
    setBusy(true);
    setProblem(null);
    try {
      await work();
      if (close) onClose();
    } catch (error) {
      setProblem(messageOf(error));
    } finally {
      setBusy(false);
    }
  };
  const chosenTopic = topic === NO_TOPIC ? null : topic;
  const topicOptions = [
    { value: NO_TOPIC, label: t("No topic") },
    ...[...new Set([...topics, ...(card?.topic ? [card.topic] : [])])].map((name) => ({
      value: name,
      label: name,
    })),
  ];

  return (
    <Dialog
      title={card ? t("Card") : t("Write a card")}
      onClose={onClose}
      className="card-dialog"
    >
      <form
        className="mt-3 flex flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (!front.trim()) return;
          if (card)
            void run(() =>
              onChange(card, {
                front: front.trim(),
                back: back.trim(),
                topic: chosenTopic,
                ...(moveTo !== card.deck ? { deck: moveTo } : {}),
              }),
            );
          else
            void run(async () => {
              await onAdd({
                front: front.trim(),
                back: back.trim(),
                topic: chosenTopic,
              });
              // Ready for the next one.
              setFront("");
              setBack("");
              setAnother((n) => n + 1);
            }, false);
        }}
      >
        <label className="flex flex-col gap-1 text-xs font-medium">
          {t("Front")}
          <textarea
            key={another}
            autoFocus
            rows={3}
            className={FIELD}
            value={front}
            placeholder={t("A question, or a term")}
            onChange={(event) => setFront(event.target.value)}
          />
        </label>
        <label className="flex flex-col gap-1 text-xs font-medium">
          {t("Back")}
          <textarea
            rows={4}
            className={FIELD}
            value={back}
            placeholder={t("The answer. $…$ for maths.")}
            onChange={(event) => setBack(event.target.value)}
          />
        </label>
        <div className="flex flex-wrap gap-3">
          {(topics.length > 0 || card?.topic) && (
            <label className="flex min-w-40 flex-1 flex-col gap-1 text-xs font-medium">
              {t("Topic")}
              <Select
                className="h-7 w-full rounded-md border bg-background px-2 text-[13px]"
                aria-label={t("Topic")}
                value={topic}
                options={topicOptions}
                onChange={setTopic}
              />
            </label>
          )}
          {card && decks.length > 1 && (
            <label className="flex min-w-40 flex-1 flex-col gap-1 text-xs font-medium">
              {t("Deck")}
              <Select
                className="h-7 w-full rounded-md border bg-background px-2 text-[13px]"
                aria-label={t("Deck")}
                value={moveTo}
                options={decks.map((one) => ({ value: one.id, label: one.name }))}
                onChange={setMoveTo}
              />
            </label>
          )}
        </div>
        {problem && <p className="text-xs text-destructive">{problem}</p>}
        {!card && another > 0 && (
          <p className="text-xs text-muted-foreground">
            {t("Kept. Write the next one, or close.")}
          </p>
        )}
        <div className="flex items-center gap-2 pt-1">
          {card && (
            <>
              <button
                type="button"
                className={cn(QUIET_BUTTON, "text-destructive hover:text-destructive")}
                disabled={busy}
                onClick={() => void run(() => onRemove(card))}
              >
                {t("Delete")}
              </button>
              <button
                type="button"
                className={QUIET_BUTTON}
                disabled={busy}
                onClick={() =>
                  void run(() => onChange(card, { suspended: !card.suspended }))
                }
              >
                {card.suspended ? t("Take back into review") : t("Suspend")}
              </button>
            </>
          )}
          <span className="flex-1" />
          <button type="button" className={BUTTON} onClick={onClose}>
            {card ? t("Cancel") : t("Done")}
          </button>
          <button
            type="submit"
            className={PRIMARY_BUTTON}
            disabled={busy || !front.trim()}
          >
            {card ? t("Save") : t("Keep card")}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
