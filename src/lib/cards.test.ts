import { describe, expect, it } from "vitest";
import { DefaultScheduler, Rating } from "ts-fsrs";
import { PRIMER_SCHEDULER, type PrimerCard } from "@scholarkit/contracts";
import {
  afterReview,
  deckFor,
  isDueToday,
  nextLabel,
  previews,
  reviewMinutes,
  strength,
} from "./cards";

const NOW = new Date("2027-03-16T09:00:00Z");

const card = (more: Partial<PrimerCard> = {}): PrimerCard => ({
  id: "c1",
  deck: "d1",
  front: "What does a residual plot show?",
  back: "Whether the errors are spread evenly.",
  topic: null,
  source: null,
  state: "new",
  due: NOW.toISOString(),
  reps: 0,
  lapses: 0,
  stability: 0,
  lastReview: null,
  suspended: false,
  createdAt: "2027-03-15T09:00:00Z",
  memory: null,
  ...more,
});

describe("cards", () => {
  it("preview a new card's buttons as the learning steps", async () => {
    const next = await previews(card(), NOW);
    const minutes = (date: Date) => (date.getTime() - NOW.getTime()) / 60_000;
    expect(minutes(next.again)).toBe(1);
    expect(minutes(next.good)).toBe(10);
    expect(minutes(next.easy)).toBeGreaterThanOrEqual(24 * 60);
    expect(minutes(next.hard)).toBeLessThanOrEqual(minutes(next.good));
  });

  it("preview from the memory the server sent", async () => {
    // A card reviewed Good twice, ten days ago, as the server stores it: through JSON.
    const fsrs = await DefaultScheduler<"FSRS-7">({
      ...PRIMER_SCHEDULER,
      learningSteps: [...PRIMER_SCHEDULER.learningSteps],
      relearningSteps: [...PRIMER_SCHEDULER.relearningSteps],
    });
    const start = new Date(NOW.getTime() - 10 * 86_400_000);
    let one = fsrs.newCard({ now: start, cardId: "c1" });
    one = fsrs.review({ card: one, grade: Rating.Good, now: start }).card;
    one = fsrs.review({ card: one, grade: Rating.Good, now: one.dueAt }).card;
    const memory = JSON.parse(JSON.stringify(one)) as Record<string, unknown>;
    const next = await previews(card({ state: "review", memory }), NOW);
    expect(next.good.getTime()).toBeGreaterThan(NOW.getTime() + 5 * 86_400_000);
    expect(next.again.getTime()).toBeLessThan(NOW.getTime() + 3_600_000);
  });

  it("bring a card back in this session only within the hour", () => {
    const other = card({ id: "c2" });
    const soon = card({
      state: "learning",
      due: new Date(NOW.getTime() + 10 * 60_000).toISOString(),
    });
    const later = card({
      state: "review",
      due: new Date(NOW.getTime() + 3 * 86_400_000).toISOString(),
    });
    expect(afterReview([card(), other], soon, NOW).map((one) => one.id)).toEqual([
      "c2",
      "c1",
    ]);
    expect(afterReview([card(), other], later, NOW).map((one) => one.id)).toEqual([
      "c2",
    ]);
  });

  it("show strength by how long a card is remembered", () => {
    expect(strength(card())).toBe(0);
    expect(strength(card({ state: "review", reps: 3, stability: 1 }))).toBe(1);
    expect(strength(card({ state: "review", reps: 3, stability: 10 }))).toBe(3);
    expect(strength(card({ state: "review", reps: 9, stability: 90 }))).toBe(5);
  });

  it("say when a card comes up", () => {
    expect(nextLabel(card(), NOW)).toBe("New");
    expect(nextLabel(card({ suspended: true }), NOW)).toBe("Suspended");
    expect(nextLabel(card({ state: "review", due: NOW.toISOString() }), NOW)).toBe(
      "Today",
    );
    expect(nextLabel(card({ state: "review", due: "2027-03-19T09:00:00Z" }), NOW)).toBe(
      "in 3 days",
    );
  });

  it("count as due today when they say Today", () => {
    const later = card({ state: "learning", due: "2027-03-16T10:00:00Z" });
    expect(nextLabel(later, NOW)).toBe("Today");
    expect(isDueToday(later, NOW)).toBe(true);
    expect(isDueToday({ ...later, due: "2027-03-19T09:00:00Z" }, NOW)).toBe(false);
    expect(isDueToday({ ...later, suspended: true }, NOW)).toBe(false);
    expect(isDueToday(card(), NOW)).toBe(false);
  });

  it("find a course's deck and time a review", () => {
    const deck = {
      id: "d1",
      name: "Statistics",
      degree: "p1",
      course: "Statistics.md",
      cards: 3,
      due: 1,
      new: 2,
      createdAt: "",
    };
    expect(deckFor([deck], "p1", "Statistics.md")).toBe(deck);
    expect(deckFor([deck], "p2", "Statistics.md")).toBeNull();
    expect(reviewMinutes(1)).toBe(1);
    expect(reviewMinutes(24)).toBe(3);
  });
});
