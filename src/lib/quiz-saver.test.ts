import type { TeacherQuiz } from "@scholarkit/contracts";
import { ServerError } from "@scholarkit/editor/lib/account";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QuizSaver, type SaveState } from "./quiz-saver";

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

const content = (description: string) => ({ description, items: [] });

function setup() {
  const states: Array<SaveState["kind"]> = [];
  const server = {
    changeQuiz: vi.fn(async (_id: string, change: { revision: number }) => ({
      revision: change.revision + 1,
    })),
    quizDraft: vi.fn(async (): Promise<TeacherQuiz> => {
      throw new Error("not asked for");
    }),
  };
  const saver = new QuizSaver(server, "q", 1, (state) => states.push(state.kind), 700);
  return { saver, server, states };
}

describe("saving a quiz", () => {
  it("sends the last change once the writing stops, on the revision before it", async () => {
    const { saver, server, states } = setup();
    saver.change({ content: content("a") });
    await vi.advanceTimersByTimeAsync(400);
    saver.change({ title: "T" });
    saver.change({ content: content("ab") });
    expect(server.changeQuiz).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(700);
    expect(server.changeQuiz.mock.calls).toEqual([
      ["q", { title: "T", content: content("ab"), revision: 1 }],
    ]);
    saver.change({ content: content("abc") });
    expect(await saver.flush()).toBe(true);
    expect(server.changeQuiz.mock.calls[1]![1].revision).toBe(2);
    expect(states.at(-1)).toBe("saved");
    expect(saver.dirty).toBe(false);
  });

  it("tries again without a connection, with what was written meanwhile", async () => {
    const { saver, server, states } = setup();
    server.changeQuiz.mockRejectedValueOnce(new ServerError(0, "offline", "Offline"));
    saver.change({ title: "T" });
    await vi.advanceTimersByTimeAsync(700);
    expect(states.at(-1)).toBe("offline");
    expect(saver.dirty).toBe(true);
    await vi.advanceTimersByTimeAsync(5_000);
    expect(server.changeQuiz).toHaveBeenCalledTimes(2);
    expect(states.at(-1)).toBe("saved");
  });

  it("never saves over another window's changes", async () => {
    const { saver, server, states } = setup();
    const outdated = new ServerError(409, "outdated", "Changed elsewhere");
    server.changeQuiz.mockRejectedValue(outdated);
    server.quizDraft.mockResolvedValue({
      revision: 2,
      title: "Theirs",
      content: content(""),
    } as unknown as TeacherQuiz);
    saver.change({ title: "Mine" });
    await vi.advanceTimersByTimeAsync(700);
    expect(states.at(-1)).toBe("outdated");
    saver.change({ title: "Mine too" });
    await vi.advanceTimersByTimeAsync(60_000);
    expect(server.changeQuiz).toHaveBeenCalledTimes(1);
    expect(await saver.flush()).toBe(false);
  });

  it("goes on when its own change arrived and only the answer got lost", async () => {
    const { saver, server, states } = setup();
    server.changeQuiz.mockRejectedValueOnce(
      new ServerError(409, "outdated", "Changed elsewhere"),
    );
    server.quizDraft.mockResolvedValue({
      revision: 2,
      title: "Mine",
      // The same content with its fields in another order.
      content: { items: [], description: "a" },
    } as unknown as TeacherQuiz);
    saver.change({ title: "Mine ", content: content("a") });
    await vi.advanceTimersByTimeAsync(700);
    expect(states.at(-1)).toBe("saved");
    saver.change({ title: "Next" });
    await saver.flush();
    expect(server.changeQuiz.mock.calls.at(-1)![1].revision).toBe(2);
  });

  it("says why the server refused a change, and doesn't repeat it by itself", async () => {
    const { saver, server, states } = setup();
    server.changeQuiz.mockRejectedValue(
      new ServerError(400, "invalid_request", "This quiz is too long."),
    );
    saver.change({ title: "T" });
    await vi.advanceTimersByTimeAsync(60_000);
    expect(states.at(-1)).toBe("refused");
    expect(server.changeQuiz).toHaveBeenCalledTimes(1);
  });
});
