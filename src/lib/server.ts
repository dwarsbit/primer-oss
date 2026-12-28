import type {
  DrillAnswerResponse,
  DrillRequest,
  DrillResponse,
  WorkedResponse,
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
  Assignment,
  AssignmentChange,
  AssignmentFile,
  AssignmentRequest,
  AssignmentsResponse,
  AssignmentSummary,
  AskedAnswer,
  AskedItem,
  AskedResult,
  ClassStudentsResponse,
  ClassWorkResponse,
  CourseWork,
  CourseWorkResponse,
  GradeWorkRequest,
  GradingWork,
  ListStudentsRequest,
  PrimerClass,
  PrimerClassChange,
  PrimerClassRequest,
  PrimerClassesResponse,
  PrimerClassResponse,
  OwnNumbersRequest,
  OwnNumbersResponse,
  QuestionCheckRequest,
  QuestionCheckResponse,
  QuizAttempt,
  QuizDraftsRequest,
  QuizDraftsResponse,
  QuizMaterialResponse,
  QuizPictureResponse,
  QuizPreviewResponse,
  QuizShare,
  QuizShareChange,
  QuizShareRequest,
  QuizSharesResponse,
  QuizStudentsResponse,
  QuizTotalsResponse,
  StudentAnswersResponse,
  TeacherQuiz,
  TeacherQuizChange,
  TeacherQuizRequest,
  TeacherQuizSummary,
  TeacherQuizzesResponse,
  ToGradeResponse,
} from "@scholarkit/contracts";
import { agreementClient } from "@scholarkit/account-menu";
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

  /** The processor agreement that student accounts need. */
  readonly agreements = agreementClient((method, path, body) =>
    this.call(method, path, body && { json: body }),
  );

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

  /** Questions drafted for a teacher's quiz from their notes and readings: Plus and Pro. */
  quizDrafts(request: QuizDraftsRequest): Promise<QuizDraftsResponse> {
    return this.written("/api/primer/quiz-drafts", request);
  }

  /** The pages of a Cursive project, or the readings of a binder. */
  material(project: string): Promise<QuizMaterialResponse> {
    return this.call("GET", `/api/primer/material/${encodeURIComponent(project)}`);
  }

  /** The account's projects in another app. */
  async projectsIn(app: "cursive" | "binder"): Promise<ServerProject[]> {
    return (
      await this.call<{ projects: ServerProject[] }>("GET", `/api/projects?app=${app}`)
    ).projects;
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

  /** The quizzes the account wrote, the one changed last first. */
  async quizzes(): Promise<TeacherQuizSummary[]> {
    return (await this.call<TeacherQuizzesResponse>("GET", "/api/primer/quizzes"))
      .quizzes;
  }

  newQuiz(request: TeacherQuizRequest): Promise<TeacherQuiz> {
    return this.call("POST", "/api/primer/quizzes", { json: request });
  }

  quizDraft(id: string): Promise<TeacherQuiz> {
    return this.call("GET", `/api/primer/quizzes/${encodeURIComponent(id)}`);
  }

  changeQuiz(id: string, change: TeacherQuizChange): Promise<TeacherQuiz> {
    return this.call("PATCH", `/api/primer/quizzes/${encodeURIComponent(id)}`, {
      json: change,
    });
  }

  async removeQuiz(id: string): Promise<void> {
    await this.call("DELETE", `/api/primer/quizzes/${encodeURIComponent(id)}`);
  }

  /** The draft as students get it, without the answers. */
  async quizPreview(id: string): Promise<AskedItem[]> {
    return (
      await this.call<QuizPreviewResponse>(
        "GET",
        `/api/primer/quizzes/${encodeURIComponent(id)}/preview`,
      )
    ).items;
  }

  /** Marks an answer to the draft; nothing is kept. */
  async markPreview(
    id: string,
    question: string,
    answer: AskedAnswer,
    /** The answer to the part it follows. */
    earlier: AskedAnswer | null = null,
  ): Promise<AskedResult> {
    return (
      await this.call<{ result: AskedResult }>(
        "POST",
        `/api/primer/quizzes/${encodeURIComponent(id)}/preview`,
        { json: { id: question, answer, earlier } },
      )
    ).result;
  }

  /** Whether a question that our engines mark works, with a right answer to it. */
  checkQuestion(request: QuestionCheckRequest): Promise<QuestionCheckResponse> {
    return this.call("POST", "/api/primer/questions/check", { json: request });
  }

  /** A worked solution's formula with other numbers, one for each version. */
  ownNumbers(request: OwnNumbersRequest): Promise<OwnNumbersResponse> {
    return this.call("POST", "/api/primer/questions/numbers", { json: request });
  }

  /** The draft as it is now becomes what students get, everywhere the quiz is shared. */
  publishQuiz(id: string, revision: number): Promise<TeacherQuiz> {
    return this.call("POST", `/api/primer/quizzes/${encodeURIComponent(id)}/publish`, {
      json: { revision },
    });
  }

  /** How first tries went, over every student or those of one share. */
  quizTotals(id: string, share: string | null): Promise<QuizTotalsResponse> {
    return this.call(
      "GET",
      `/api/primer/quizzes/${encodeURIComponent(id)}/totals${
        share ? `?${new URLSearchParams({ share }).toString()}` : ""
      }`,
    );
  }

  /** Who a quiz is shared with. */
  async quizShares(id: string): Promise<QuizShare[]> {
    return (
      await this.call<QuizSharesResponse>(
        "GET",
        `/api/primer/quizzes/${encodeURIComponent(id)}/shares`,
      )
    ).shares;
  }

  shareQuiz(id: string, request: QuizShareRequest): Promise<QuizShare> {
    return this.call("POST", `/api/primer/quizzes/${encodeURIComponent(id)}/shares`, {
      json: request,
    });
  }

  changeShare(id: string, change: QuizShareChange): Promise<QuizShare> {
    return this.call("PATCH", `/api/primer/quiz-shares/${encodeURIComponent(id)}`, {
      json: change,
    });
  }

  /** Takes a share back with what students answered there. */
  async removeShare(id: string): Promise<void> {
    await this.call("DELETE", `/api/primer/quiz-shares/${encodeURIComponent(id)}`);
  }

  classes(): Promise<PrimerClassesResponse> {
    return this.call("GET", "/api/primer/classes");
  }

  classWork(id: string): Promise<PrimerClassResponse> {
    return this.call("GET", `/api/primer/classes/${encodeURIComponent(id)}`);
  }

  newClass(request: PrimerClassRequest): Promise<PrimerClass> {
    return this.call("POST", "/api/primer/classes", { json: request });
  }

  changeClass(id: string, change: PrimerClassChange): Promise<PrimerClass> {
    return this.call("PATCH", `/api/primer/classes/${encodeURIComponent(id)}`, {
      json: change,
    });
  }

  /** Every student of a class, and how each quiz went. */
  classStudents(id: string): Promise<ClassStudentsResponse> {
    return this.call("GET", `/api/primer/classes/${encodeURIComponent(id)}/students`);
  }

  /** Puts students on a class's list. They get no email. */
  listStudents(
    id: string,
    students: ListStudentsRequest["students"],
  ): Promise<ClassStudentsResponse> {
    return this.call("POST", `/api/primer/classes/${encodeURIComponent(id)}/students`, {
      json: { students },
    });
  }

  /** Takes a student out of a class, with what they answered there. */
  async removeStudent(id: string, student: string): Promise<void> {
    await this.call(
      "DELETE",
      `/api/primer/classes/${encodeURIComponent(id)}/students/${encodeURIComponent(student)}`,
    );
  }

  /** How each student did on a quiz that asks for a student account. */
  quizStudents(id: string, share: string | null): Promise<QuizStudentsResponse> {
    return this.call(
      "GET",
      `/api/primer/quizzes/${encodeURIComponent(id)}/students${share ? `?${new URLSearchParams({ share })}` : ""}`,
    );
  }

  /** What a student answered: their best try, or another by its place. */
  studentAnswers(
    share: string,
    student: string,
    attempt: number | null,
  ): Promise<StudentAnswersResponse> {
    return this.call(
      "GET",
      `/api/primer/quiz-shares/${encodeURIComponent(share)}/students/${encodeURIComponent(student)}${attempt === null ? "" : `?try=${attempt}`}`,
    );
  }

  /** What a teacher's classes were given for a course of a template: "@sam/statistics". */
  async courseWork(template: string, course: string): Promise<CourseWork[]> {
    return (
      await this.call<CourseWorkResponse>(
        "GET",
        `/api/primer/course-work?${new URLSearchParams({ template, course })}`,
      )
    ).work;
  }

  async removeClass(id: string): Promise<void> {
    await this.call("DELETE", `/api/primer/classes/${encodeURIComponent(id)}`);
  }

  async assignments(): Promise<AssignmentSummary[]> {
    return (await this.call<AssignmentsResponse>("GET", "/api/primer/assignments"))
      .assignments;
  }

  newAssignment(request: AssignmentRequest): Promise<Assignment> {
    return this.call("POST", "/api/primer/assignments", { json: request });
  }

  assignment(id: string): Promise<Assignment> {
    return this.call("GET", `/api/primer/assignments/${encodeURIComponent(id)}`);
  }

  changeAssignment(id: string, change: AssignmentChange): Promise<Assignment> {
    return this.call("PATCH", `/api/primer/assignments/${encodeURIComponent(id)}`, {
      json: change,
    });
  }

  async removeAssignment(id: string): Promise<void> {
    await this.call("DELETE", `/api/primer/assignments/${encodeURIComponent(id)}`);
  }

  /** The draft as it is now becomes what students get, in every class that has it. */
  publishAssignment(id: string, revision: number): Promise<Assignment> {
    return this.call(
      "POST",
      `/api/primer/assignments/${encodeURIComponent(id)}/publish`,
      { json: { revision } },
    );
  }

  /** Uploads a file that comes with an assignment. */
  async addAssignmentFile(id: string, file: File): Promise<AssignmentFile> {
    return this.call(
      "POST",
      `/api/primer/assignments/${encodeURIComponent(id)}/files?${new URLSearchParams({ name: file.name })}`,
      {
        bytes: new Uint8Array(await file.arrayBuffer()),
        type: file.type || undefined,
      },
    );
  }

  /** Every assignment a class has, and how much waits for a grade. */
  toGrade(): Promise<ToGradeResponse> {
    return this.call("GET", "/api/primer/to-grade");
  }

  /** Everyone in the class of a share, with how far their work is. */
  handedIn(share: string): Promise<ClassWorkResponse> {
    return this.call(
      "GET",
      `/api/primer/quiz-shares/${encodeURIComponent(share)}/work`,
    );
  }

  studentWork(share: string, student: string): Promise<GradingWork> {
    return this.call(
      "GET",
      `/api/primer/quiz-shares/${encodeURIComponent(share)}/work/${encodeURIComponent(student)}`,
    );
  }

  /** Keeps the points and feedback, and with `giveBack` shows them to the student. */
  gradeWork(
    share: string,
    student: string,
    grade: GradeWorkRequest,
  ): Promise<GradingWork> {
    return this.call(
      "PUT",
      `/api/primer/quiz-shares/${encodeURIComponent(share)}/work/${encodeURIComponent(student)}`,
      { json: grade },
    );
  }

  /** A try at a teacher's quiz, by the id only its student has. */
  quizTry(id: string): Promise<QuizAttempt> {
    return this.call("GET", `/api/primer/quiz-attempts/${encodeURIComponent(id)}`);
  }

  /** Uploads a picture for a quiz; gives its id. */
  async addQuizPicture(id: string, file: File): Promise<string> {
    return (
      await this.call<QuizPictureResponse>(
        "POST",
        `/api/primer/quizzes/${encodeURIComponent(id)}/pictures`,
        {
          bytes: new Uint8Array(await file.arrayBuffer()),
          type: file.type || undefined,
        },
      )
    ).id;
  }

  quizMasterAnswer(
    request: QuizMasterAnswerRequest,
  ): Promise<QuizMasterAnswerResponse> {
    return this.call("POST", "/api/primer/quiz-master/answer", { json: request });
  }

  /** Whether this server asks questions that our engines check, drills with them. */
  async worked(): Promise<boolean> {
    return (await this.call<WorkedResponse>("GET", "/api/primer/worked")).on;
  }

  /** New drills, on every plan. */
  drills(request: DrillRequest): Promise<DrillResponse> {
    return this.call("POST", "/api/primer/drills", { json: request });
  }

  answerDrill(request: QuizMasterAnswerRequest): Promise<DrillAnswerResponse> {
    return this.call("POST", "/api/primer/drills/answer", { json: request });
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
