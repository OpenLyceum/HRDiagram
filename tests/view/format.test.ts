/**
 * format.test.ts
 *
 * Number formatting: significant figures and rounding across powers of ten.
 */

import { describe, expect, it } from "vitest";
import { formatDecade, formatFixed, formatInteger, formatValue } from "../../src/common/view/format.js";

const NNBSP = formatInteger(1000).charAt(1);

describe("formatValue", () => {
  it.each([
    [123_456, "1.23 × 10⁵"],
    [999_999, "1.00 × 10⁶"],
    [99_999, "1.00 × 10⁵"],
    [0.0009999, "0.00100"],
    [0.00099996, "0.00100"],
    [0.000123, "1.23 × 10⁻⁴"],
    [0.001, "0.00100"],
    [9.996, "10.0"],
    [99.96, "100"],
    [999.6, `1${NNBSP}000`],
    [12_345, `12${NNBSP}300`],
    [1, "1.00"],
    [-0.4567, "−0.457"],
    [-250_000, "−2.50 × 10⁵"],
    [0, "0"],
    [Number.NaN, "—"],
  ])("writes %d to three figures as %s", (value, text) => {
    expect(formatValue(value, 3)).toBe(text);
  });

  it("writes one figure without a decimal point", () => {
    expect(formatValue(0.001, 1)).toBe("0.001");
    expect(formatValue(1000, 1)).toBe(`1${NNBSP}000`);
    expect(formatValue(1e6, 1)).toBe("1 × 10⁶");
  });
});

describe("other formatters", () => {
  it("writes decades and fixed decimals", () => {
    expect(formatDecade(-2)).toBe("0.01");
    expect(formatDecade(5)).toBe("10⁵");
    expect(formatFixed(-1.25, 1)).toMatch(/^−1\.[23]$/);
  });
});
