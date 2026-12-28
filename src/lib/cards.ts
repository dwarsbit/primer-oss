import { DefaultScheduler, Rating, type Grade } from "ts-fsrs";
import {
  PRIMER_SCHEDULER,
  type PrimerCard,
  type PrimerDeck,
  type PrimerRating,
} from "@scholarkit/contracts";
import { formatRelative, t } from "@scholarkit/i18n";

/**
 * Cards on the page: what each of the four buttons would do (the server schedules, with the same
 * ts-fsrs options, in apps/api/src/primer.ts), the review queue, and a deck's cards in groups.
 */

export const RATINGS: readonly PrimerRating[] = ["again", "hard", "good", "easy"];

const GRADES: Record<PrimerRating, Grade> = {
  again: Rating.Again,
  hard: Rating.Hard,
  good: Rating.Good,
  easy: Rating.Easy,
};

type Scheduler = DefaultScheduler<"FSRS-7">;
type Memory = Parameters<Scheduler["review"]>[0]["card"];

let scheduling: Promise<Scheduler> | null = null;
const scheduler = () =>
  (scheduling ??= DefaultScheduler<"FSRS-7">({
    ...PRIMER_SCHEDULER,
    learningSteps: [...PRIMER_SCHEDULER.learningSteps],
    relearningSteps: [...PRIMER_SCHEDULER.relearningSteps],
  }));

/** The scheduler's card as the server sent it: its …At fields back as dates. */
function revived(stored: Record<string, unknown>): Memory {
  const out: Record<string, unknown> = { ...stored };
  for (const [key, value] of Object.entries(out))
    if (key.endsWith("At") && typeof value === "string") out[key] = new Date(value);
  return out as Memory;
}

/** When the card would be due again after each button, pressed now. */
export async function previews(
  card: PrimerCard,
  now: Date,
): Promise<Record<PrimerRating, Date>> {
  const fsrs = await scheduler();
  const memory = card.memory
    ? revived(card.memory)
    : fsrs.newCard({ now: new Date(card.createdAt), cardId: card.id });
  const out = {} as Record<PrimerRating, Date>;
  for (const rating of RATINGS) {
    const { card: next } = fsrs.review({ card: memory, grade: GRADES[rating], now });
    out[rating] = new Date(next.dueAt);
  }
  return out;
}

/** "in 1 min", "in 8 min", "in 3 days", "in 2 months": how long until a card comes back. */
export function waitLabel(from: Date, to: Date): string {
  const minutes = Math.max(1, Math.round((to.getTime() - from.getTime()) / 60_000));
  if (minutes < 60) return formatRelative(minutes, "minute", { style: "short" });
  const hours = Math.round(minutes / 60);
  if (hours < 24) return formatRelative(hours, "hour", { style: "short" });
  const days = Math.round(hours / 24);
  if (days < 31) return formatRelative(days, "day");
  const months = Math.round(days / 30.4);
  if (months < 12) return formatRelative(months, "month");
  return formatRelative(Math.round(days / 365), "year");
}

/** When a card comes up next, for the list: "New", "Today", "in 3 days", "Suspended". */
export function nextLabel(card: PrimerCard, now: Date): string {
  if (card.suspended) return t("Suspended");
  if (card.state === "new") return t("New");
  const due = new Date(card.due);
  if (due.getTime() <= now.getTime() || sameDay(due, now)) return t("Today");
  return waitLabel(now, due);
}

const sameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

/** How well a card is known, as five bars: by how many days it is remembered for. */
export function strength(card: PrimerCard): number {
  if (card.state === "new" || card.reps === 0) return 0;
  const days = card.stability;
  return days >= 60 ? 5 : days >= 21 ? 4 : days >= 7 ? 3 : days >= 2 ? 2 : 1;
}

/** A card forgotten three times or more. */
export const oftenForgotten = (card: PrimerCard) => card.lapses >= 3;

/** Whether a card seen before comes up today: now, or at a time later today. */
export const isDueToday = (card: PrimerCard, now: Date) =>
  !card.suspended &&
  card.state !== "new" &&
  (new Date(card.due) <= now || sameDay(new Date(card.due), now));

/**
 * The review queue after a card was answered: it comes back in this session when it is due
 * again within the hour (a learning step), at its time; otherwise it is done for now.
 */
export function afterReview(queue: PrimerCard[], answered: PrimerCard, now: Date) {
  const rest = queue.filter((card) => card.id !== answered.id);
  const due = new Date(answered.due).getTime();
  if (due - now.getTime() > 60 * 60_000) return rest;
  // Behind the cards due now, in the order they come due.
  return [...rest, answered].sort((a, b) => dueAt(a) - dueAt(b));
}

const dueAt = (card: PrimerCard) =>
  card.state === "new" ? -Infinity : new Date(card.due).getTime();

/** The card to show next: the first that is due, or the soonest when none is (a learning step). */
export const nextCard = (queue: PrimerCard[]) => queue[0] ?? null;

/** The deck of a course in a degree, if there is one. */
export const deckFor = (decks: PrimerDeck[], degree: string, course: string) =>
  decks.find((deck) => deck.degree === degree && deck.course === course) ?? null;

/** About how long reviewing takes: 8 seconds a card, at least a minute. */
export const reviewMinutes = (cards: number) =>
  Math.max(1, Math.round((cards * 8) / 60));
