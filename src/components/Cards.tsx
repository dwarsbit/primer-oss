import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  BookOpen,
  FileUp,
  Layers,
  LoaderCircle,
  PenLine,
  Plus,
  Search,
  Sparkles,
} from "lucide-react";
import type { PrimerCard, PrimerCardInput, PrimerDeck } from "@scholarkit/contracts";
import { useAccountPlan } from "@scholarkit/account-menu";
import {
  BUTTON,
  Dialog,
  PRIMARY_BUTTON,
  messageOf,
} from "@scholarkit/editor/components/Dialog";
import { Select } from "@scholarkit/editor/components/Select";
import { cn } from "@scholarkit/editor/lib/cn";
import { TextWithMath } from "@scholarkit/quiz";
import { t, tn } from "@scholarkit/i18n";
import { openContextMenu } from "@scholarkit/menu";
import type { Course, Topic } from "@scholarkit/degree/year";
import { readAnkiText } from "@/lib/anki";
import { isDueToday, nextLabel, oftenForgotten, strength } from "@/lib/cards";
import { cardsTask } from "@/lib/draft";
import { useDrafts } from "@/lib/draft-work";
import { courseColor } from "@/lib/labels";
import { server } from "@/lib/server";
import {
  flashcardsIn,
  highlightCard,
  highlightsPath,
  notesOf,
  readHighlights,
  readProject,
  readingsOf,
  topicForPage,
  type FoundCard,
} from "@/lib/sources";
import type { View } from "@/lib/views";
import { CardDialog, FIELD } from "./CardDialog";
import { FoundCards } from "./FoundCards";
import { QuizFailed } from "./QuizFailed";
import { sourceLabel } from "./Review";
import { Illustration } from "@scholarkit/illustrations";

type Filter = "all" | "due" | "new" | "forgotten" | "suspended";
type Adding = "write" | "binder" | "cursive" | "draft" | "anki";

/** The Select's value for a new deck. */
const NEW_DECK = "\u0000new";
/** A course without a deck yet, in the Select: its path after this. */
const COURSE = "\u0000course:";

/**
 * The cards of a deck: a deck a course, and decks of their own (a language's words). Filters,
 * search, and each card's topic, source, strength and next review; a card opens to change it.
 * Add cards writes one, or finds them in the course's notes and readings, drafts them from the
 * notes (Plus and Pro), or imports Anki's plain text.
 */
