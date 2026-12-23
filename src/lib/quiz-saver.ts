import type { TeacherQuizContent } from "@scholarkit/contracts";
import { ServerError } from "@scholarkit/editor/lib/account";

export type SaveState =
  | { kind: "saved" }
  | { kind: "saving" }
  /** No connection: the saver keeps trying. */
  | { kind: "offline" }
  /** Another window saved since: this one's changes can't go on top. */
  | { kind: "outdated" }
  /** The server refused the change, with its reason. */
  | { kind: "refused"; message: string };

type Change<Content> = { title?: string; content?: Content };
type Server<Content> = {
  changeQuiz(
    id: string,
    change: Change<Content> & { revision: number },
  ): Promise<{ revision: number }>;
  quizDraft(id: string): Promise<{ revision: number; title: string; content: Content }>;
};

const RETRY_MS = 5_000;

/**
 * Saves a quiz or an assignment while its teacher writes: a moment after the last change, one request at a time,
 * each naming the revision it changes. Without a connection it tries again until it works.
 */
export class QuizSaver<Content = TeacherQuizContent> {
  private waiting: Change<Content> | null = null;
  private running: Promise<void> | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private revision: number;
  private state: SaveState = { kind: "saved" };

  constructor(
    private readonly server: Server<Content>,
    private readonly id: string,
    revision: number,
    private readonly onState: (state: SaveState) => void,
    private readonly delay = 700,
  ) {
    this.revision = revision;
  }

  /** Whether a change isn't on the server yet. */
  get dirty() {
    return this.waiting !== null || this.running !== null;
  }

  change(change: Change<Content>) {
    this.waiting = { ...this.waiting, ...change };
    // Nothing saves over another window's work.
    if (this.state.kind === "outdated") return;
    this.show({ kind: "saving" });
    this.plan(this.delay);
  }

  /** The revision on the server, as far as this window knows. */
  get saved() {
    return this.revision;
  }

  /** Saves now what is waiting. True once everything is on the server. */
  async flush(): Promise<boolean> {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    while (this.running) await this.running;
    if (this.waiting && this.state.kind !== "outdated") {
      this.running = this.save();
      await this.running;
    }
    return !this.dirty;
  }

  /** Stops trying again. */
  stop() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  private plan(ms: number) {
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.flush(), ms);
  }

  private show(state: SaveState) {
    this.state = state;
    this.onState(state);
  }

  private async save() {
    const change = this.waiting!;
    this.waiting = null;
    try {
      this.revision = await this.send(change);
      this.running = null;
      // Something typed meanwhile has its own save planned.
      if (!this.waiting) this.show({ kind: "saved" });
    } catch (error) {
      this.running = null;
      this.waiting = { ...change, ...(this.waiting as Change<Content> | null) };
      if (!(error instanceof ServerError))
        return this.show({
          kind: "refused",
          message: error instanceof Error ? error.message : String(error),
        });
      if (error.code === "outdated") return this.show({ kind: "outdated" });
      if (error.status === 0 || error.status === 429 || error.status >= 500) {
        this.show({ kind: "offline" });
        return this.plan(RETRY_MS);
      }
      this.show({ kind: "refused", message: error.message });
    }
  }

  private async send(change: Change<Content>): Promise<number> {
    const { id, revision } = this;
    try {
      return (await this.server.changeQuiz(id, { ...change, revision })).revision;
    } catch (error) {
      if (!(error instanceof ServerError) || error.code !== "outdated") throw error;
      // An earlier try may have arrived without its answer coming back: then it is this change.
      const now = await this.server.quizDraft(id);
      const mine =
        now.revision === revision + 1 &&
        (change.title === undefined || change.title.trim() === now.title) &&
        (change.content === undefined || sameContent(change.content, now.content));
      if (!mine) throw error;
      return now.revision;
    }
  }
}

/** The same content, whatever order its fields come in. */
function sameContent(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== "object" || typeof b !== "object" || !a || !b) return false;
  const keys = Object.keys(a);
  return (
    keys.length === Object.keys(b).length &&
    keys.every((key) =>
      sameContent(
        (a as Record<string, unknown>)[key],
        (b as Record<string, unknown>)[key],
      ),
    )
  );
}
