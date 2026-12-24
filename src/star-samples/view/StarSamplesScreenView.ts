import { STAR_SAMPLES_SCREEN_VIEW_SETTINGS } from "../../HRDiagramConstants.js";
/**
 * StarSamplesScreenView.ts
 *
 * The Star Samples screen: real stars on the HR diagram. Choose the nearest stars, the brightest stars,
 * both lists or only the stars on both; filter by kind of star; click a star (or find one by name) to
 * see its properties. Guides and axis choices sit under the diagram.
 */

import { DerivedProperty, Property, type TReadOnlyProperty } from "scenerystack/axon";
import { type EmptySelfOptions, optionize } from "scenerystack/phet-core";
import { StringUtils } from "scenerystack/phetcommon";
import { HBox, Node, Text, VBox } from "scenerystack/scenery";
import { ResetAllButton } from "scenerystack/scenery-phet";
import { ScreenView, type ScreenViewOptions } from "scenerystack/sim";
import { AquaRadioButtonGroup, Checkbox, ComboBox } from "scenerystack/sun";
import { Utterance } from "scenerystack/utterance-queue";
import {
  FLAT_RESET_ALL_BUTTON_OPTIONS,
  HR_DIAGRAM_COMBO_BOX_OPTIONS,
  LIGHT_SURFACE_TEXT_FILL,
} from "../../common/HRDiagramButtonOptions.js";
import { HR_DIAGRAM_CHECKBOX_OPTIONS } from "../../common/HRDiagramControlOptions.js";
import { HRDiagramPanel } from "../../common/HRDiagramPanel.js";
import { BRIGHTEST_LIMIT_V, NAMED_STARS, NEAREST_LIMIT_PC, type Star } from "../../common/model/StarCatalog.js";
import { StarCategory } from "../../common/model/StarCategory.js";
import { AxisControlsNode } from "../../common/view/AxisControlsNode.js";
import { formatInteger, formatValue } from "../../common/view/format.js";
import { HRChartNode } from "../../common/view/HRChartNode.js";
import { HROverlayNode } from "../../common/view/HROverlayNode.js";
import { MarkerIconNode } from "../../common/view/MarkerIconNode.js";
import { OverlayCheckboxGroup } from "../../common/view/OverlayCheckboxGroup.js";
import type { PointStyle } from "../../common/view/PointCloudNode.js";
import { chartStripAndPanelsLayout, placeInRegion } from "../../common/view/ScreenLayout.js";
import { SunMarkerNode } from "../../common/view/SunMarkerNode.js";
import HRDiagramColors from "../../HRDiagramColors.js";
import { CHART, CONTROLS, FONTS, PANEL } from "../../HRDiagramConstants.js";
import { StringManager } from "../../i18n/StringManager.js";
import { StarSample } from "../model/StarSample.js";
import type { StarSamplesModel } from "../model/StarSamplesModel.js";
import { StarCardNode } from "./StarCardNode.js";
import { SAMPLE_STYLES, StarPlotNode } from "./StarPlotNode.js";
import { StarSamplesScreenSummaryContent } from "./StarSamplesScreenSummaryContent.js";

export type StarSamplesScreenViewOptions = ScreenViewOptions;

const PANEL_CONTENT_WIDTH: number = PANEL.CONTENT_WIDTH;

/**
 * Stars offered by "Find a star": NAAP's background table (Betelgeuse, Arcturus, Procyon A, Sirius A,
 * Rigel A, δ Orionis = Mintaka) plus other well-known stars across the diagram.
 */
const FAMOUS_STAR_NAMES = [
  "Sirius",
  "Canopus",
  "Rigil Kentaurus",
  "Arcturus",
  "Vega",
  "Capella",
  "Rigel",
  "Procyon",
  "Betelgeuse",
  "Altair",
  "Aldebaran",
  "Antares",
  "Spica",
  "Pollux",
  "Deneb",
  "Polaris",
  "Mintaka",
  "Proxima Centauri",
  "Barnard's Star",
  "Van Maanen's Star",
];

