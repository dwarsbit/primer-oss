import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { ArrowUpRight, Info, Keyboard, LoaderCircle, X } from "lucide-react";
import type {
  PrimerCard,
  PrimerCardSource,
  PrimerDeck,
  PrimerRating,
} from "@scholarkit/contracts";
import {
  BUTTON,
  PRIMARY_BUTTON,
  messageOf,
} from "@scholarkit/editor/components/Dialog";
import { cn } from "@scholarkit/editor/lib/cn";
import { t, tn } from "@scholarkit/i18n";
import { TextWithMath } from "@scholarkit/quiz";
import type { Course } from "@scholarkit/degree/year";
import { RATINGS, afterReview, previews, waitLabel } from "@/lib/cards";
import { courseColor } from "@/lib/labels";
import { server } from "@/lib/server";
import { openTab } from "@/lib/use-open-source";
import { binderItemAddress } from "@scholarkit/editor/references/binders";

const RATING_LABELS: Record<PrimerRating, () => string> = {
  again: () => t("Again"),
  hard: () => t("Hard"),
  good: () => t("Good"),
  easy: () => t("Easy"),
};

/** What a card's source is called on the card and in the list. */
export function sourceLabel(source: PrimerCardSource | null): string {
  if (source?.addedBy) return t("Added by {app}", { app: source.addedBy });
  switch (source?.kind) {
    case "practice":
      return t("Kept from practice");
    case "binder":
      return t("Binder highlight");
    case "cursive":
      return t("Cursive flashcard");
    case "drafted":
      return t("Drafted from notes");
    case "anki":
      return t("From Anki");
    case "template":
      return source.label
        ? t("From the template {template}", { template: source.label })
        : t("From a template");
    default:
      return t("Written by you");
  }
}

/** Opens what a card rests on: the Binder item or the Cursive page. */
export function openCardSource(link: NonNullable<PrimerCardSource["link"]>) {
  if (link.app === "binder")
    openTab(
      binderItemAddress({
        id: link.project,
        path: link.file,
        name: "",
        item: "",
        version: "",
      }),
    );
  else
    openTab(
      `/cursive/projects/${encodeURIComponent(link.project)}?${new URLSearchParams({
        page: link.file,
      }).toString()}`,
    );
}

/** One card's text: Markdown-like plain text with $…$ for maths, its lines kept. */
export function CardText({ text }: { text: string }) {
  return (
    <div className="whitespace-pre-wrap">
      <TextWithMath text={text} />
    </div>
  );
}

/**
 * Review: the cards due now, one at a time. Space shows the answer, 1 to 4 grade it; each button
 * says when the card comes back. A card due again within the hour (a learning step) comes back in
 * this session. Each answer is sent at once; one that couldn't be is sent again at the end.
 */
