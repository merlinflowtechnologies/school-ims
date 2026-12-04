import { describe, expect, it } from "vitest";
import { INITIAL_NOTICES, sortNoticesByPriority } from "../lib/erp-seed";

describe("sortNoticesByPriority", () => {
  it("orders merged notices monotonically by priority tier", () => {
    const sorted = sortNoticesByPriority(INITIAL_NOTICES);
    const priorities = sorted.map((n) => n.priority);

    expect(priorities).toEqual([
      "High",
      "High",
      "Important",
      "Medium",
      "Normal",
      "Normal",
      "Low",
    ]);
  });

  it("orders general notices strictly from High -> Medium -> Low priority", () => {
    const generalOnly = INITIAL_NOTICES.filter(
      (n) => n.priority === "High" || n.priority === "Medium" || n.priority === "Low",
    );
    const sorted = sortNoticesByPriority(generalOnly);

    expect(sorted.map((n) => n.priority)).toEqual(["High", "High", "Medium", "Low"]);
  });
});
