import { describe, expect, it } from "vitest";
import {
  defaultMultipliers,
  MAX_MULTIPLIERS,
  multiplierLabelError,
  rankComparisonEntries,
  totalUnits,
  unitPrice,
} from "./price-comparison-math";

describe("unit price comparisons", () => {
  it("allows no more than four custom multiplier columns", () => {
    expect(MAX_MULTIPLIERS).toBe(4);
    expect(multiplierLabelError(["a", "b", "c", "d"])).toBeNull();
    expect(multiplierLabelError(["a", "b", "c", "d", "e"])).toBe(
      "Use between 1 and 4 multiplier labels.",
    );
  });

  it("defaults every multiplier to one", () => {
    expect(defaultMultipliers(3)).toEqual([1, 1, 1]);
  });

  it("calculates the tissue example as 4,000 pulls and $0.0025 per pull", () => {
    expect(totalUnits([200, 4, 5])).toBe(4000);
    expect(unitPrice([200, 4, 5], 10)).toBe(0.0025);
  });

  it("ranks the cheaper brand per pull and shows the percentage difference", () => {
    const result = rankComparisonEntries([
      { id: "x", brand_name: "Brand X", multipliers: [200, 4, 5], price: 10 },
      { id: "y", brand_name: "Brand Y", multipliers: [300, 4, 4], price: 11 },
    ]);
    expect(result[0]?.entry.id).toBe("y");
    expect(result[0]?.best).toBe(true);
    expect(result[1]?.percentMore).toBeCloseTo(9.0909, 3);
  });

  it("rejects zero or negative multipliers", () => {
    expect(() => totalUnits([200, 0, 5])).toThrow("Every multiplier must be greater than zero.");
  });
});
