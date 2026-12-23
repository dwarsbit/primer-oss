import { describe, expect, it } from "vitest";
import {
  addressLine,
  dayAt,
  domainsLine,
  dueOn,
  opensOn,
  readDomains,
} from "./sharing";

describe("the days of a share", () => {
  it("open at their start and are due at their end, where the teacher is", () => {
    const opens = new Date(opensOn("2027-03-09")!);
    const due = new Date(dueOn("2027-03-09")!);
    expect([opens.getDate(), opens.getHours(), opens.getMinutes()]).toEqual([9, 0, 0]);
    expect([due.getDate(), due.getHours(), due.getMinutes()]).toEqual([9, 23, 59]);
    expect(dayAt(opens.toISOString())).toBe("2027-03-09");
    expect(dayAt(due.toISOString())).toBe("2027-03-09");
  });

  it("may be left out", () => {
    expect([opensOn(""), dueOn(""), dayAt(null)]).toEqual([null, null, ""]);
  });

  it("show an address without its scheme", () => {
    expect(addressLine("https://scholark.it/@sam/anova")).toBe(
      "scholark.it/@sam/anova",
    );
  });
});

describe("the addresses a class lets in", () => {
  it("are read as teachers type them", () => {
    expect(readDomains("@Student.example.edu, example.edu example.edu")).toEqual([
      "student.example.edu",
      "example.edu",
    ]);
    expect(readDomains(" ")).toEqual([]);
    expect(readDomains("student@example.edu")).toBeNull();
    expect(domainsLine(["example.edu", "example.org"])).toBe(
      "@example.edu, @example.org",
    );
  });
});
