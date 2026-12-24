import { GAIA_CENSUS_SCREEN_VIEW_SETTINGS } from "../../HRDiagramConstants.js";
/**
 * GaiaCensusScreenView.ts
 *
 * The Gaia Census screen: about 44 000 real stars within 100 pc on the HR diagram, a distance limit and
 * an optional brightness limit, the share of each kind of star among those plotted, and colouring by
 * kind or by distance. Guides and axis choices sit under the diagram.
 */

import { DerivedProperty, Multilink, type TReadOnlyProperty } from "scenerystack/axon";
import { roundToInterval } from "scenerystack/dot";
import { type EmptySelfOptions, optionize } from "scenerystack/phet-core";
import { StringUtils } from "scenerystack/phetcommon";
import { Circle, GridBox, HBox, Node, Rectangle, Text, VBox } from "scenerystack/scenery";
import { ResetAllButton } from "scenerystack/scenery-phet";
import { ScreenView, type ScreenViewOptions } from "scenerystack/sim";
import { AquaRadioButtonGroup, Checkbox, HSlider } from "scenerystack/sun";
import { FLAT_RESET_ALL_BUTTON_OPTIONS } from "../../common/HRDiagramButtonOptions.js";
import { HR_DIAGRAM_CHECKBOX_OPTIONS, HR_DIAGRAM_SLIDER_OPTIONS } from "../../common/HRDiagramControlOptions.js";
import { HRDiagramPanel } from "../../common/HRDiagramPanel.js";
import type { PlottableStar } from "../../common/model/AxisQuantity.js";
import { StarCategory } from "../../common/model/StarCategory.js";
import { spectralCodeFromTemperature } from "../../common/model/spectralTypes.js";
import { AxisControlsNode } from "../../common/view/AxisControlsNode.js";
import { formatFixed, formatInteger } from "../../common/view/format.js";
import { HRChartNode } from "../../common/view/HRChartNode.js";
import { HROverlayNode } from "../../common/view/HROverlayNode.js";
import { OverlayCheckboxGroup } from "../../common/view/OverlayCheckboxGroup.js";
import { HIDDEN_GROUP, PointCloudNode, type PointStyle } from "../../common/view/PointCloudNode.js";
import { chartStripAndPanelsLayout, placeInRegion } from "../../common/view/ScreenLayout.js";
import { SunMarkerNode } from "../../common/view/SunMarkerNode.js";
import HRDiagramColors from "../../HRDiagramColors.js";
import { CHART, CONTROLS, FONTS, GAIA, GAIA_SLIDERS, PANEL } from "../../HRDiagramConstants.js";
import { StringManager } from "../../i18n/StringManager.js";
import { ColorBy } from "../model/ColorBy.js";
import type { GaiaCensusModel } from "../model/GaiaCensusModel.js";
import { GaiaCensusScreenSummaryContent } from "./GaiaCensusScreenSummaryContent.js";

export type GaiaCensusScreenViewOptions = ScreenViewOptions;

const PANEL_CONTENT_WIDTH: number = PANEL.CONTENT_WIDTH;

/** Kinds of star in drawing order: the commonest first, so rarer kinds land on top. */
const DRAW_ORDER = [
  StarCategory.DWARF,
  StarCategory.WHITE_DWARF,
  StarCategory.SUBGIANT,
  StarCategory.GIANT,
  StarCategory.SUPERGIANT,
];

const CATEGORY_COLORS = new Map([
  [StarCategory.DWARF, HRDiagramColors.dwarfColorProperty],
  [StarCategory.SUBGIANT, HRDiagramColors.subgiantColorProperty],
  [StarCategory.GIANT, HRDiagramColors.giantColorProperty],
  [StarCategory.SUPERGIANT, HRDiagramColors.supergiantColorProperty],
  [StarCategory.WHITE_DWARF, HRDiagramColors.whiteDwarfColorProperty],
]);

/** Distance-bin colours, near (warm) to far (cool); legible in both colour profiles. */
const DISTANCE_COLORS = [
  HRDiagramColors.distanceBin0ColorProperty,
  HRDiagramColors.distanceBin1ColorProperty,
  HRDiagramColors.distanceBin2ColorProperty,
  HRDiagramColors.distanceBin3ColorProperty,
  HRDiagramColors.distanceBin4ColorProperty,
];

