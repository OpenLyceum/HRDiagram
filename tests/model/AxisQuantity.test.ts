/**
 * AxisQuantity.test.ts
 *
 * Axis ranges, round trips, and where the class curves land on axes whose value the curve's source gives.
 */

import { describe, expect, it } from "vitest";
import { AxisQuantity } from "../../src/common/model/AxisQuantity.js";
import { luminosityClassCurve } from "../../src/common/model/luminosityClasses.js";
import { temperatureFromCode } from "../../src/common/model/spectralTypes.js";
import { WHITE_DWARF_TABLE } from "../../src/common/model/stellarPhysics.js";
import { CURSOR_LUMINOSITY_RANGE, CURSOR_TEMPERATURE_RANGE } from "../../src/HRDiagramConstants.js";

describe("the movable star's range", () => {
  // The extreme magnitudes are not all at the corners, because BC_V peaks near 7000 K.
  const { min, max } = CURSOR_TEMPERATURE_RANGE;
  const temperatures = Array.from({ length: 200 }, (_, i) => min * (max / min) ** (i / 199));
  const luminosities = [CURSOR_LUMINOSITY_RANGE.min, 1, CURSOR_LUMINOSITY_RANGE.max];

  it.each([...AxisQuantity.HORIZONTAL, ...AxisQuantity.VERTICAL])("fits on the $key axis", (quantity) => {
    const range = quantity.chartRange;
    for (const temperature of temperatures) {
      for (const luminosity of luminosities) {
        const value = quantity.chartValueOf(temperature, luminosity);
        expect(value).toBeGreaterThanOrEqual(range.min);
        expect(value).toBeLessThanOrEqual(range.max);
      }
    }
  });
});

describe("round trips", () => {
  it.each([...AxisQuantity.HORIZONTAL])("reads the temperature back from the $key axis", (quantity) => {
    for (const temperature of [2700, 4000, 5772, 9000, 25000]) {
      expect(quantity.temperatureAt(quantity.chartValueOf(temperature, 1)) / temperature).toBeCloseTo(1, 2);
    }
  });

  it.each([...AxisQuantity.VERTICAL])("reads the luminosity back from the $key axis", (quantity) => {
    for (const luminosity of [1e-4, 1, 1e6]) {
      expect(quantity.luminosityAt(quantity.chartValueOf(5000, luminosity), 5000) / luminosity).toBeCloseTo(1, 8);
    }
  });
});

describe("class curves", () => {
  it("draws a K0 III point at K0 on the spectral-type axis, not at a dwarf's type for its temperature", () => {
    const temperature = temperatureFromCode(50, "III");
    const point = luminosityClassCurve("III").find((p) => p.temperature === temperature);
    if (!point) {
      throw new Error("no K0 III point");
    }
    expect(AxisQuantity.SPECTRAL_TYPE.chartValueOfCurvePoint(point)).toBe(50);
    expect(AxisQuantity.SPECTRAL_TYPE.chartValueOf(point.temperature, point.luminosity)).toBeGreaterThan(53);
  });

  it("draws the white dwarfs at their tabulated colours and magnitudes, all the way to the hot end", () => {
    const curve = luminosityClassCurve("D");
    expect(curve.length).toBe(WHITE_DWARF_TABLE.length);
    for (const row of WHITE_DWARF_TABLE) {
      const point = curve.find((p) => p.temperature === row.teff);
      if (!point) {
        throw new Error(`no white dwarf point at ${row.teff} K`);
      }
      for (const [quantity, value] of [
        [AxisQuantity.BP_RP, row.bpRp],
        [AxisQuantity.COLOR_INDEX, row.bv],
        [AxisQuantity.ABSOLUTE_G, row.mG],
        [AxisQuantity.ABSOLUTE_MAGNITUDE, row.mV],
      ] as const) {
        expect(quantity.acceptsCurvePoint(point)).toBe(true);
        expect(quantity.chartValueOfCurvePoint(point)).toBe(value);
      }
    }
  });

  it("keeps reddening down the main sequence on the BP − RP axis", () => {
    const values = luminosityClassCurve("V")
      .filter((p) => AxisQuantity.BP_RP.acceptsCurvePoint(p))
      .map((p) => AxisQuantity.BP_RP.chartValueOfCurvePoint(p));
    expect(values.length).toBeGreaterThan(50);
    values.slice(1).forEach((value, i) => {
      expect(value).toBeGreaterThan(values[i] ?? Number.POSITIVE_INFINITY);
    });
  });
});
