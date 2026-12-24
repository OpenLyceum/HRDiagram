/**
 * screenModels.test.ts
 *
 * Stepping through the real stars, and the Radius screen's constraints.
 */

import { describe, expect, it } from "vitest";
import { RadiusModel } from "../../src/radius/model/RadiusModel.js";
import { StarConstraint } from "../../src/radius/model/StarConstraint.js";
import { StarSamplesModel } from "../../src/star-samples/model/StarSamplesModel.js";

describe("StarSamplesModel.stepSelection", () => {
  it("steps to cooler stars with +1 and hotter stars with −1", () => {
    const model = new StarSamplesModel();
    model.stepSelection(1);
    const hottest = model.selectedStarProperty.value;
    model.stepSelection(1);
    const second = model.selectedStarProperty.value;
    expect(second?.temperature ?? 0).toBeLessThanOrEqual(hottest?.temperature ?? 0);
    expect(second).not.toBe(hottest);
    model.stepSelection(-1);
    expect(model.selectedStarProperty.value).toBe(hottest);
  });
});

describe("RadiusModel.constrain", () => {
  it("holds the chosen quantity at the star's own value", () => {
    const model = new RadiusModel();
    expect(model.constrain(model.starB, 4000, 10)).toEqual({ temperature: 4000, luminosity: 10 });
    model.constraintProperty.value = StarConstraint.HOLD_TEMPERATURE;
    expect(model.constrain(model.starB, 4000, 10)).toEqual({
      temperature: model.starB.temperatureProperty.value,
      luminosity: 10,
    });
    model.constraintProperty.value = StarConstraint.HOLD_LUMINOSITY;
    expect(model.constrain(model.starB, 4000, 10)).toEqual({
      temperature: 4000,
      luminosity: model.starB.luminosityProperty.value,
    });
  });
});
