/**
 * projectorColors.test.ts
 *
 * The Gaia Census distance colours must stand out from the white chart in projector mode.
 */

import { type Color, colorProfileProperty } from "scenerystack/scenery";
import { afterEach, describe, expect, it } from "vitest";
import HRDiagramColors from "../../src/HRDiagramColors.js";

const linear = (channel: number): number => {
  const c = channel / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
const luminance = (color: Color): number =>
  0.2126 * linear(color.r) + 0.7152 * linear(color.g) + 0.0722 * linear(color.b);
const contrast = (a: Color, b: Color): number => {
  const [dark, light] = [luminance(a), luminance(b)].sort((x, y) => x - y) as [number, number];
  return (light + 0.05) / (dark + 0.05);
};

describe("distance-bin colours", () => {
  afterEach(() => {
    colorProfileProperty.reset();
  });

  it.each(["default", "projector"])("have a contrast of at least 3 : 1 on the %s chart", (profile) => {
    colorProfileProperty.value = profile;
    for (const property of [
      HRDiagramColors.distanceBin0ColorProperty,
      HRDiagramColors.distanceBin1ColorProperty,
      HRDiagramColors.distanceBin2ColorProperty,
      HRDiagramColors.distanceBin3ColorProperty,
      HRDiagramColors.distanceBin4ColorProperty,
    ]) {
      const background = HRDiagramColors.chartBackgroundColorProperty.value;
      expect(contrast(property.value, background)).toBeGreaterThanOrEqual(3);
    }
  });
});
