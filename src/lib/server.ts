import type {
  WaypointQuizRequest,
  WaypointQuizResponse,
  WaypointQuizSourcesRequest,
  WaypointQuizSourcesResponse,
  PrimerCard,
  PrimerCardInput,
  PrimerCardUpdate,
  PrimerCardsResponse,
  PrimerDeck,
  PrimerDeckRequest,
  PrimerDecksResponse,
  PrimerReviewsRequest,
  PrimerReviewsResponse,
  PrimerStatsResponse,
  QuizMasterAnswerRequest,
  QuizMasterAnswerResponse,
  QuizMasterAskRequest,
  QuizMasterAskResponse,
  QuizMasterPlanRequest,
  QuizMasterPlanResponse,
  PrimerJob,
} from "@scholarkit/contracts";
import { PRIMER_JOB_WAIT_SECONDS } from "@scholarkit/contracts";
import {
  AccountServer,
  browserTransport,
  ServerError,
  type ServerProject,
} from "@scholarkit/editor/lib/account";
import type { QuizServer } from "./quiz";

/**
 * Primer's part of the Scholarkit API (apps/api/src/primer.ts), with the account's Waypoint
 * degrees: Primer lists them as Waypoint does, and reads and changes their course files over the
 * same live sync.
 */
export class PrimerServer extends AccountServer implements QuizServer {
  constructor() {
    super(browserTransport, "waypoint");
  }

  /** The degrees of the account, Waypoint's projects. */
  degrees(): Promise<ServerProject[]> {
    return this.projects();
  }

  /** Reviews a day and what is due now, in this browser's time zone. */
  stats(days = 7): Promise<PrimerStatsResponse> {
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
    return this.call(
      "GET",
      `/api/primer/stats?${new URLSearchParams({ days: String(days), timeZone })}`,
    );
  }

  async decks(): Promise<PrimerDeck[]> {
    return (await this.call<PrimerDecksResponse>("GET", "/api/primer/decks")).decks;
  }

  newDeck(request: PrimerDeckRequest): Promise<PrimerDeck> {
    return this.call("POST", "/api/primer/decks", { json: request });
  }

  renameDeck(id: string, name: string): Promise<PrimerDeck> {
    return this.call("PATCH", `/api/primer/decks/${encodeURIComponent(id)}`, {
      json: { name },
    });
  }

  async removeDeck(id: string): Promise<void> {
    await this.call("DELETE", `/api/primer/decks/${encodeURIComponent(id)}`);
  }

  /** Every card of a deck, or every card due now with `due`, a page at a time until the last. */
  async cards(query: { deck?: string; due?: boolean }): Promise<PrimerCard[]> {
    const all: PrimerCard[] = [];
    let after: string | null = null;
    do {
      const params = new URLSearchParams({ limit: "1000" });
      if (query.deck) params.set("deck", query.deck);
      if (query.due) params.set("due", "true");
      if (after) params.set("after", after);
      const page: PrimerCardsResponse = await this.call(
        "GET",
        `/api/primer/cards?${params.toString()}`,
      );
      all.push(...page.cards);
      after = page.next;
    } while (after);
    return all;
  }

  /** Adds cards to a deck, a thousand at a time. */
  async addCards(deck: string, cards: PrimerCardInput[]): Promise<PrimerCard[]> {
    const added: PrimerCard[] = [];
    for (let n = 0; n < cards.length; n += 1000) {
      const answer = await this.call<{ cards: PrimerCard[] }>(
        "POST",
        "/api/primer/cards",
        {
          json: { deck, cards: cards.slice(n, n + 1000) },
        },
      );
      added.push(...answer.cards);
    }
    return added;
  }

  updateCard(id: string, change: PrimerCardUpdate): Promise<PrimerCard> {
    return this.call("PATCH", `/api/primer/cards/${encodeURIComponent(id)}`, {
      json: change,
    });
  }

  async removeCard(id: string): Promise<void> {
    await this.call("DELETE", `/api/primer/cards/${encodeURIComponent(id)}`);
  }

  review(request: PrimerReviewsRequest): Promise<PrimerReviewsResponse> {
    return this.call("POST", "/api/primer/reviews", { json: request });
  }

  quizSources(
    request: WaypointQuizSourcesRequest,
  ): Promise<WaypointQuizSourcesResponse> {
    return this.call("POST", "/api/primer/quiz/sources", { json: request });
  }

  quiz(request: WaypointQuizRequest): Promise<WaypointQuizResponse> {
    return this.written("/api/primer/quiz", request);
  }

  quizMasterPlan(request: QuizMasterPlanRequest): Promise<QuizMasterPlanResponse> {
    return this.written("/api/primer/quiz-master/plan", request);
  }

  /**
   * A quiz the server writes as a job: writing one can take longer than a proxy lets a request
   * run, so the server answers at once and is asked about it until the quiz is written.
   */
  private async written<T>(path: string, request: object): Promise<T> {
    let answer = await this.call<T | PrimerJob>("POST", `${path}?respond=async`, {
      json: request,
    });
    let offlineSince: number | null = null;
    while (isJob(answer)) {
      try {
        answer = await this.call<T | PrimerJob>(
          "GET",
          `/api/primer/jobs/${encodeURIComponent(answer.job)}?wait=${PRIMER_JOB_WAIT_SECONDS}`,
        );
        offlineSince = null;
      } catch (error) {
        // A moment without a connection: ask again, the server keeps the quiz an hour.
        if (!(error instanceof ServerError) || error.status !== 0) throw error;
        offlineSince ??= Date.now();
        if (Date.now() - offlineSince > OFFLINE_MS) throw error;
        await new Promise((resolve) => setTimeout(resolve, 2_000));
      }
    }
    return answer;
  }

  quizMasterAnswer(
    request: QuizMasterAnswerRequest,
  ): Promise<QuizMasterAnswerResponse> {
    return this.call("POST", "/api/primer/quiz-master/answer", { json: request });
  }

  quizMasterAsk(request: QuizMasterAskRequest): Promise<QuizMasterAskResponse> {
    return this.call("POST", "/api/primer/quiz-master/ask", { json: request });
  }
}

/** How long a quiz being written is asked about without a connection before giving up. */
const OFFLINE_MS = 60_000;

/** Whether the server's answer is a quiz still being written. */
function isJob(answer: unknown): answer is PrimerJob {
  return (
    typeof answer === "object" &&
    answer !== null &&
    "job" in answer &&
    (answer as PrimerJob).state === "running"
  );
}

export const server = new PrimerServer();