export function Cards({
  header,
  deckId,
  decks,
  courses,
  degree,
  onDecksChanged,
  onOpen,
}: {
  header: (title: string, detail: ReactNode, children: ReactNode) => ReactNode;
  deckId: string | null;
  decks: PrimerDeck[];
  courses: Course[];
  /** The open Waypoint degree, for the decks of its courses. */
  degree: string | null;
  onDecksChanged: () => Promise<PrimerDeck[]>;
  onOpen: (view: View) => void;
}) {
  const deck =
    decks.find((one) => one.id === deckId) ??
    (deckId ? null : (decks.find((one) => one.degree === degree) ?? decks[0] ?? null));
  const course = deck?.course
    ? (courses.find((one) => one.path === deck.course) ?? null)
    : null;
  // The cards loaded, with their deck's id: another deck's show as loading.
  const [loaded, setLoaded] = useState<{ deck: string; cards: PrimerCard[] } | null>(
    null,
  );
  const cards = deck && loaded?.deck === deck.id ? loaded.cards : null;
  const [problem, setProblem] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<PrimerCard | null>(null);
  const [adding, setAdding] = useState<Adding | null>(null);
  const drafting = useDrafts();
  const { ready } = drafting;
  // The drafts for this deck, as FoundCards loads them.
  const drafted = useMemo(
    () =>
      ready?.kind === "cards" && ready.deck === deck?.id
        ? () => Promise.resolve(ready.found)
        : null,
    [ready, deck?.id],
  );
  const [now] = useState(() => new Date());
  const [naming, setNaming] = useState(false);

  const load = useCallback(async () => {
    if (!deck) return;
    setProblem(null);
    try {
      setLoaded({ deck: deck.id, cards: await server.cards({ deck: deck.id }) });
    } catch (error) {
      setProblem(messageOf(error));
    }
  }, [deck?.id]); // eslint-disable-line react-hooks/exhaustive-deps -- the deck by its id
  const deckKey = deck?.id;
  useEffect(() => {
    if (!deckKey) return;
    let live = true;
    server.cards({ deck: deckKey }).then(
      (found) => live && setLoaded({ deck: deckKey, cards: found }),
      (error: unknown) => live && setProblem(messageOf(error)),
    );
    return () => {
      live = false;
    };
  }, [deckKey]);

  const counts = useMemo(() => {
    const all = cards ?? [];
    return {
      all: all.length,
      due: all.filter((card) => isDueToday(card, now)).length,
      new: all.filter((card) => card.state === "new" && !card.suspended).length,
      forgotten: all.filter(oftenForgotten).length,
      suspended: all.filter((card) => card.suspended).length,
    };
  }, [cards, now]);

  const shown = useMemo(() => {
    const words = query.trim().toLocaleLowerCase();
    return (cards ?? []).filter((card) => {
      if (filter === "due" && !isDueToday(card, now)) return false;
      if (filter === "new" && !(card.state === "new" && !card.suspended)) return false;
      if (filter === "forgotten" && !oftenForgotten(card)) return false;
      if (filter === "suspended" && !card.suspended) return false;
      return (
        !words ||
        `${card.front}\n${card.back}\n${card.topic ?? ""}`
          .toLocaleLowerCase()
          .includes(words)
      );
    });
  }, [cards, filter, query, now]);

  /** Picks a deck: a course's is made the first time it is picked. */
  const pick = async (value: string) => {
    if (value === NEW_DECK) setNaming(true);
    else if (value.startsWith(COURSE)) {
      const path = value.slice(COURSE.length);
      const of = courses.find((one) => one.path === path);
      if (!of || !degree) return;
      const made = await server.newDeck({ name: of.title, degree, course: path });
      await onDecksChanged();
      onOpen({ kind: "cards", deck: made.id });
    } else onOpen({ kind: "cards", deck: value });
  };

  const keep = async (found: PrimerCardInput[]) => {
    if (!deck) return;
    await server.addCards(deck.id, found);
    await Promise.all([load(), onDecksChanged()]);
  };

  const options = [
    ...courses.map((one) => {
      const mine = degree
        ? decks.find((d) => d.degree === degree && d.course === one.path)
        : undefined;
      return {
        value: mine ? mine.id : `${COURSE}${one.path}`,
        label: one.title,
        icon: (
          <span
            className="course-dot"
            style={{ background: courseColor(one.color) }}
            aria-hidden
          />
        ),
      };
    }),
    ...decks
      .filter((one) => !one.course || one.degree !== degree)
      .map((one) => ({
        value: one.id,
        label: one.name,
        icon: <Layers className="size-3.5 text-muted-foreground" aria-hidden />,
      })),
    {
      value: NEW_DECK,
      label: t("New deck…"),
      icon: <Plus className="size-3.5" aria-hidden />,
    },
  ];

  const picker = (
    <Select
      className="h-7 max-w-56 rounded-md border bg-background px-2 text-[13px]"
      aria-label={t("Deck")}
      value={deck?.id ?? ""}
      placeholder={t("Pick a deck")}
      options={options}
      onChange={(value) =>
        void pick(value).catch((error) => setProblem(messageOf(error)))
      }
    />
  );

  return (
    <>
      {header(
        t("Cards"),
        <span className="flex items-center gap-2">
          {picker}
          {cards && (
            <span className="hidden text-xs text-muted-foreground sm:inline">
              {tn(cards.length, "One card", "{count} cards")}
            </span>
          )}
        </span>,
        deck && <AddCards course={course} onPick={setAdding} />,
      )}
      <div className="page-body">
        {!deck ? (
          <NoDeck courses={courses} onPick={(value) => void pick(value)} />
        ) : (
          <div className={cn("px-5 pt-3 pb-10", cards?.length === 0 && "is-empty")}>
            <div className="flex flex-wrap items-center gap-1.5 pb-2">
              {(
                [
                  ["all", t("All"), counts.all],
                  ["due", t("Due today"), counts.due],
                  ["new", t("New"), counts.new],
                  ["forgotten", t("Often forgotten"), counts.forgotten],
                  ...(counts.suspended
                    ? [["suspended", t("Suspended"), counts.suspended] as const]
                    : []),
                ] as Array<readonly [Filter, string, number]>
              ).map(([key, label, count]) => (
                <button
                  key={key}
                  type="button"
                  className={cn(
                    "h-7 rounded-full border px-3 text-xs",
                    filter === key
                      ? "border-tint-edge bg-tint-soft font-medium text-tint-foreground"
                      : "hover:bg-accent",
                  )}
                  aria-pressed={filter === key}
                  onClick={() => setFilter(key)}
                >
                  {label} <span className="tabular-nums opacity-70">{count}</span>
                </button>
              ))}
              <label className="ml-auto flex h-7 items-center gap-1.5 rounded-md border px-2 text-xs focus-within:border-ring">
                <Search className="size-3.5 text-muted-foreground" aria-hidden />
                <input
                  className="w-40 bg-transparent outline-none"
                  placeholder={t("Search cards")}
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                />
              </label>
            </div>
            {problem ? (
              <p className="py-6 text-[13px] text-destructive">{problem}</p>
            ) : !cards ? (
              <div className="grid h-40 place-items-center text-muted-foreground">
                <LoaderCircle
                  className="size-5 animate-spin"
                  aria-label={t("Loading")}
                />
              </div>
            ) : cards.length === 0 ? (
              <div className="page-empty">
                <Illustration name="cards" width={160} className="mb-3" />
                <p className="text-[15px] font-semibold">
                  {t("No cards in this deck yet")}
                </p>
                <p className="mt-1 text-[13px] text-muted-foreground">
                  {course
                    ? t(
                        "Write them, or take them from your notes and readings with Add cards.",
                      )
                    : t("Write them, or import them from Anki with Add cards.")}
                </p>
              </div>
            ) : (
              <table className="cards-table w-full text-[13px]">
                <thead>
                  <tr>
                    <th>{t("Card")}</th>
                    <th className="max-lg:hidden">{t("Topic")}</th>
                    <th className="max-md:hidden">{t("From")}</th>
                    <th className="max-sm:hidden">{t("Strength")}</th>
                    <th>{t("Next review")}</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((card) => (
                    <tr
                      key={card.id}
                      tabIndex={0}
                      className={cn(card.suspended && "opacity-60")}
                      onClick={() => setOpen(card)}
                      onContextMenu={(event) =>
                        openContextMenu(event, [
                          { label: t("Edit…"), onSelect: () => setOpen(card) },
                          {
                            label: card.suspended
                              ? t("Take back into review")
                              : t("Suspend"),
                            onSelect: () =>
                              void server
                                .updateCard(card.id, { suspended: !card.suspended })
                                .then(() => Promise.all([load(), onDecksChanged()]))
                                .catch(() => {}),
                          },
                          "separator",
                          {
                            label: t("Delete"),
                            destructive: true,
                            onSelect: () =>
                              void server
                                .removeCard(card.id)
                                .then(() => Promise.all([load(), onDecksChanged()]))
                                .catch(() => {}),
                          },
                        ])
                      }
                      onKeyDown={(event) => {
                        if (event.key === "Enter") setOpen(card);
                      }}
                    >
                      <td className="max-w-0 truncate">
                        <TextWithMath text={card.front.split("\n")[0]} />
                      </td>
                      <td className="max-w-0 truncate text-muted-foreground max-lg:hidden">
                        {card.topic ?? ""}
                      </td>
                      <td className="max-md:hidden">
                        <span className="rounded-full border px-2 py-0.5 text-[11px] whitespace-nowrap text-muted-foreground">
                          {sourceLabel(card.source)}
                        </span>
                      </td>
                      <td className="max-sm:hidden">
                        <Strength value={strength(card)} />
                      </td>
                      <td
                        className={cn(
                          "whitespace-nowrap",
                          isDueToday(card, now)
                            ? "font-medium text-tint-foreground"
                            : "text-muted-foreground",
                        )}
                      >
                        {nextLabel(card, now)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {cards && cards.length > 0 && (
              <p className="pt-4 text-right text-xs text-muted-foreground">
                {t("Cards are free on every plan.")}
              </p>
            )}
          </div>
        )}
      </div>

      {deck && (open || adding === "write") && (
        <CardDialog
          card={open}
          deck={deck}
          decks={decks}
          topics={course?.topics.map((topic) => topic.title) ?? []}
          onAdd={async (card) => {
            await server.addCards(deck.id, [{ ...card, source: { kind: "written" } }]);
            await Promise.all([load(), onDecksChanged()]);
          }}
          onChange={async (card, change) => {
            await server.updateCard(card.id, change);
            await Promise.all([load(), onDecksChanged()]);
          }}
          onRemove={async (card) => {
            await server.removeCard(card.id);
            await Promise.all([load(), onDecksChanged()]);
          }}
          onClose={() => {
            setOpen(null);
            setAdding(null);
          }}
        />
      )}
      {naming && (
        <NewDeck
          onMake={async (name) => {
            const made = await server.newDeck({ name });
            await onDecksChanged();
            onOpen({ kind: "cards", deck: made.id });
          }}
          onClose={() => setNaming(false)}
        />
      )}
      {deck && course && adding === "draft" && (
        <DraftCards
          course={course}
          onDraft={async (topic) => {
            await drafting.start(cardsTask(deck.id, course, topic));
            setAdding(null);
          }}
          onClose={() => setAdding(null)}
        />
      )}
      {drafted && (
        <FoundCards
          title={t("Drafted cards")}
          intro={t("Change a question where it needs it, and tick the ones to keep.")}
          load={drafted}
          empty={t("No cards could be drafted on this topic.")}
          onKeep={async (found) => {
            await keep(found);
            drafting.kept();
          }}
          onClose={drafting.clear}
        />
      )}
      {deck && adding && adding !== "write" && adding !== "draft" && (
        <AddFrom
          adding={adding}
          course={course}
          onKeep={keep}
          onClose={() => setAdding(null)}
        />
      )}
    </>
  );
}

/** A deck of your own: its name. */
function NewDeck({
  onMake,
  onClose,
}: {
  onMake: (name: string) => Promise<void>;
  onClose: () => void;
}) {
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  return (
    <Dialog title={t("New deck")} onClose={onClose}>
      <form
        className="mt-3 flex flex-col gap-3"
        onSubmit={async (event) => {
          event.preventDefault();
          if (!name.trim()) return;
          setBusy(true);
          try {
            await onMake(name.trim());
            onClose();
          } catch (error) {
            setProblem(messageOf(error));
            setBusy(false);
          }
        }}
      >
        <input
          autoFocus
          className={FIELD}
          aria-label={t("Name")}
          placeholder={t("Such as Dutch words")}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        {problem && <p className="text-xs text-destructive">{problem}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className={BUTTON} onClick={onClose}>
            {t("Cancel")}
          </button>
          <button
            type="submit"
            className={PRIMARY_BUTTON}
            disabled={busy || !name.trim()}
          >
            {t("Make deck")}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

/** Five short bars, as many filled as the card is known. */
function Strength({ value }: { value: number }) {
  return (
    <span className="flex gap-[2px]" aria-label={t("{value} of 5", { value })}>
      {[0, 1, 2, 3, 4].map((n) => (
        <span
          key={n}
          className={cn(
            "h-3 w-1.5 rounded-[2px]",
            n < value ? "bg-primary-fill" : "bg-muted",
          )}
        />
      ))}
    </span>
  );
}

/** Without a deck: start one for a course, or one of your own. */
function NoDeck({
  courses,
  onPick,
}: {
  courses: Course[];
  onPick: (value: string) => void;
}) {
  return (
    <div className="is-empty px-5 pt-5">
      <div className="page-empty">
        <h2 className="text-[17px] font-semibold">
          {t("Keep what you learn on cards")}
        </h2>
        <p className="mt-1.5 text-[13px] text-muted-foreground">
          {t(
            "Primer brings each card back just before you'd forget it. Start a deck for a course, or one of your own. Cards are free on every plan.",
          )}
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          {courses.map((course) => (
            <button
              key={course.path}
              type="button"
              className={cn(BUTTON, "flex items-center gap-2")}
              onClick={() => onPick(`${COURSE}${course.path}`)}
            >
              <span
                className="course-dot"
                style={{ background: courseColor(course.color) }}
                aria-hidden
              />
              {course.title}
            </button>
          ))}
          <button
            type="button"
            className={cn(BUTTON, "flex items-center gap-2")}
            onClick={() => onPick(NEW_DECK)}
          >
            <Plus className="size-3.5" aria-hidden />
            {t("New deck")}
          </button>
        </div>
      </div>
    </div>
  );
}

/** The Add cards button and its menu. */
function AddCards({
  course,
  onPick,
}: {
  course: Course | null;
  onPick: (adding: Adding) => void;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const plan = useAccountPlan();
  useEffect(() => {
    if (!open) return;
    const away = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const key = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", key);
    };
  }, [open]);
  const items: Array<{
    id: Adding;
    icon: ReactNode;
    title: string;
    hint: string;
    badge?: string;
    hidden?: boolean;
  }> = [
    {
      id: "write",
      icon: <PenLine aria-hidden />,
      title: t("Write a card"),
      hint: t("A front and a back"),
    },
    {
      id: "binder",
      icon: <BookOpen aria-hidden />,
      title: t("From Binder highlights"),
      hint: t("Pick highlights from this course's readings"),
      hidden: !course,
    },
    {
      id: "cursive",
      icon: <Layers aria-hidden />,
      title: t("From Cursive flashcards"),
      hint: t("The flashcard blocks in your lecture notes"),
      hidden: !course,
    },
    {
      id: "draft",
      icon: <Sparkles aria-hidden />,
      title: t("Draft cards from my notes"),
      hint: t("You check every card before it's kept"),
      badge: !plan || plan === "free" ? t("Plus") : undefined,
      hidden: !course,
    },
    {
      id: "anki",
      icon: <FileUp aria-hidden />,
      title: t("Import from Anki"),
      hint: t("Notes in plain text (.txt)"),
    },
  ];
  return (
    <div ref={root} className="relative">
      <button
        type="button"
        className={cn(PRIMARY_BUTTON, "flex items-center gap-1.5")}
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen(!open)}
      >
        <Plus className="size-3.5" aria-hidden />
        {t("Add cards")}
      </button>
      {open && (
        <div
          role="menu"
          className="absolute top-9 right-0 z-30 w-80 rounded-xl bg-popover p-1.5 shadow-[var(--pop-shadow)]"
        >
          {items
            .filter((item) => !item.hidden)
            .map((item) => (
              <button
                key={item.id}
                type="button"
                role="menuitem"
                className="flex w-full items-start gap-3 rounded-lg px-2.5 py-2 text-left hover:bg-accent [&_svg]:size-4"
                onClick={() => {
                  setOpen(false);
                  onPick(item.id);
                }}
              >
                <span className="mt-0.5 grid size-7 flex-none place-items-center rounded-md border text-muted-foreground">
                  {item.icon}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] font-medium">{item.title}</span>
                  <span className="block text-xs text-muted-foreground">
                    {item.hint}
                  </span>
                </span>
                {item.badge && (
                  <span className="mt-0.5 rounded-full border border-tint-edge bg-tint-soft px-1.5 text-[11px] text-tint-foreground">
                    {item.badge}
                  </span>
                )}
              </button>
            ))}
        </div>
      )}
    </div>
  );
}

/** The topic to draft cards on. Writing them goes on after this closes. */
function DraftCards({
  course,
  onDraft,
  onClose,
}: {
  course: Course;
  /** Starts writing them, in the background. */
  onDraft: (topic: Topic) => Promise<void>;
  onClose: () => void;
}) {
  const [picked, setPicked] = useState(course.topics[0]?.id ?? "");
  const [starting, setStarting] = useState(false);
  const [failed, setFailed] = useState<unknown>(null);
  const topic = course.topics.find((one) => one.id === picked);
  return (
    <Dialog title={t("Draft cards from my notes")} onClose={onClose}>
      <p className="mt-1 text-xs text-muted-foreground">
        {t(
          "Primer writes cards on a topic from your lecture notes and readings. You check every card before it's kept.",
        )}
      </p>
      <Select
        className="mt-3 h-8 w-full rounded-md border bg-background px-2 text-[13px]"
        aria-label={t("Topic")}
        value={picked}
        options={course.topics.map((one) => ({ value: one.id, label: one.title }))}
        onChange={setPicked}
      />
      {failed !== null ? (
        <div className="mt-2 text-[13px]">
          <QuizFailed
            error={failed}
            onRetry={() => setFailed(null)}
            onClose={onClose}
          />
        </div>
      ) : (
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" className={BUTTON} onClick={onClose}>
            {t("Cancel")}
          </button>
          <button
            type="button"
            className={PRIMARY_BUTTON}
            disabled={!topic || starting}
            onClick={async () => {
              if (!topic) return;
              setStarting(true);
              try {
                await onDraft(topic);
              } catch (error) {
                setFailed(error);
                setStarting(false);
              }
            }}
          >
            {t("Draft cards")}
          </button>
        </div>
      )}
    </Dialog>
  );
}

/** Cards from somewhere: Binder highlights, Cursive flashcards, or Anki's text. */
function AddFrom({
  adding,
  course,
  onKeep,
  onClose,
}: {
  adding: Exclude<Adding, "write" | "draft">;
  course: Course | null;
  onKeep: (cards: PrimerCardInput[]) => Promise<void>;
  onClose: () => void;
}) {
  const [anki, setAnki] = useState<(() => Promise<FoundCard[]>) | null>(null);

  const binder = useCallback(async () => {
    if (!course) return [];
    const found: FoundCard[] = [];
    const byBinder = new Map<string, ReturnType<typeof readingsOf>>();
    for (const reading of readingsOf(course))
      byBinder.set(reading.binder, [...(byBinder.get(reading.binder) ?? []), reading]);
    for (const [binder, readings] of byBinder) {
      const pages = await readProject(binder);
      for (const reading of readings) {
        const source = pages[highlightsPath(reading.path)];
        if (!source) continue;
        for (const highlight of readHighlights(source)) {
          const named = course.topics.find((one) =>
            highlight.topics.some(
              (name) => name.toLocaleLowerCase() === one.title.toLocaleLowerCase(),
            ),
          );
          found.push(highlightCard(highlight, reading, named?.title ?? null));
        }
      }
    }
    return found;
  }, [course]);

  const cursive = useCallback(async () => {
    const notes = course ? notesOf(course) : null;
    if (!course || !notes) return [];
    return flashcardsIn(notes, await readProject(notes), (page) =>
      topicForPage(course, page),
    );
  }, [course]);

  if (adding === "binder")
    return (
      <FoundCards
        title={t("Cards from Binder highlights")}
        intro={t(
          "The highlights in this course's readings, each with a first question. Change the question where it needs it, and tick the ones to keep.",
        )}
        load={binder}
        ticked={false}
        empty={t(
          "No highlights yet. Highlight the readings of this course in Binder, and they show up here.",
        )}
        onKeep={onKeep}
        onClose={onClose}
      />
    );

  if (adding === "cursive")
    return (
      <FoundCards
        title={t("Cards from Cursive flashcards")}
        intro={t("The flashcard blocks in this course's lecture notes.")}
        load={cursive}
        empty={
          course && notesOf(course)
            ? t(
                "No flashcard blocks in the notes yet. Add one in Cursive with /flashcards.",
              )
            : t("This course has no notes in Cursive yet. Start them from Waypoint.")
        }
        onKeep={onKeep}
        onClose={onClose}
      />
    );

  return (
    <FoundCards
      title={t("Import from Anki")}
      intro={t(
        "In Anki, choose File, Export, then Notes in Plain Text. Each note's first field becomes the front, the second the back.",
      )}
      load={anki}
      empty={t("No notes in that file.")}
      before={
        <label
          className={cn(BUTTON, "mt-3 inline-flex cursor-pointer items-center gap-1.5")}
        >
          <FileUp className="size-3.5" aria-hidden />
          {t("Choose a .txt file")}
          <input
            type="file"
            accept=".txt,text/plain"
            className="sr-only"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (!file) return;
              setAnki(
                () => async () =>
                  readAnkiText(await file.text()).map((card, n) => ({
                    key: `anki:${n}`,
                    where: file.name,
                    card,
                  })),
              );
            }}
          />
        </label>
      }
      onKeep={onKeep}
      onClose={onClose}
    />
  );
}
