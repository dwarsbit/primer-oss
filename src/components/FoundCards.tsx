import { useEffect, useState, type ReactNode } from "react";
import { LoaderCircle } from "lucide-react";
import type { PrimerCardInput } from "@scholarkit/contracts";
import {
  BUTTON,
  Dialog,
  PRIMARY_BUTTON,
  messageOf,
} from "@scholarkit/editor/components/Dialog";
import { t, tn } from "@scholarkit/i18n";
import type { FoundCard } from "@/lib/sources";
import { FIELD } from "./CardDialog";

/**
 * Cards found somewhere, to check before they are kept: each ticked, with its front to change
 * where it needs it. Keep adds the ticked ones to the deck.
 */
export function FoundCards({
  title,
  intro,
  load,
  empty,
  ticked = true,
  before,
  onKeep,
  onClose,
}: {
  title: string;
  intro?: string;
  /** Finds the cards; null waits, as for a choice in `before`. */
  load: (() => Promise<FoundCard[]>) | null;
  /** What to say when none are found. */
  empty: string;
  /** Whether each starts ticked. */
  ticked?: boolean;
  /** Above the list, such as a topic to pick. */
  before?: ReactNode;
  onKeep: (cards: PrimerCardInput[]) => Promise<void>;
  onClose: () => void;
}) {
  // What the last load found, or why it failed, with the load: a new one shows as loading.
  const [result, setResult] = useState<{
    load: () => Promise<FoundCard[]>;
    found: FoundCard[] | null;
    problem: string | null;
  } | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [fronts, setFronts] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const current = result && result.load === load ? result : null;
  const found = current?.found ?? null;
  const problem = current?.problem ?? null;

  useEffect(() => {
    if (!load) return;
    let live = true;
    load().then(
      (cards) => {
        if (!live) return;
        setResult({ load, found: cards, problem: null });
        setPicked(new Set(ticked ? cards.map((one) => one.key) : []));
        setFronts(Object.fromEntries(cards.map((one) => [one.key, one.card.front])));
      },
      (error: unknown) => {
        if (live) setResult({ load, found: null, problem: messageOf(error) });
      },
    );
    return () => {
      live = false;
    };
  }, [load, ticked]);

  const chosen = (found ?? []).filter(
    (one) => picked.has(one.key) && fronts[one.key]?.trim(),
  );

  return (
    <Dialog title={title} onClose={onClose} className="found-dialog">
      {intro && <p className="mt-1 text-xs text-muted-foreground">{intro}</p>}
      {before}
      <div className="mt-3 max-h-[55vh] min-h-24 overflow-y-auto rounded-lg border">
        {problem ? (
          <p className="p-4 text-[13px] text-destructive">{problem}</p>
        ) : !load ? null : !found ? (
          <div className="grid h-24 place-items-center text-muted-foreground">
            <LoaderCircle className="size-5 animate-spin" aria-label={t("Loading")} />
          </div>
        ) : found.length === 0 ? (
          <p className="p-4 text-[13px] text-muted-foreground">{empty}</p>
        ) : (
          <ul className="divide-y">
            {found.map((one) => (
              <li key={one.key} className="flex items-start gap-2.5 px-3 py-2.5">
                <input
                  type="checkbox"
                  className="mt-1.5 accent-[var(--primary-fill)]"
                  aria-label={t("Keep this card")}
                  checked={picked.has(one.key)}
                  onChange={(event) =>
                    setPicked((current) => {
                      const next = new Set(current);
                      if (event.target.checked) next.add(one.key);
                      else next.delete(one.key);
                      return next;
                    })
                  }
                />
                <div className="min-w-0 flex-1">
                  <input
                    className={FIELD}
                    aria-label={t("Front")}
                    value={fronts[one.key] ?? ""}
                    onChange={(event) =>
                      setFronts((current) => ({
                        ...current,
                        [one.key]: event.target.value,
                      }))
                    }
                  />
                  {one.card.back && (
                    <p className="mt-1 line-clamp-3 px-0.5 text-xs whitespace-pre-wrap text-muted-foreground">
                      {one.card.back}
                    </p>
                  )}
                  <p className="mt-0.5 px-0.5 text-[11px] text-muted-foreground">
                    {[one.where, one.card.topic].filter(Boolean).join(" · ")}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
      {failed && (
        <p className="mt-2 text-[13px] text-destructive" role="alert">
          {failed}
        </p>
      )}
      <div className="mt-3 flex items-center gap-2">
        {found && found.length > 1 && (
          <button
            type="button"
            className="text-xs text-muted-foreground hover:text-foreground"
            onClick={() =>
              setPicked(
                picked.size === found.length
                  ? new Set()
                  : new Set(found.map((one) => one.key)),
              )
            }
          >
            {picked.size === found.length ? t("Untick all") : t("Tick all")}
          </button>
        )}
        <span className="flex-1" />
        <button type="button" className={BUTTON} onClick={onClose}>
          {t("Cancel")}
        </button>
        <button
          type="button"
          className={PRIMARY_BUTTON}
          disabled={busy || chosen.length === 0}
          onClick={async () => {
            setBusy(true);
            setFailed(null);
            try {
              await onKeep(
                chosen.map((one) => ({ ...one.card, front: fronts[one.key].trim() })),
              );
              onClose();
            } catch (error) {
              setFailed(messageOf(error));
            } finally {
              setBusy(false);
            }
          }}
        >
          {chosen.length === 0
            ? t("Keep cards")
            : tn(chosen.length, "Keep one card", "Keep {count} cards")}
        </button>
      </div>
    </Dialog>
  );
}
