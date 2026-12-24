import { RADIUS_SCREEN_VIEW_SETTINGS } from "../../HRDiagramConstants.js";
/**
 * RadiusScreenView.ts
 *
 * The Radius screen: two movable stars on a temperature–luminosity diagram with lines of equal radius,
 * a table comparing them (B ÷ A for T, L and R), the Stefan–Boltzmann ratio worked out with the current
 * numbers, the two stars drawn to scale, and a choice to hold a moving star's luminosity or temperature.
 */

import { DerivedProperty, type TReadOnlyProperty } from "scenerystack/axon";
import { type EmptySelfOptions, optionize } from "scenerystack/phet-core";
import { StringUtils } from "scenerystack/phetcommon";
import { GridBox, HSeparator, Node, RichText, Text, VBox } from "scenerystack/scenery";
import { ResetAllButton } from "scenerystack/scenery-phet";
import { ScreenView, type ScreenViewOptions } from "scenerystack/sim";
import { AquaRadioButtonGroup } from "scenerystack/sun";
import { Utterance } from "scenerystack/utterance-queue";
import { FLAT_RESET_ALL_BUTTON_OPTIONS } from "../../common/HRDiagramButtonOptions.js";
import { HRDiagramPanel } from "../../common/HRDiagramPanel.js";
import type { MovableStar } from "../../common/model/MovableStar.js";
import { CursorStarNode } from "../../common/view/CursorStarNode.js";
import { formatInteger, formatValue } from "../../common/view/format.js";
import { HRChartNode } from "../../common/view/HRChartNode.js";
import { HROverlayNode } from "../../common/view/HROverlayNode.js";
import { OverlayCheckboxGroup } from "../../common/view/OverlayCheckboxGroup.js";
import { chartAndPanelsLayout, placeInRegion } from "../../common/view/ScreenLayout.js";
import { SizeComparisonNode } from "../../common/view/SizeComparisonNode.js";
import { SunMarkerNode } from "../../common/view/SunMarkerNode.js";
import HRDiagramColors from "../../HRDiagramColors.js";
import { CHART, CONTROLS, FONTS, PANEL } from "../../HRDiagramConstants.js";
import { StringManager } from "../../i18n/StringManager.js";
import type { HRDiagramPreferencesModel } from "../../preferences/HRDiagramPreferencesModel.js";
import type { RadiusModel } from "../model/RadiusModel.js";
import { StarConstraint } from "../model/StarConstraint.js";
import { RadiusScreenSummaryContent } from "./RadiusScreenSummaryContent.js";

export type RadiusScreenViewOptions = ScreenViewOptions;

const PANEL_CONTENT_WIDTH: number = PANEL.CONTENT_WIDTH;

