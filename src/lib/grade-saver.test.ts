import type { GradeWorkRequest, GradingWork } from "@scholarkit/contracts";
import { ServerError } from "@scholarkit/editor/lib/account";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GradeSaver } from "./grade-saver";
import type { SaveState } from "./quiz-saver";

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

const AT = "2027-03-12T12:00:00.000Z";
function setup() {
  const states: Array<SaveState["kind"]> = [];
  const saved: GradingWork[] = [];
  const send = vi.fn(
    async (grade: GradeWorkRequest) => grade as unknown as GradingWork,
  );
  const saver = new GradeSaver(
    send,
    AT,
    (state) => states.push(state.kind),
    (work) => saved.push(work),
  );
  return { saver, send, states, saved };
}
const grade = (a: number, feedback = "") => ({ points: { a }, feedback });

describe("keeping a grade", () => {
  it("sends the last change, once, and not as given back", async () => {
    const { saver, send, states } = setup();
    saver.change(grade(1));
    saver.change(grade(2, "Good"));
    await vi.advanceTimersByTimeAsync(700);
    expect(send.mock.calls).toEqual([
      [{ at: AT, ...grade(2, "Good"), giveBack: false }],
    ]);
    expect(states.at(-1)).toBe("saved");
  });

  it("tries again without a connection", async () => {
    const { saver, send, states } = setup();
    send.mockRejectedValueOnce(new ServerError(0, "offline", "Offline"));
    saver.change(grade(1));
    await vi.advanceTimersByTimeAsync(700);
    expect(states.at(-1)).toBe("offline");
    await vi.advanceTimersByTimeAsync(5_000);
    expect(send).toHaveBeenCalledTimes(2);
    expect(states.at(-1)).toBe("saved");
  });

  it("gives back what is on the page, in place of what was waiting", async () => {
    const { saver, send, saved } = setup();
    saver.change(grade(1));
    await saver.giveBack(grade(3));
    await vi.advanceTimersByTimeAsync(10_000);
    expect(send.mock.calls).toEqual([[{ at: AT, ...grade(3), giveBack: true }]]);
    expect(saved).toHaveLength(1);
  });

  it("stops at work that was handed in again", async () => {
    const { saver, send, states } = setup();
    send.mockRejectedValue(new ServerError(409, "handed_in_again", "Newer"));
    saver.change(grade(1));
    await vi.advanceTimersByTimeAsync(700);
    saver.change(grade(2));
    await vi.advanceTimersByTimeAsync(10_000);
    expect(send).toHaveBeenCalledTimes(1);
    expect(states.at(-1)).toBe("outdated");
    await expect(saver.giveBack(grade(2))).rejects.toThrow("Newer");
  });
});
