import type { GradingWork, GradeWorkRequest } from "@scholarkit/contracts";
import { ServerError } from "@scholarkit/editor/lib/account";
import type { SaveState } from "./quiz-saver";

const RETRY_MS = 5_000;

type Grade = Pick<GradingWork, "points" | "feedback">;

/**
 * Keeps the points and feedback a teacher gives one student's work, a moment after the last
 * change and one request at a time. They are the teacher's own until the work is given back.
 * "outdated" here is work that was handed in again: nothing is kept on what the teacher hasn't
 * read.
 */
export class GradeSaver {
  private waiting: Grade | null = null;
  private running: Promise<void> | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private outdated = false;

  constructor(
    private readonly send: (grade: GradeWorkRequest) => Promise<GradingWork>,
    /** When the work that is graded was handed in. */
    private readonly at: string,
    private readonly onState: (state: SaveState) => void,
    private readonly onSaved: (work: GradingWork) => void,
    private readonly delay = 700,
  ) {}

  change(grade: Grade) {
    this.waiting = grade;
    if (this.outdated) return;
    this.onState({ kind: "saving" });
    this.plan(this.delay);
  }

  /** Saves now what is waiting. */
  async flush(): Promise<void> {
    this.stop();
    while (this.running) await this.running;
    if (!this.waiting || this.outdated) return;
    const grade = this.waiting;
    this.waiting = null;
    this.running = this.save(grade);
    await this.running;
  }

  /** Shows the student these points and this feedback. Throws when that didn't work. */
  async giveBack(grade: Grade): Promise<GradingWork> {
    this.stop();
    this.waiting = null;
    while (this.running) await this.running;
    // What an earlier save put back is older than this.
    this.waiting = null;
    this.stop();
    try {
      const work = await this.send({ at: this.at, ...grade, giveBack: true });
      this.onState({ kind: "saved" });
      this.onSaved(work);
      return work;
    } catch (error) {
      this.replacedBy(error);
      throw error;
    }
  }

  stop() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  private plan(ms: number) {
    this.stop();
    this.timer = setTimeout(() => void this.flush(), ms);
  }

  private replacedBy(error: unknown) {
    if (!(error instanceof ServerError) || error.code !== "handed_in_again")
      return false;
    this.outdated = true;
    this.onState({ kind: "outdated" });
    return true;
  }

  private async save(grade: Grade) {
    try {
      const work = await this.send({ at: this.at, ...grade, giveBack: false });
      this.running = null;
      this.onSaved(work);
      if (!this.waiting) this.onState({ kind: "saved" });
    } catch (error) {
      this.running = null;
      if (this.replacedBy(error)) return;
      // Something typed meanwhile has its own save planned.
      if (this.waiting) return;
      if (
        error instanceof ServerError &&
        (error.status === 0 || error.status === 429 || error.status >= 500)
      ) {
        this.waiting = grade;
        this.onState({ kind: "offline" });
        this.plan(RETRY_MS);
        return;
      }
      this.onState({
        kind: "refused",
        message: error instanceof Error ? error.message : String(error),
      });
    }
  }
}
