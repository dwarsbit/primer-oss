import { describe, expect, it } from "vitest";
import { drillKinds } from "@scholarkit/contracts";
import { betterLevel, DRILL_GROUPS, isDrill } from "./drills";

describe("drills", () => {
  it("lists every drill once", () => {
    expect(DRILL_GROUPS.flatMap((group) => group.drills).sort()).toEqual(
      [...drillKinds].sort(),
    );
    expect(isDrill("proofs")).toBe(true);
    expect(isDrill("sketches")).toBe(false);
    expect(isDrill(null)).toBe(false);
  });

  it("offers another level after three of the same in a row", () => {
    expect(betterLevel(1, ["right", "right"])).toBeNull();
    expect(betterLevel(1, ["wrong", "right", "right", "right"])).toBe(2);
    expect(betterLevel(2, ["right", "wrong", "right"])).toBeNull();
    expect(betterLevel(2, ["wrong", "wrong", "wrong"])).toBe(1);
    expect(betterLevel(2, ["partly", "partly", "partly"])).toBeNull();
  });

  it("stays at the easiest and the hardest", () => {
    expect(betterLevel(3, ["right", "right", "right"])).toBeNull();
    expect(betterLevel(1, ["wrong", "wrong", "wrong"])).toBeNull();
  });
});
