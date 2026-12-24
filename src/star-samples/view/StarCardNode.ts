import { STAR_CARD_NODE_SETTINGS } from "../../HRDiagramConstants.js";
/**
 * StarCardNode.ts
 *
 * The selected star's properties: name and designation, distance, apparent and absolute magnitude,
 * spectral type, temperature, luminosity, radius, kind, and which catalogue the photometry comes from.
 * Shows a hint when no star is selected. The same values are given to screen readers as a paragraph.
 */

import type { Property, TReadOnlyProperty } from "scenerystack/axon";
import { StringUtils } from "scenerystack/phetcommon";
import { GridBox, type Node, RichText, Text, VBox } from "scenerystack/scenery";
import type { Star } from "../../common/model/StarCatalog.js";
import { formatSpectralCode } from "../../common/model/spectralTypes.js";
import { formatFixed, formatInteger, formatValue } from "../../common/view/format.js";
import HRDiagramColors from "../../HRDiagramColors.js";
import { FONTS, STAR_CARD } from "../../HRDiagramConstants.js";
import { StringManager } from "../../i18n/StringManager.js";

export class StarCardNode extends VBox {
  public constructor(selectedStarProperty: Property<Star | null>, width: number) {
    const common = StringManager.getInstance().getCommonStrings();
    const strings = StringManager.getInstance().getStarSamplesStrings();
    const categoryNames = common.categories;

    const title = new Text("", { font: FONTS.TITLE, fill: HRDiagramColors.textColorProperty, maxWidth: width });
    const subtitle = new Text("", { font: FONTS.SMALL, fill: HRDiagramColors.textColorProperty, maxWidth: width });
    const hint = new Text(strings.clickHintStringProperty, {
      font: FONTS.LABEL,
      fill: HRDiagramColors.textColorProperty,
      maxWidth: width,
    });

    const a11y = StringManager.getInstance().getStarSamplesA11yStrings();

    // Values shared by the drawn card and its accessible paragraph.
    const parsecs = (star: Star): string =>
      formatValue(star.distance, STAR_CARD_NODE_SETTINGS.DISTANCE_FORMAT_VALUE_DIGITS);
    const lightYears = (star: Star): string =>
      formatValue(star.distance * STAR_CARD.LIGHT_YEARS_PER_PARSEC, STAR_CARD_NODE_SETTINGS.ROWS_DIGITS);
    const magnitude = (value: number): string => formatFixed(value, STAR_CARD_NODE_SETTINGS.ROWS_DECIMALS);
    const spectralType = (star: Star): string => {
      if (star.spectralType === null) {
        return strings.notCataloguedStringProperty.value;
      }
      return star.spectralTypeOverruled
        ? StringUtils.fillIn(strings.overruledTypePatternStringProperty.value, {
            type: star.spectralType,
            colorType: formatSpectralCode(star.spectralCode),
          })
        : star.spectralType;
    };
    const kelvins = (star: Star): string =>
      formatInteger(Number(star.temperature.toPrecision(STAR_CARD_NODE_SETTINGS.ROWS_SIGNIFICANT_FIGURES)));
    const luminosity = (star: Star): string =>
      formatValue(star.luminosity, STAR_CARD_NODE_SETTINGS.LUMINOSITY_FORMAT_VALUE_DIGITS);
    const radius = (star: Star): string => formatValue(star.radius, STAR_CARD_NODE_SETTINGS.RADIUS_FORMAT_VALUE_DIGITS);
    const kindOf = (star: Star): string => {
      const kind = categoryNames[`${star.category.key}StringProperty`].value;
      return star.categoryInferred ? StringUtils.fillIn(strings.inferredPatternStringProperty.value, { kind }) : kind;
    };
    const dataSource = (star: Star): string =>
      (star.photometry === "gaia" ? strings.gaiaStringProperty : strings.hipparcosStringProperty).value;

    type Row = { label: TReadOnlyProperty<string>; value: (star: Star) => string };
    const rows: Row[] = [
      {
        label: strings.distanceStringProperty,
        value: (star) =>
          StringUtils.fillIn(strings.distancePatternStringProperty.value, { pc: parsecs(star), ly: lightYears(star) }),
      },
      { label: strings.apparentMagnitudeStringProperty, value: (star) => magnitude(star.apparentV) },
      { label: strings.absoluteMagnitudeStringProperty, value: (star) => magnitude(star.absoluteV) },
      { label: strings.spectralTypeStringProperty, value: spectralType },
      {
        label: common.quantities.temperatureStringProperty,
        value: (star) => StringUtils.fillIn(common.units.kelvinPatternStringProperty.value, { value: kelvins(star) }),
      },
      {
        label: common.quantities.luminosityStringProperty,
        value: (star) =>
          StringUtils.fillIn(common.units.solarLuminosityPatternStringProperty.value, { value: luminosity(star) }),
      },
      {
        label: common.quantities.radiusStringProperty,
        value: (star) =>
          StringUtils.fillIn(common.units.solarRadiusPatternStringProperty.value, { value: radius(star) }),
      },
      { label: strings.kindStringProperty, value: kindOf },
      { label: strings.dataStringProperty, value: dataSource },
    ];
    const valueNodes = rows.map(
      () =>
        new RichText("", {
          font: FONTS.LABEL,
          fill: HRDiagramColors.textColorProperty,
          maxWidth: STAR_CARD.VALUE_MAX_WIDTH,
        }),
    );
    const grid = new GridBox({
      xSpacing: STAR_CARD.X_SPACING,
      ySpacing: STAR_CARD.Y_SPACING,
      xAlign: "left",
      rows: rows.map((row, i) => [
        new RichText(row.label, {
          font: FONTS.LABEL,
          fill: HRDiagramColors.textColorProperty,
          maxWidth: STAR_CARD.LABEL_MAX_WIDTH,
        }),
        valueNodes[i] as Node,
      ]),
    });

    super({ spacing: STAR_CARD.VBOX_SPACING, align: "left", children: [hint] });

    const update = (): void => {
      const star = selectedStarProperty.value;
      if (star === null) {
        this.children = [hint];
        this.accessibleParagraph = null;
        return;
      }
      title.string = star.name;
      subtitle.string = star.designation === star.name ? "" : star.designation;
      rows.forEach((row, i) => {
        (valueNodes[i] as RichText).string = row.value(star);
      });
      this.children = subtitle.string === "" ? [title, grid] : [title, subtitle, grid];
      this.accessibleParagraph = StringUtils.fillIn(a11y.cardPatternStringProperty.value, {
        name: star.name,
        pc: parsecs(star),
        ly: lightYears(star),
        apparentMagnitude: magnitude(star.apparentV),
        absoluteMagnitude: magnitude(star.absoluteV),
        type: spectralType(star),
        temperature: kelvins(star),
        luminosity: luminosity(star),
        radius: radius(star),
        kind: kindOf(star),
        data: dataSource(star),
      });
    };
    selectedStarProperty.link(update);
    // Values are built from string values, so rebuild them when the locale changes.
    for (const property of [
      strings.distancePatternStringProperty,
      strings.notCataloguedStringProperty,
      strings.overruledTypePatternStringProperty,
      strings.inferredPatternStringProperty,
      a11y.cardPatternStringProperty,
      common.units.kelvinPatternStringProperty,
    ]) {
      property.lazyLink(update);
    }
  }
}
