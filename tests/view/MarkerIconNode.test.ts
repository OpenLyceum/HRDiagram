/**
 * MarkerIconNode.test.ts
 *
 * Legend markers are painted on a canvas, so they must repaint themselves when the colour profile changes.
 */

import { CanvasNode, colorProfileProperty } from "scenerystack/scenery";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MarkerIconNode } from "../../src/common/view/MarkerIconNode.js";
import { SAMPLE_STYLES } from "../../src/star-samples/view/StarPlotNode.js";

describe("MarkerIconNode", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    colorProfileProperty.reset();
  });

  it.each(SAMPLE_STYLES)("repaints the $shape in projector mode, until it is disposed", (style) => {
    const icon = new MarkerIconNode(style);
    const invalidatePaint = vi.spyOn(CanvasNode.prototype, "invalidatePaint");
    colorProfileProperty.value = "projector";
    expect(invalidatePaint).toHaveBeenCalled();

    icon.dispose();
    invalidatePaint.mockClear();
    colorProfileProperty.value = "default";
    expect(invalidatePaint).not.toHaveBeenCalled();
  });
});