export function Review({
  deck,
  decks,
  courses,
  menu,
  onReviewed,
  onClose,
}: {
  /** Only this deck's cards; null for every deck. */
  deck: string | null;
  decks: PrimerDeck[];
  courses: Course[];
  menu: ReactNode;
  /** After an answer is kept, also when the person has gone on to another page by then. */
  onReviewed: () => void;
  onClose: (reviewed: number) => void;
}) {
  const [queue, setQueue] = useState<PrimerCard[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [total, setTotal] = useState(0);
  const [done, setDone] = useState(0);
  const [shown, setShown] = useState(false);
  const [now, setNow] = useState(() => new Date());
  // When each button brings the card back, with the card it is for.
  const [previewed, setPreviewed] = useState<{
    card: string;
    next: Record<PrimerRating, Date>;
  } | null>(null);
  const [unsent, setUnsent] = useState<
    Array<{ card: string; rating: PrimerRating; at: string }>
  >([]);
  const [sending, setSending] = useState(false);

  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    server.cards({ due: true }).then(
      (cards) => {
        if (!live) return;
        const mine = deck ? cards.filter((card) => card.deck === deck) : cards;
        setQueue(mine);
        setTotal(mine.length);
      },
      (error: unknown) => live && setProblem(messageOf(error)),
    );
    return () => {
      live = false;
    };
  }, [deck, attempt]);

  // The card to show: the first one due now, else the one due soonest (a learning step).
  const card = useMemo(() => {
    if (!queue?.length) return null;
    return (
      queue.find((one) => one.state === "new" || new Date(one.due) <= now) ?? queue[0]
    );
  }, [queue, now]);

  const next = card && previewed?.card === card.id ? previewed.next : null;
  useEffect(() => {
    if (!card) return;
    let current = true;
    void previews(card, new Date()).then(
      (found) => current && setPreviewed({ card: card.id, next: found }),
    );
    return () => {
      current = false;
    };
  }, [card]);

  const send = useCallback(
    async (reviews: Array<{ card: string; rating: PrimerRating; at: string }>) => {
      try {
        const answer = await server.review({ reviews });
        // The server's card replaces the one the queue holds, for its next preview.
        setQueue(
          (current) =>
            current?.map(
              (one) => answer.cards.find((fresh) => fresh.id === one.id) ?? one,
            ) ?? current,
        );
        onReviewed();
        return true;
      } catch {
        setUnsent((current) => [...current, ...reviews]);
        return false;
      }
    },
    [onReviewed],
  );

  const rate = useCallback(
    (rating: PrimerRating) => {
      if (!card || !shown || !next) return;
      const at = new Date();
      const answered: PrimerCard = {
        ...card,
        due: next[rating].toISOString(),
        state: card.state === "new" ? "learning" : card.state,
      };
      setQueue((current) => (current ? afterReview(current, answered, at) : current));
      setDone((n) => n + 1);
      setShown(false);
      setNow(at);
      void send([{ card: card.id, rating, at: at.toISOString() }]);
    },
    [card, shown, next, send],
  );

  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (
        event.target instanceof HTMLElement &&
        event.target.closest("input, textarea")
      )
        return;
      if (event.key === "Escape") onClose(done);
      else if ((event.key === " " || event.key === "Enter") && !shown && card) {
        event.preventDefault();
        setShown(true);
      } else if (shown && /^[1-4]$/.test(event.key))
        rate(RATINGS[Number(event.key) - 1]);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [card, shown, rate, onClose, done]);

  // A learning step comes due while the page waits: look again every 15 seconds.
  useEffect(() => {
    if (!queue?.length) return;
    const timer = setInterval(() => setNow(new Date()), 15_000);
    return () => clearInterval(timer);
  }, [queue]);

  const deckOf = (id: string) => decks.find((one) => one.id === id) ?? null;
  const courseOf = (id: string) => {
    const found = deckOf(id);
    return found?.course
      ? (courses.find((one) => one.path === found.course) ?? null)
      : null;
  };

  const header = (
    <header className="flex h-11 flex-none items-center gap-3 border-b px-3">
      {menu}
      <button
        type="button"
        className="grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground"
        aria-label={t("Close review")}
        onClick={() => onClose(done)}
      >
        <X className="size-4" aria-hidden />
      </button>
      <h1 className="text-sm font-semibold">{t("Review")}</h1>
      {total > 0 && (
        <>
          <span className="text-xs text-muted-foreground tabular-nums">
            {t("{done} of {total}", { done: Math.min(done + 1, total), total })}
          </span>
          <div className="meter hidden w-40 sm:block" aria-hidden>
            <div
              className="bg-primary-fill"
              style={{ width: `${Math.min(100, (done / Math.max(1, total)) * 100)}%` }}
            />
          </div>
        </>
      )}
      <span className="ml-auto hidden items-center gap-1.5 text-xs text-muted-foreground md:flex">
        <Keyboard className="size-3.5" aria-hidden />
        {t("Space shows the answer · 1 to 4 to grade")}
      </span>
    </header>
  );

  if (problem)
    return (
      <>
        {header}
        <div className="grid flex-1 place-items-center p-6 text-center text-sm">
          <div>
            <p className="text-destructive">{problem}</p>
            <button
              type="button"
              className={cn(BUTTON, "mt-3")}
              onClick={() => {
                setProblem(null);
                setAttempt((n) => n + 1);
              }}
            >
              {t("Try again")}
            </button>
          </div>
        </div>
      </>
    );

  if (!queue)
    return (
      <>
        {header}
        <div className="grid flex-1 place-items-center text-muted-foreground">
          <LoaderCircle className="size-5 animate-spin" aria-label={t("Loading")} />
        </div>
      </>
    );

  if (!card)
    return (
      <>
        {header}
        <div className="grid flex-1 place-items-center p-6 text-center">
          <div className="max-w-sm">
            <h2 className="text-[17px] font-semibold">
              {done > 0 ? t("Done for now") : t("Nothing to review")}
            </h2>
            <p className="mt-1.5 text-[13px] text-muted-foreground">
              {done > 0
                ? tn(
                    done,
                    "You reviewed one card. Primer brings each back just before you'd forget it.",
                    "You reviewed {count} cards. Primer brings each back just before you'd forget it.",
                  )
                : t("No card is due. Add cards from your notes, or come back later.")}
            </p>
            {unsent.length > 0 && (
              <div className="mt-4 rounded-lg bg-muted p-3 text-left text-xs">
                <p>
                  {tn(
                    unsent.length,
                    "One answer couldn't be saved. Check your connection.",
                    "{count} answers couldn't be saved. Check your connection.",
                  )}
                </p>
                <button
                  type="button"
                  className={cn(BUTTON, "mt-2")}
                  disabled={sending}
                  onClick={async () => {
                    const again = unsent;
                    setUnsent([]);
                    setSending(true);
                    await send(again);
                    setSending(false);
                  }}
                >
                  {t("Save them again")}
                </button>
              </div>
            )}
            <button
              type="button"
              className={cn(PRIMARY_BUTTON, "mt-5")}
              disabled={unsent.length > 0}
              onClick={() => onClose(done)}
            >
              {t("Back to Today")}
            </button>
          </div>
        </div>
      </>
    );

  const course = courseOf(card.deck);
  const where = course?.title ?? deckOf(card.deck)?.name ?? "";
  const source = card.source;
  return (
    <>
      {header}
      <div className="page-body">
        <div className="mx-auto w-full max-w-[44rem] px-5 pt-12 pb-16">
          <article className="rounded-2xl border bg-card shadow-sm">
            <div className="px-7 pt-6 pb-5">
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                {course && (
                  <span
                    className="status-dot"
                    style={{ background: courseColor(course.color) }}
                    aria-hidden
                  />
                )}
                <span className="truncate">
                  {[where, card.topic].filter(Boolean).join(" · ")}
                </span>
                <span className="ml-auto flex-none rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium">
                  {sourceLabel(source)}
                </span>
              </div>
              <div className="mt-3 text-[19px] leading-snug font-semibold">
                <CardText text={card.front} />
              </div>
            </div>
            {shown && (
              <div className="border-t border-dashed px-7 pt-5 pb-6">
                {card.back.trim() && (
                  <div className="text-[15px] leading-relaxed">
                    <CardText text={card.back} />
                  </div>
                )}
                {source && (source.quote || source.link) && (
                  <div className="mt-4 rounded-r-lg border-l-[3px] border-primary-fill bg-tint-soft px-3.5 py-2.5 text-[13px]">
                    <div className="flex items-center gap-2 text-tint-foreground">
                      <span className="min-w-0 flex-1 truncate">
                        {source.label || sourceLabel(source)}
                      </span>
                      {source.link && (
                        <button
                          type="button"
                          className="flex flex-none items-center gap-1 hover:underline"
                          onClick={() => openCardSource(source.link!)}
                        >
                          {source.link.app === "binder"
                            ? t("Open in Binder")
                            : t("Open in Cursive")}
                          <ArrowUpRight className="size-3.5" aria-hidden />
                        </button>
                      )}
                    </div>
                    {source.quote && (
                      <p className="mt-1 italic">
                        {t("“{quote}”", { quote: source.quote })}
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}
          </article>

          {shown ? (
            <div className="mt-4 grid grid-cols-4 gap-2.5">
              {RATINGS.map((rating, n) => (
                <button
                  key={rating}
                  type="button"
                  className={cn(
                    "flex flex-col items-center rounded-xl border bg-card py-2 hover:bg-accent",
                    rating === "good" && "border-tint-edge bg-tint-soft",
                  )}
                  disabled={!next}
                  onClick={() => rate(rating)}
                >
                  <span
                    className={cn(
                      "text-[14px] font-semibold",
                      rating === "again" && "text-destructive",
                      rating === "good" && "text-tint-foreground",
                    )}
                  >
                    {RATING_LABELS[rating]()}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {next ? waitLabel(now, next[rating]) : "…"}
                  </span>
                  <span className="text-[10px] text-muted-foreground">{n + 1}</span>
                </button>
              ))}
            </div>
          ) : (
            <div className="mt-4 flex justify-center">
              <button
                type="button"
                className={cn(PRIMARY_BUTTON, "min-w-48")}
                onClick={() => setShown(true)}
              >
                {t("Show answer")}
              </button>
            </div>
          )}

          {shown && (
            <p className="mt-4 flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
              <Info className="size-3.5 flex-none" aria-hidden />
              {source?.kind === "practice"
                ? t(
                    "You missed this in practice. Primer brings it back just before you'd forget it.",
                  )
                : t("Primer brings each card back just before you'd forget it.")}
            </p>
          )}
        </div>
      </div>
    </>
  );
}
