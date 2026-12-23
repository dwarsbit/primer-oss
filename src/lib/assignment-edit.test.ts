import { assignmentContent } from "@scholarkit/contracts";
import { describe, expect, it } from "vitest";
import {
  assignmentWaiting,
  changeCriterion,
  newCriterion,
  readPoints,
} from "./assignment-edit";

describe("writing an assignment", () => {
  it("says what comes first, until nothing is missing", () => {
    const empty = assignmentContent.parse({});
    expect(assignmentWaiting(empty)).toBe("Write what to do first.");
    const one = newCriterion();
    const written = { ...empty, text: "Compare them.", criteria: [one] };
    expect(assignmentWaiting({ ...written, byText: false, byFile: false })).toContain(
      "how students hand it in",
    );
    expect(assignmentWaiting(written)).toContain("no text yet");
    const named = changeCriterion(written, one.id, { text: "Assumptions" });
    expect(assignmentWaiting(named)).toBeNull();
    expect(assignmentWaiting(changeCriterion(named, one.id, { points: 0 }))).toContain(
      "no points yet",
    );
    expect(named.criteria[0]!.id).toBe(one.id);
  });

  it("reads whole points, up to the most there are", () => {
    expect(["3", " 12 ", "250", "x", "2.5"].map(readPoints)).toEqual([
      3, 12, 100, 0, 25,
    ]);
  });
});
