import { useState } from "react";
import { Check as CheckIcon, Layers, LoaderCircle } from "lucide-react";
import type { PrimerCardInput } from "@scholarkit/contracts";
import { t } from "@scholarkit/i18n";

/** Adds cards to the course's deck, made the first time; Practice's results keep a missed question. */
export type KeepCards = (cards: PrimerCardInput[]) => Promise<void>;

/** "Keep as a card" by a question a practice missed; it says Kept once it is in the deck. */
export function KeepCard({
  card,
  onKeep,
}: {
  card: PrimerCardInput;
  onKeep: KeepCards;
}) {
  const [state, setState] = useState<"idle" | "saving" | "kept" | "failed">("idle");
  if (state === "kept")
    return (
      <span className="ml-2 inline-flex items-center gap-0.5 text-xs text-muted-foreground">
        <CheckIcon className="size-3" aria-hidden />
        {t("Kept as a card")}
      </span>
    );
  return (
    <button
      type="button"
      className="ml-2 inline-flex items-center gap-1 text-xs text-[var(--tint-foreground)] underline underline-offset-2 disabled:opacity-60"
      disabled={state === "saving"}
      onClick={() => {
        setState("saving");
        onKeep([card]).then(
          () => setState("kept"),
          () => setState("failed"),
        );
      }}
    >
      {state === "saving" ? (
        <LoaderCircle className="size-3 animate-spin" aria-hidden />
      ) : (
        <Layers className="size-3" aria-hidden />
      )}
      {state === "failed" ? t("Couldn't keep it. Try again") : t("Keep as a card")}
    </button>
  );
}