export class GaiaCensusScreenView extends ScreenView {
  public constructor(model: GaiaCensusModel, providedOptions?: GaiaCensusScreenViewOptions) {
    const options = optionize<GaiaCensusScreenViewOptions, EmptySelfOptions, ScreenViewOptions>()(
      { screenSummaryContent: new GaiaCensusScreenSummaryContent(model) },
      providedOptions,
    );
    super(options);

    const common = StringManager.getInstance().getCommonStrings();
    const strings = StringManager.getInstance().getGaiaCensusStrings();
    const a11y = StringManager.getInstance().getGaiaCensusA11yStrings();
    const layout = chartStripAndPanelsLayout(this.layoutBounds);
    const listParent = new Node();
    const census = model.census;
    const textNode = (
      value: TReadOnlyProperty<string> | string,
      maxWidth = PANEL_CONTENT_WIDTH,
      font = FONTS.LABEL,
    ): Text => new Text(value, { font, fill: HRDiagramColors.textColorProperty, maxWidth });

    // ── Diagram ───────────────────────────────────────────────────────────────
    const chart = new HRChartNode(
      model.settings.xQuantityProperty,
      model.settings.yQuantityProperty,
      CHART.WIDTH,
      CHART.SHORT_HEIGHT,
    );
    const cloud = new PointCloudNode(chart.chartTransform);
    chart.plotLayer.children = [cloud, new HROverlayNode(chart, model.settings), new SunMarkerNode(chart)];

    // Chart coordinates change only with the axes; groups change with the limits and the colouring.
    let xs = new Float64Array(census.size);
    let ys = new Float64Array(census.size);
    const computePositions = (): void => {
      xs = new Float64Array(census.size);
      ys = new Float64Array(census.size);
      const x = chart.xQuantity;
      const y = chart.yQuantity;
      for (let i = 0; i < census.size; i++) {
        const temperature = census.temperature[i] ?? Number.NaN;
        const star: PlottableStar = {
          temperature,
          luminosity: census.luminosity[i] ?? Number.NaN,
          absoluteV: census.absoluteV[i] ?? Number.NaN,
          absoluteG: census.absoluteG[i] ?? Number.NaN,
          colorIndex: Number.NaN,
          bpRp: census.bpRp[i] ?? Number.NaN,
          spectralCode: spectralCodeFromTemperature(temperature),
        };
        xs[i] = x.chartValueOfStar(star);
        ys[i] = y.chartValueOfStar(star);
      }
    };
    const kindStyles: PointStyle[] = DRAW_ORDER.map((category) => ({
      css: () => (CATEGORY_COLORS.get(category) ?? HRDiagramColors.textColorProperty).value.toCSS(),
      radius: category === StarCategory.DWARF ? GAIA.POINT_RADIUS : GAIA.POINT_RADIUS + GAIA.GIANT_RADIUS_EXTRA,
      alpha: category === StarCategory.DWARF ? GAIA.DWARF_ALPHA : GAIA.OTHER_ALPHA,
    }));
    const distanceStyles: PointStyle[] = DISTANCE_COLORS.map((color) => ({
      css: () => color.value.toCSS(),
      radius: GAIA.POINT_RADIUS,
      alpha: GAIA.DWARF_ALPHA,
    }));
    const redraw = (): void => {
      const { mask } = model.selectionProperty.value;
      const byKind = model.colorByProperty.value === ColorBy.KIND;
      const groups = new Uint8Array(census.size);
      for (let i = 0; i < census.size; i++) {
        if (mask[i] !== 1) {
          groups[i] = HIDDEN_GROUP;
        } else if (byKind) {
          groups[i] = DRAW_ORDER.indexOf(census.categories[i] as StarCategory);
        } else {
          // Far stars first, so the nearer (fewer) stars land on top.
          const bin = Math.min(
            DISTANCE_COLORS.length - 1,
            Math.floor((census.distance[i] ?? 0) / GAIA.DISTANCE_BIN_WIDTH),
          );
          groups[i] = DISTANCE_COLORS.length - 1 - bin;
        }
      }
      const styles = byKind ? kindStyles : [...distanceStyles].reverse();
      cloud.setPoints({ xs, ys, groups }, styles);
    };
    chart.chartTransform.changedEmitter.addListener(() => {
      computePositions();
      redraw();
    });
    computePositions();
    Multilink.multilink([model.selectionProperty, model.colorByProperty], redraw);
    for (const color of [...CATEGORY_COLORS.values(), ...DISTANCE_COLORS]) {
      color.lazyLink(() => cloud.repaint());
    }

    // ── Which stars? ──────────────────────────────────────────────────────────
    const valueText = (pattern: TReadOnlyProperty<string>, property: TReadOnlyProperty<number>, decimals: number) =>
      new DerivedProperty([pattern, property], (p, value) =>
        StringUtils.fillIn(p, { value: formatFixed(value, decimals) }),
      );
    const slider = (
      property: typeof model.distanceLimitProperty,
      name: TReadOnlyProperty<string>,
      valuePattern: TReadOnlyProperty<string>,
      decimals: number,
      steps: { keyboardStep: number; shiftKeyboardStep: number; pageKeyboardStep: number },
      enabledProperty?: TReadOnlyProperty<boolean>,
    ): HSlider =>
      new HSlider(property, property.range, {
        ...HR_DIAGRAM_SLIDER_OPTIONS,
        ...steps,
        trackSize: HR_DIAGRAM_SLIDER_OPTIONS.trackSize.copy().setWidth(GAIA.SLIDER_TRACK_WIDTH),
        accessibleName: name,
        constrainValue: (value: number) => roundToInterval(value, 10 ** -decimals),
        pdomCreateAriaValueText: (value: number | null) =>
          StringUtils.fillIn(valuePattern.value, { value: value === null ? "" : formatFixed(value, decimals) }),
        pdomCreateContextResponseAlert: () =>
          StringUtils.fillIn(strings.plottedPatternStringProperty.value, {
            count: formatInteger(model.selectionProperty.value.count),
          }),
        pdomDependencies: [valuePattern, strings.plottedPatternStringProperty],
        ...(enabledProperty ? { enabledProperty } : {}),
      });
    const distanceSlider = slider(
      model.distanceLimitProperty,
      strings.distanceLimitStringProperty,
      a11y.controls.distanceValuePatternStringProperty,
      0,
      {
        keyboardStep: GAIA_SLIDERS.DISTANCE_KEYBOARD_STEP,
        shiftKeyboardStep: GAIA_SLIDERS.DISTANCE_SHIFT_STEP,
        pageKeyboardStep: GAIA_SLIDERS.DISTANCE_PAGE_STEP,
      },
    );
    const brightnessSlider = slider(
      model.brightnessLimitProperty,
      strings.brightnessLimitStringProperty,
      a11y.controls.magnitudeValuePatternStringProperty,
      1,
      {
        keyboardStep: GAIA_SLIDERS.BRIGHTNESS_KEYBOARD_STEP,
        shiftKeyboardStep: GAIA_SLIDERS.BRIGHTNESS_SHIFT_STEP,
        pageKeyboardStep: GAIA_SLIDERS.BRIGHTNESS_PAGE_STEP,
      },
      model.brightnessLimitEnabledProperty,
    );
    brightnessSlider.addMajorTick(GAIA.NAKED_EYE_LIMIT_V);
    const brightnessCheckbox = new Checkbox(
      model.brightnessLimitEnabledProperty,
      new HBox({
        spacing: GAIA_CENSUS_SCREEN_VIEW_SETTINGS.BRIGHTNESS_CHECKBOX_SPACING,
        children: [
          textNode(
            strings.brightnessLimitStringProperty,
            GAIA_CENSUS_SCREEN_VIEW_SETTINGS.BRIGHTNESS_LIMIT_TEXT_NODE_MAX_WIDTH,
          ),
          new Text(valueText(strings.magnitudePatternStringProperty, model.brightnessLimitProperty, 1), {
            font: FONTS.READOUT,
            fill: HRDiagramColors.textColorProperty,
            maxWidth: GAIA_CENSUS_SCREEN_VIEW_SETTINGS.BRIGHTNESS_CHECKBOX_MAX_WIDTH,
          }),
        ],
      }),
      {
        ...HR_DIAGRAM_CHECKBOX_OPTIONS,
        accessibleName: strings.brightnessLimitStringProperty,
        accessibleContextResponseChecked: a11y.responses.brightnessLimitEnabledStringProperty,
        accessibleContextResponseUnchecked: a11y.responses.brightnessLimitDisabledStringProperty,
      },
    );
    const selectionPanel = new HRDiagramPanel(
      new VBox({
        spacing: GAIA_CENSUS_SCREEN_VIEW_SETTINGS.SELECTION_PANEL_SPACING,
        align: "left",
        children: [
          textNode(strings.selectionTitleStringProperty, PANEL_CONTENT_WIDTH, FONTS.TITLE),
          new HBox({
            spacing: GAIA_CENSUS_SCREEN_VIEW_SETTINGS.DISTANCE_LIMIT_ROW_SPACING,
            children: [
              textNode(
                strings.distanceLimitStringProperty,
                GAIA_CENSUS_SCREEN_VIEW_SETTINGS.DISTANCE_LIMIT_TEXT_NODE_MAX_WIDTH,
              ),
              new Text(valueText(strings.distancePatternStringProperty, model.distanceLimitProperty, 0), {
                font: FONTS.READOUT,
                fill: HRDiagramColors.textColorProperty,
                maxWidth: GAIA_CENSUS_SCREEN_VIEW_SETTINGS.SELECTION_PANEL_MAX_WIDTH,
              }),
            ],
          }),
          distanceSlider,
          brightnessCheckbox,
          brightnessSlider,
          textNode(strings.nakedEyeStringProperty, PANEL_CONTENT_WIDTH, FONTS.SMALL),
        ],
      }),
      { minWidth: PANEL_CONTENT_WIDTH + PANEL.MIN_WIDTH_INSET },
    );

    // ── What kinds of star? ───────────────────────────────────────────────────
    const categoryNames = common.categories;
    const rows = StarCategory.enumeration.values.map((category) => {
      const shareProperty = new DerivedProperty([model.selectionProperty], (selection) =>
        selection.count === 0 ? 0 : (selection.countsByCategory.get(category) ?? 0) / selection.count,
      );
      const percentText = (fraction: number): string =>
        formatFixed(100 * fraction, fraction < 0.01 && fraction > 0 ? 2 : 1);
      const percentProperty = new DerivedProperty(
        [strings.percentPatternStringProperty, shareProperty],
        (pattern, fraction) => StringUtils.fillIn(pattern, { value: percentText(fraction) }),
      );
      const countProperty = new DerivedProperty([model.selectionProperty], (selection) =>
        formatInteger(selection.countsByCategory.get(category) ?? 0),
      );
      const nameProperty = categoryNames[`${category.key}StringProperty`];
      const nameNode = textNode(nameProperty, GAIA_CENSUS_SCREEN_VIEW_SETTINGS.ROWS_MAX_WIDTH, FONTS.SMALL);
      // The cells are only drawn; the name carries the whole row for screen readers.
      nameNode.accessibleParagraph = new DerivedProperty(
        [a11y.kindRowPatternStringProperty, nameProperty, countProperty, shareProperty],
        (pattern, kind, count, fraction) =>
          StringUtils.fillIn(pattern, { kind, count, percent: percentText(fraction) }),
      );
      const bar = new Rectangle(0, 0, 1, GAIA.BAR_HEIGHT, { fill: CATEGORY_COLORS.get(category) ?? "white" });
      shareProperty.link((fraction) => {
        bar.rectWidth = Math.max(GAIA.BAR_MIN_WIDTH, GAIA.BAR_MAX_WIDTH * fraction);
      });
      return [
        new Circle(GAIA.CATEGORY_SWATCH_RADIUS, { fill: CATEGORY_COLORS.get(category) ?? "white" }),
        nameNode,
        textNode(countProperty, GAIA_CENSUS_SCREEN_VIEW_SETTINGS.COUNT_COLUMN_MAX_WIDTH, FONTS.SMALL),
        textNode(percentProperty, GAIA_CENSUS_SCREEN_VIEW_SETTINGS.PERCENT_COLUMN_MAX_WIDTH, FONTS.SMALL),
        new Node({
          children: [new Rectangle(0, 0, GAIA.BAR_MAX_WIDTH, GAIA.BAR_HEIGHT), bar],
        }),
      ];
    });
    for (const row of rows) {
      for (const cell of row.slice(2, 4)) {
        cell.layoutOptions = { xAlign: "right" };
      }
    }
    const plottedTextProperty = new DerivedProperty(
      [strings.plottedPatternStringProperty, model.selectionProperty],
      (pattern, s) => StringUtils.fillIn(pattern, { count: formatInteger(s.count) }),
    );
    const standsForTextProperty = new DerivedProperty(
      [strings.standsForPatternStringProperty, model.selectionProperty],
      (pattern, s) => StringUtils.fillIn(pattern, { count: formatInteger(s.count / census.sampleFraction) }),
    );
    const plottedNode = textNode(plottedTextProperty);
    plottedNode.accessibleParagraph = plottedTextProperty;
    const standsForNode = textNode(standsForTextProperty, PANEL_CONTENT_WIDTH, FONTS.SMALL);
    standsForNode.accessibleParagraph = standsForTextProperty;
    const kindsPanel = new HRDiagramPanel(
      new VBox({
        spacing: GAIA_CENSUS_SCREEN_VIEW_SETTINGS.KINDS_PANEL_SPACING,
        align: "left",
        children: [
          textNode(strings.kindsTitleStringProperty, PANEL_CONTENT_WIDTH, FONTS.TITLE),
          plottedNode,
          standsForNode,
          new GridBox({
            xSpacing: GAIA_CENSUS_SCREEN_VIEW_SETTINGS.KINDS_PANEL_X_SPACING,
            ySpacing: GAIA_CENSUS_SCREEN_VIEW_SETTINGS.KINDS_PANEL_Y_SPACING,
            xAlign: "left",
            rows,
          }),
        ],
      }),
      { minWidth: PANEL_CONTENT_WIDTH + PANEL.MIN_WIDTH_INSET },
    );

    // ── Colour by ─────────────────────────────────────────────────────────────
    const colorByNames = strings;
    const colorByGroup = new AquaRadioButtonGroup(
      model.colorByProperty,
      ColorBy.enumeration.values.map((colorBy) => {
        const name = colorByNames[`${colorBy.key}StringProperty`];
        return {
          value: colorBy,
          createNode: () => textNode(name, GAIA_CENSUS_SCREEN_VIEW_SETTINGS.COLOR_BY_GROUP_MAX_WIDTH),
          options: { accessibleName: name },
        };
      }),
      {
        orientation: "horizontal",
        spacing: GAIA_CENSUS_SCREEN_VIEW_SETTINGS.COLOR_BY_GROUP_SPACING,
        radioButtonOptions: { radius: CONTROLS.RADIO_BUTTON_RADIUS },
        accessibleName: strings.colorByTitleStringProperty,
      },
    );
    const distanceLegend = new HBox({
      spacing: GAIA_CENSUS_SCREEN_VIEW_SETTINGS.DISTANCE_LEGEND_SPACING,
      children: DISTANCE_COLORS.map((color, i) => {
        const labelProperty = new DerivedProperty([strings.distanceBinPatternStringProperty], (pattern) =>
          StringUtils.fillIn(pattern, {
            min: i * GAIA.DISTANCE_BIN_WIDTH,
            max: (i + 1) * GAIA.DISTANCE_BIN_WIDTH,
          }),
        );
        return new VBox({
          spacing: 1,
          children: [
            new Circle(GAIA.LEGEND_DOT_RADIUS, { fill: color }),
            textNode(labelProperty, GAIA_CENSUS_SCREEN_VIEW_SETTINGS.DISTANCE_LEGEND_MAX_WIDTH, FONTS.SMALL),
          ],
        });
      }),
    });
    model.colorByProperty.link((colorBy) => {
      distanceLegend.visible = colorBy === ColorBy.DISTANCE;
    });
    const colorPanel = new HRDiagramPanel(
      new VBox({
        spacing: GAIA_CENSUS_SCREEN_VIEW_SETTINGS.COLOR_PANEL_SPACING,
        align: "left",
        excludeInvisibleChildrenFromBounds: false,
        children: [
          textNode(strings.colorByTitleStringProperty, PANEL_CONTENT_WIDTH, FONTS.TITLE),
          colorByGroup,
          distanceLegend,
        ],
      }),
      { minWidth: PANEL_CONTENT_WIDTH + PANEL.MIN_WIDTH_INSET },
    );

    // ── Guides and axes, under the diagram ────────────────────────────────────
    const overlayCheckboxes = new OverlayCheckboxGroup(model.settings, 2);
    const axisControls = new AxisControlsNode(model.settings, listParent);
    const strip = new HRDiagramPanel(
      new VBox({
        spacing: GAIA_CENSUS_SCREEN_VIEW_SETTINGS.STRIP_SPACING,
        children: [
          new HBox({
            spacing: GAIA_CENSUS_SCREEN_VIEW_SETTINGS.STRIP_CONTROLS_SPACING,
            align: "center",
            children: [overlayCheckboxes, axisControls],
          }),
          textNode(strings.saturationNoteStringProperty, CHART.WIDTH + 40, FONTS.SMALL),
        ],
      }),
    );

    const resetAllButton = new ResetAllButton({
      ...FLAT_RESET_ALL_BUTTON_OPTIONS,
      listener: () => {
        this.interruptSubtreeInput();
        model.reset();
      },
    });

    this.children = [
      placeInRegion(chart, layout.chart),
      placeInRegion(strip, layout.strip),
      placeInRegion(
        new VBox({
          spacing: GAIA_CENSUS_SCREEN_VIEW_SETTINGS.CHILDREN_SPACING,
          children: [selectionPanel, kindsPanel, colorPanel],
        }),
        layout.panels,
        {
          yAlign: "top",
        },
      ),
      placeInRegion(resetAllButton, layout.footer, { xAlign: "right", yAlign: "bottom" }),
      listParent,
    ];

    this.pdomPlayAreaNode.pdomOrder = [distanceSlider, brightnessCheckbox, brightnessSlider, kindsPanel, colorByGroup];
    this.pdomControlAreaNode.pdomOrder = [overlayCheckboxes, axisControls, resetAllButton];
  }
}