export class StarSamplesScreenView extends ScreenView {
  public constructor(model: StarSamplesModel, providedOptions?: StarSamplesScreenViewOptions) {
    const options = optionize<StarSamplesScreenViewOptions, EmptySelfOptions, ScreenViewOptions>()(
      { screenSummaryContent: new StarSamplesScreenSummaryContent(model) },
      providedOptions,
    );
    super(options);

    const common = StringManager.getInstance().getCommonStrings();
    const strings = StringManager.getInstance().getStarSamplesStrings();
    const a11y = StringManager.getInstance().getStarSamplesA11yStrings();
    const layout = chartStripAndPanelsLayout(this.layoutBounds);
    const listParent = new Node();
    const textNode = (value: TReadOnlyProperty<string>, maxWidth = PANEL_CONTENT_WIDTH, font = FONTS.LABEL): Text =>
      new Text(value, { font, fill: HRDiagramColors.textColorProperty, maxWidth });

    // ── Diagram ───────────────────────────────────────────────────────────────
    const chart = new HRChartNode(
      model.settings.xQuantityProperty,
      model.settings.yQuantityProperty,
      CHART.WIDTH,
      CHART.SHORT_HEIGHT,
    );
    const starPlot = new StarPlotNode(chart, model.visibleStarsProperty, model.selectedStarProperty, (direction) =>
      model.stepSelection(direction),
    );
    chart.plotLayer.children = [new HROverlayNode(chart, model.settings), new SunMarkerNode(chart), starPlot];

    // ── Stars to plot ─────────────────────────────────────────────────────────
    const sampleNames = strings;
    const sampleLabel = (sample: StarSample): TReadOnlyProperty<string> =>
      new DerivedProperty([sampleNames[`${sample.key}StringProperty`]], (pattern) =>
        StringUtils.fillIn(pattern, { distance: NEAREST_LIMIT_PC, magnitude: BRIGHTEST_LIMIT_V }),
      );
    const sampleGroup = new AquaRadioButtonGroup(
      model.sampleProperty,
      StarSample.enumeration.values.map((sample) => {
        const labelProperty = sampleLabel(sample);
        return {
          value: sample,
          createNode: () => textNode(labelProperty, PANEL_CONTENT_WIDTH - PANEL.LABEL_INSET),
          options: { accessibleName: labelProperty },
        };
      }),
      {
        spacing: STAR_SAMPLES_SCREEN_VIEW_SETTINGS.SAMPLE_GROUP_SPACING,
        radioButtonOptions: { radius: CONTROLS.RADIO_BUTTON_RADIUS },
        accessibleName: strings.sampleTitleStringProperty,
      },
    );
    const shownTextProperty = new DerivedProperty(
      [strings.shownPatternStringProperty, model.visibleStarsProperty],
      (pattern, stars) => StringUtils.fillIn(pattern, { count: formatInteger(stars.length) }),
    );
    const legendEntry = (style: PointStyle, labelProperty: TReadOnlyProperty<string>): HBox =>
      new HBox({
        spacing: STAR_SAMPLES_SCREEN_VIEW_SETTINGS.LEGEND_ENTRY_SPACING,
        children: [
          new MarkerIconNode(style),
          textNode(labelProperty, STAR_SAMPLES_SCREEN_VIEW_SETTINGS.LEGEND_ENTRY_MAX_WIDTH, FONTS.SMALL),
        ],
      });
    const [nearestStyle, brightestStyle, bothStyle] = SAMPLE_STYLES as [PointStyle, PointStyle, PointStyle];
    const legend = new HBox({
      spacing: STAR_SAMPLES_SCREEN_VIEW_SETTINGS.LEGEND_SPACING,
      children: [
        legendEntry(nearestStyle, strings.legendNearestStringProperty),
        legendEntry(brightestStyle, strings.legendBrightestStringProperty),
        legendEntry(bothStyle, strings.legendBothStringProperty),
      ],
    });
    const samplePanel = new HRDiagramPanel(
      new VBox({
        spacing: STAR_SAMPLES_SCREEN_VIEW_SETTINGS.SAMPLE_PANEL_SPACING,
        align: "left",
        children: [
          textNode(strings.sampleTitleStringProperty, PANEL_CONTENT_WIDTH, FONTS.TITLE),
          sampleGroup,
          legend,
          textNode(shownTextProperty),
        ],
      }),
      { minWidth: PANEL_CONTENT_WIDTH + PANEL.MIN_WIDTH_INSET },
    );

    // ── Kinds of star ─────────────────────────────────────────────────────────
    const categoryNames = common.categories;
    const categoryCheckboxes = StarCategory.enumeration.values.map((category) => {
      const name = categoryNames[`${category.key}StringProperty`];
      const labelProperty = new DerivedProperty(
        [common.countPatternStringProperty, name, model.categoryCountsProperty],
        (pattern, kind, counts) => StringUtils.fillIn(pattern, { label: kind, count: counts.get(category) ?? 0 }),
      );
      const visibleProperty = model.categoryVisibleProperties.get(category);
      if (!visibleProperty) {
        throw new Error(`no visibility for ${category.key}`);
      }
      return new Checkbox(visibleProperty, textNode(labelProperty, PANEL_CONTENT_WIDTH - PANEL.LABEL_INSET), {
        ...HR_DIAGRAM_CHECKBOX_OPTIONS,
        accessibleName: labelProperty,
      });
    });
    const kindsPanel = new HRDiagramPanel(
      new VBox({
        spacing: STAR_SAMPLES_SCREEN_VIEW_SETTINGS.KINDS_PANEL_SPACING,
        align: "left",
        children: [textNode(strings.kindsTitleStringProperty, PANEL_CONTENT_WIDTH, FONTS.TITLE), ...categoryCheckboxes],
      }),
      { minWidth: PANEL_CONTENT_WIDTH + PANEL.MIN_WIDTH_INSET },
    );

    // ── Find a star and its card ──────────────────────────────────────────────
    const famousStars = FAMOUS_STAR_NAMES.flatMap((name) => {
      const star = NAMED_STARS.find((s) => s.name === name);
      return star ? [star] : [];
    }).sort((a, b) => a.name.localeCompare(b.name, "en"));
    const findProperty = new Property<Star | null>(null);
    findProperty.lazyLink((star) => {
      if (star !== null) {
        model.selectedStarProperty.value = star;
      }
    });
    model.selectedStarProperty.link((star) => {
      findProperty.value = star !== null && famousStars.includes(star) ? star : null;
    });
    const findComboBox = new ComboBox(
      findProperty,
      [
        {
          value: null,
          createNode: () =>
            new Text(strings.chooseStarStringProperty, {
              font: FONTS.LABEL,
              fill: LIGHT_SURFACE_TEXT_FILL,
              maxWidth: STAR_SAMPLES_SCREEN_VIEW_SETTINGS.FIND_COMBO_BOX_MAX_WIDTH,
            }),
          accessibleName: strings.chooseStarStringProperty,
        },
        ...famousStars.map((star) => ({
          value: star,
          createNode: () =>
            new Text(star.name, {
              font: FONTS.LABEL,
              fill: LIGHT_SURFACE_TEXT_FILL,
              maxWidth: STAR_SAMPLES_SCREEN_VIEW_SETTINGS.FIND_COMBO_BOX_MAX_WIDTH,
            }),
          accessibleName: star.name,
        })),
      ],
      listParent,
      { ...HR_DIAGRAM_COMBO_BOX_OPTIONS, accessibleName: strings.findStarStringProperty, listPosition: "above" },
    );
    const starCard = new StarCardNode(model.selectedStarProperty, PANEL_CONTENT_WIDTH);
    const cardPanel = new HRDiagramPanel(
      new VBox({
        spacing: STAR_SAMPLES_SCREEN_VIEW_SETTINGS.CARD_PANEL_SPACING,
        align: "left",
        children: [
          new HBox({
            spacing: STAR_SAMPLES_SCREEN_VIEW_SETTINGS.CARD_PANEL_SPACING,
            children: [
              textNode(strings.findStarStringProperty, STAR_SAMPLES_SCREEN_VIEW_SETTINGS.FIND_STAR_TEXT_NODE_MAX_WIDTH),
              findComboBox,
            ],
          }),
          starCard,
        ],
      }),
      { minWidth: PANEL_CONTENT_WIDTH + PANEL.MIN_WIDTH_INSET },
    );

    // ── Guides and axes, under the diagram ────────────────────────────────────
    const overlayCheckboxes = new OverlayCheckboxGroup(model.settings, 2);
    const axisControls = new AxisControlsNode(model.settings, listParent);
    const completenessNote = textNode(
      strings.completenessNoteStringProperty,
      CHART.WIDTH + STAR_SAMPLES_SCREEN_VIEW_SETTINGS.NOTE_EXTRA_WIDTH,
      FONTS.SMALL,
    );
    completenessNote.accessibleParagraph = strings.completenessNoteStringProperty;
    const strip = new HRDiagramPanel(
      new VBox({
        spacing: STAR_SAMPLES_SCREEN_VIEW_SETTINGS.STRIP_NOTE_SPACING,
        children: [
          new HBox({
            spacing: STAR_SAMPLES_SCREEN_VIEW_SETTINGS.STRIP_SPACING,
            align: "center",
            children: [overlayCheckboxes, axisControls],
          }),
          completenessNote,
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
          spacing: STAR_SAMPLES_SCREEN_VIEW_SETTINGS.CHILDREN_SPACING,
          children: [samplePanel, kindsPanel, cardPanel],
        }),
        layout.panels,
        {
          yAlign: "top",
        },
      ),
      placeInRegion(resetAllButton, layout.footer, { xAlign: "right", yAlign: "bottom" }),
      listParent,
    ];

    this.pdomPlayAreaNode.pdomOrder = [starPlot, sampleGroup, ...categoryCheckboxes, findComboBox, starCard];
    this.pdomControlAreaNode.pdomOrder = [completenessNote, overlayCheckboxes, axisControls, resetAllButton];

    const selectionUtterance = new Utterance();
    model.selectedStarProperty.lazyLink((star) => {
      selectionUtterance.alert =
        star === null
          ? a11y.responses.selectionClearedStringProperty.value
          : StringUtils.fillIn(a11y.controls.selectedPatternStringProperty.value, {
              name: star.name,
              temperature: formatInteger(Number(star.temperature.toPrecision(3))),
              luminosity: formatValue(star.luminosity, 2),
              radius: formatValue(star.radius, 2),
            });
      this.addAccessibleContextResponse(selectionUtterance);
    });

    const sampleUtterance = new Utterance();
    model.sampleProperty.lazyLink(() => {
      sampleUtterance.alert = shownTextProperty.value;
      this.addAccessibleContextResponse(sampleUtterance);
    });
  }
}