export class RadiusScreenView extends ScreenView {
  public constructor(
    model: RadiusModel,
    preferences: HRDiagramPreferencesModel,
    providedOptions?: RadiusScreenViewOptions,
  ) {
    const options = optionize<RadiusScreenViewOptions, EmptySelfOptions, ScreenViewOptions>()(
      { screenSummaryContent: new RadiusScreenSummaryContent(model) },
      providedOptions,
    );
    super(options);

    const common = StringManager.getInstance().getCommonStrings();
    const strings = StringManager.getInstance().getRadiusStrings();
    const a11y = StringManager.getInstance().getRadiusA11yStrings();
    const layout = chartAndPanelsLayout(this.layoutBounds);

    // ── Diagram ───────────────────────────────────────────────────────────────
    const chart = new HRChartNode(
      model.settings.xQuantityProperty,
      model.settings.yQuantityProperty,
      CHART.WIDTH,
      CHART.TALL_HEIGHT,
    );
    const cursorFor = (star: MovableStar, label: TReadOnlyProperty<string>, name: TReadOnlyProperty<string>) =>
      new CursorStarNode(
        chart,
        star.temperatureProperty,
        star.luminosityProperty,
        (temperature, luminosity) => star.setTemperatureLuminosity(temperature, luminosity),
        {
          label,
          constrain: (temperature, luminosity) => model.constrain(star, temperature, luminosity),
          accessibleName: name,
          accessibleHelpText: a11y.controls.starHelpStringProperty,
        },
      );
    const cursorA = cursorFor(model.starA, strings.starAStringProperty, a11y.controls.starAStringProperty);
    const cursorB = cursorFor(model.starB, strings.starBStringProperty, a11y.controls.starBStringProperty);
    chart.plotLayer.children = [new HROverlayNode(chart, model.settings), new SunMarkerNode(chart), cursorA, cursorB];

    // ── Comparison table ──────────────────────────────────────────────────────
    const text = (
      value: TReadOnlyProperty<string> | string,
      font = FONTS.READOUT,
      maxWidth: number = RADIUS_SCREEN_VIEW_SETTINGS.DEFAULT_MAX_WIDTH,
    ): RichText => new RichText(value, { font, fill: HRDiagramColors.textColorProperty, maxWidth });
    const formatted = (
      pattern: TReadOnlyProperty<string>,
      property: TReadOnlyProperty<number>,
      format: (value: number) => string,
    ): TReadOnlyProperty<string> =>
      new DerivedProperty([pattern, property], (p, value) => StringUtils.fillIn(p, { value: format(value) }));
    const kelvin = (property: TReadOnlyProperty<number>) =>
      formatted(common.units.kelvinPatternStringProperty, property, (T) =>
        formatInteger(Number(T.toPrecision(RADIUS_SCREEN_VIEW_SETTINGS.KELVIN_SIGNIFICANT_FIGURES))),
      );
    const solarL = (property: TReadOnlyProperty<number>) =>
      formatted(common.units.solarLuminosityPatternStringProperty, property, (L) =>
        formatValue(L, RADIUS_SCREEN_VIEW_SETTINGS.SOLAR_L_DIGITS),
      );
    const solarR = (property: TReadOnlyProperty<number>) =>
      formatted(common.units.solarRadiusPatternStringProperty, property, (R) =>
        formatValue(R, RADIUS_SCREEN_VIEW_SETTINGS.SOLAR_R_DIGITS),
      );
    const ratio = (property: TReadOnlyProperty<number>) =>
      formatted(strings.ratioPatternStringProperty, property, (value) =>
        formatValue(value, RADIUS_SCREEN_VIEW_SETTINGS.RATIO_DIGITS),
      );

    const header = (value: TReadOnlyProperty<string>): RichText => text(value, FONTS.TITLE);
    const rowLabel = (value: TReadOnlyProperty<string>): RichText => {
      const label = text(value, FONTS.LABEL);
      label.layoutOptions = { xAlign: "left" };
      return label;
    };
    // The table's cells are only drawn; each star's header carries its values for screen readers.
    const starHeader = (
      star: MovableStar,
      letter: TReadOnlyProperty<string>,
      name: TReadOnlyProperty<string>,
    ): RichText => {
      const node = header(letter);
      node.accessibleParagraph = new DerivedProperty(
        [
          a11y.starDetailsPatternStringProperty,
          name,
          star.temperatureProperty,
          star.luminosityProperty,
          star.radiusProperty,
        ],
        (pattern, starName, temperature, luminosity, radius) =>
          StringUtils.fillIn(pattern, {
            star: starName,
            temperature: formatInteger(
              Number(temperature.toPrecision(RADIUS_SCREEN_VIEW_SETTINGS.KELVIN_SIGNIFICANT_FIGURES)),
            ),
            luminosity: formatValue(luminosity, RADIUS_SCREEN_VIEW_SETTINGS.SOLAR_L_DIGITS),
            radius: formatValue(radius, RADIUS_SCREEN_VIEW_SETTINGS.SOLAR_R_DIGITS),
          }),
      );
      return node;
    };
    const table = new GridBox({
      xSpacing: RADIUS_SCREEN_VIEW_SETTINGS.TABLE_X_SPACING,
      ySpacing: RADIUS_SCREEN_VIEW_SETTINGS.TABLE_Y_SPACING,
      xAlign: "right",
      rows: [
        [
          new Node(),
          starHeader(model.starA, strings.starAStringProperty, strings.starALabelStringProperty),
          starHeader(model.starB, strings.starBStringProperty, strings.starBLabelStringProperty),
          header(strings.ratioHeaderStringProperty),
        ],
        [
          rowLabel(common.quantities.temperatureStringProperty),
          text(kelvin(model.starA.temperatureProperty)),
          text(kelvin(model.starB.temperatureProperty)),
          text(ratio(model.temperatureRatioProperty)),
        ],
        [
          rowLabel(common.quantities.luminosityStringProperty),
          text(solarL(model.starA.luminosityProperty)),
          text(solarL(model.starB.luminosityProperty)),
          text(ratio(model.luminosityRatioProperty)),
        ],
        [
          rowLabel(common.quantities.radiusStringProperty),
          text(solarR(model.starA.radiusProperty)),
          text(solarR(model.starB.radiusProperty)),
          text(ratio(model.radiusRatioProperty)),
        ],
      ],
    });

    const workedEquation = (equationPattern: TReadOnlyProperty<string>): TReadOnlyProperty<string> =>
      new DerivedProperty(
        [equationPattern, model.luminosityRatioProperty, model.temperatureRatioProperty, model.radiusRatioProperty],
        (pattern, luminosity, temperature, radius) =>
          StringUtils.fillIn(pattern, {
            luminosity: formatValue(luminosity, RADIUS_SCREEN_VIEW_SETTINGS.EQUATION_DIGITS),
            temperature: formatValue(temperature, RADIUS_SCREEN_VIEW_SETTINGS.EQUATION_DIGITS),
            radius: formatValue(radius, RADIUS_SCREEN_VIEW_SETTINGS.EQUATION_RADIUS_DIGITS),
          }),
      );
    const equations = new VBox({
      spacing: RADIUS_SCREEN_VIEW_SETTINGS.EQUATION_BLOCK_SPACING,
      align: "left",
      visibleProperty: preferences.showEquationsProperty,
      accessibleParagraph: workedEquation(a11y.equationPatternStringProperty),
      children: [
        text(strings.ruleStringProperty, FONTS.READOUT, PANEL_CONTENT_WIDTH),
        text(workedEquation(strings.equationPatternStringProperty), FONTS.READOUT, PANEL_CONTENT_WIDTH),
      ],
    });

    const comparePanel = new HRDiagramPanel(
      new VBox({
        spacing: RADIUS_SCREEN_VIEW_SETTINGS.COMPARE_PANEL_SPACING,
        align: "left",
        children: [
          new Text(strings.compareTitleStringProperty, {
            font: FONTS.TITLE,
            fill: HRDiagramColors.textColorProperty,
            maxWidth: PANEL_CONTENT_WIDTH,
          }),
          table,
          equations,
          new HSeparator({ stroke: HRDiagramColors.panelBorderColorProperty }),
          new SizeComparisonNode(
            {
              temperatureProperty: model.starA.temperatureProperty,
              radiusProperty: model.starA.radiusProperty,
              labelProperty: strings.starALabelStringProperty,
            },
            {
              temperatureProperty: model.starB.temperatureProperty,
              radiusProperty: model.starB.radiusProperty,
              labelProperty: strings.starBLabelStringProperty,
            },
          ),
        ],
      }),
      { minWidth: PANEL_CONTENT_WIDTH + PANEL.MIN_WIDTH_INSET },
    );

    // ── Constraint and guides ─────────────────────────────────────────────────
    const constraintNames = strings;
    const constraintGroup = new AquaRadioButtonGroup(
      model.constraintProperty,
      StarConstraint.enumeration.values.map((constraint) => {
        const name = constraintNames[`${constraint.key}StringProperty`];
        return {
          value: constraint,
          createNode: () =>
            new Text(name, {
              font: FONTS.LABEL,
              fill: HRDiagramColors.textColorProperty,
              maxWidth: PANEL_CONTENT_WIDTH - PANEL.LABEL_INSET,
            }),
          options: { accessibleName: name },
        };
      }),
      {
        spacing: RADIUS_SCREEN_VIEW_SETTINGS.CONSTRAINT_GROUP_SPACING,
        radioButtonOptions: { radius: CONTROLS.RADIO_BUTTON_RADIUS },
        accessibleName: strings.constraintTitleStringProperty,
      },
    );
    const overlayCheckboxes = new OverlayCheckboxGroup(model.settings);
    const settingsPanel = new HRDiagramPanel(
      new VBox({
        spacing: RADIUS_SCREEN_VIEW_SETTINGS.SETTINGS_PANEL_SPACING,
        align: "left",
        children: [
          new Text(strings.constraintTitleStringProperty, {
            font: FONTS.TITLE,
            fill: HRDiagramColors.textColorProperty,
            maxWidth: PANEL_CONTENT_WIDTH,
          }),
          constraintGroup,
          new HSeparator({ stroke: HRDiagramColors.panelBorderColorProperty }),
          overlayCheckboxes,
        ],
      }),
      { minWidth: PANEL_CONTENT_WIDTH + PANEL.MIN_WIDTH_INSET },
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
      placeInRegion(
        new VBox({ spacing: RADIUS_SCREEN_VIEW_SETTINGS.CHILDREN_SPACING, children: [comparePanel, settingsPanel] }),
        layout.panels,
        {
          yAlign: "top",
        },
      ),
      placeInRegion(resetAllButton, layout.footer, { xAlign: "right", yAlign: "bottom" }),
    ];

    this.pdomPlayAreaNode.pdomOrder = [cursorA, cursorB, table, equations];
    this.pdomControlAreaNode.pdomOrder = [constraintGroup, overlayCheckboxes, resetAllButton];

    const ratioUtterance = new Utterance();
    model.radiusRatioProperty.lazyLink((radiusRatio) => {
      ratioUtterance.alert = StringUtils.fillIn(a11y.responses.ratioUpdatedPatternStringProperty.value, {
        radius: formatValue(radiusRatio, RADIUS_SCREEN_VIEW_SETTINGS.RATIO_DIGITS),
      });
      this.addAccessibleContextResponse(ratioUtterance);
    });
  }
}
