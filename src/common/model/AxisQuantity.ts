import { AXIS_QUANTITY_SETTINGS } from "../../HRDiagramConstants.js";
/**
 * AxisQuantity.ts
 *
 * What each axis of the HR diagram can show. Every quantity knows its range, whether it is drawn on a
 * log scale, which way it runs, and how to compute its value for a temperature–luminosity pair (curves,
 * the cursor star) and for a real star (which may carry a measured colour or magnitude instead).
 *
 * Chart (model) coordinates are the axis values themselves, or log₁₀ of them on a log axis.
 * Hot stars are always on the left: the temperature axis runs backwards, and the colour and spectral
 * type axes already put blue, early-type stars at small values.
 * Bright stars are always at the top: the magnitude axes run backwards.
 */

import { assert } from "scenerystack/assert";
import { Range } from "scenerystack/dot";
import { Enumeration, EnumerationValue } from "scenerystack/phet-core";
import type { ClassCurvePoint } from "./luminosityClasses.js";
import { dwarfTemperatureFromCode, spectralCodeFromTemperature } from "./spectralTypes.js";
import {
  absoluteVisualMagnitude,
  BP_RP_TEMPERATURE_RANGE,
  bolometricMagnitudeFromLuminosity,
  bpRpFromTemperature,
  colorIndexFromTemperature,
  gBolometricCorrection,
  luminosityFromAbsoluteVisualMagnitude,
  luminosityFromBolometricMagnitude,
  TABLE_TEMPERATURE_RANGE,
  temperatureFromBpRp,
  temperatureFromColorIndex,
} from "./stellarPhysics.js";

/** What an axis needs from a real star. */
export type PlottableStar = {
  readonly temperature: number;
  readonly luminosity: number;
  readonly absoluteV: number;
  /** Measured B−V, or NaN to derive it from the temperature. */
  readonly colorIndex: number;
  /** Gaia BP−RP, or NaN to derive it from the temperature. */
  readonly bpRp: number;
  readonly spectralCode: number;
  /** Measured absolute G magnitude, when the star has Gaia photometry. */
  readonly absoluteG?: number;
};

type AxisQuantityKey =
  "temperature" | "colorIndex" | "spectralType" | "bpRp" | "luminosity" | "absoluteMagnitude" | "absoluteG";

type AxisQuantityConfig = {
  readonly key: AxisQuantityKey;
  readonly log: boolean;
  /** Range in data units (K, L☉, mag…), min < max. */
  readonly range: Range;
  /** True when larger values are drawn to the left (x) or bottom (y). */
  readonly inverted: boolean;
  readonly fromTemperatureLuminosity: (temperature: number, luminosity: number) => number;
  readonly fromStar: (star: PlottableStar) => number;
  /** The value a class-curve point carries itself, when its source gives one. */
  readonly fromCurvePoint?: (point: ClassCurvePoint) => number | undefined;
  /** Horizontal quantities: the (dwarf) temperature at an axis value. */
  readonly toTemperature?: (value: number) => number;
  /** Vertical quantities: the luminosity at an axis value, for a star of temperature T. */
  readonly toLuminosity?: (value: number, temperature: number) => number;
  /** Temperatures (K) this quantity can place; outside it the reference tables would only clamp. */
  readonly temperatureRange?: { readonly min: number; readonly max: number };
};

export class AxisQuantity extends EnumerationValue {
  // Horizontal quantities
  public static readonly TEMPERATURE = new AxisQuantity({
    key: "temperature",
    log: true,
    range: new Range(AXIS_QUANTITY_SETTINGS.TEMPERATURE_RANGE_MIN, AXIS_QUANTITY_SETTINGS.TEMPERATURE_RANGE_MAX),
    inverted: true,
    fromTemperatureLuminosity: (temperature) => temperature,
    fromStar: (star) => star.temperature,
    toTemperature: (value) => value,
  });

  public static readonly COLOR_INDEX = new AxisQuantity({
    key: "colorIndex",
    log: false,
    range: new Range(AXIS_QUANTITY_SETTINGS.COLOR_INDEX_RANGE_MIN, AXIS_QUANTITY_SETTINGS.COLOR_INDEX_RANGE_MAX),
    inverted: false,
    fromTemperatureLuminosity: (temperature) => colorIndexFromTemperature(temperature),
    fromStar: (star) =>
      Number.isFinite(star.colorIndex) ? star.colorIndex : colorIndexFromTemperature(star.temperature),
    fromCurvePoint: (point) => point.colorIndex,
    toTemperature: (value) => temperatureFromColorIndex(value),
    temperatureRange: TABLE_TEMPERATURE_RANGE,
  });

  public static readonly SPECTRAL_TYPE = new AxisQuantity({
    key: "spectralType",
    log: false,
    range: new Range(0, AXIS_QUANTITY_SETTINGS.SPECTRAL_TYPE_RANGE_MAX),
    inverted: false,
    fromTemperatureLuminosity: (temperature) => spectralCodeFromTemperature(temperature),
    fromStar: (star) => star.spectralCode,
    fromCurvePoint: (point) => point.spectralCode,
    toTemperature: (value) => dwarfTemperatureFromCode(value),
    temperatureRange: TABLE_TEMPERATURE_RANGE,
  });

  public static readonly BP_RP = new AxisQuantity({
    key: "bpRp",
    log: false,
    range: new Range(AXIS_QUANTITY_SETTINGS.BP_RP_RANGE_MIN, AXIS_QUANTITY_SETTINGS.BP_RP_RANGE_MAX),
    inverted: false,
    fromTemperatureLuminosity: (temperature) => bpRpFromTemperature(temperature),
    fromStar: (star) => (Number.isFinite(star.bpRp) ? star.bpRp : bpRpFromTemperature(star.temperature)),
    fromCurvePoint: (point) => point.bpRp,
    toTemperature: (value) => temperatureFromBpRp(value),
    temperatureRange: BP_RP_TEMPERATURE_RANGE,
  });

  // Vertical quantities
  public static readonly LUMINOSITY = new AxisQuantity({
    key: "luminosity",
    log: true,
    range: new Range(AXIS_QUANTITY_SETTINGS.LUMINOSITY_RANGE_MIN, AXIS_QUANTITY_SETTINGS.LUMINOSITY_RANGE_MAX),
    inverted: false,
    fromTemperatureLuminosity: (_temperature, luminosity) => luminosity,
    fromStar: (star) => star.luminosity,
    toLuminosity: (value) => value,
  });

  public static readonly ABSOLUTE_MAGNITUDE = new AxisQuantity({
    key: "absoluteMagnitude",
    log: false,
    range: new Range(
      AXIS_QUANTITY_SETTINGS.ABSOLUTE_MAGNITUDE_RANGE_MIN,
      AXIS_QUANTITY_SETTINGS.ABSOLUTE_MAGNITUDE_RANGE_MAX,
    ),
    inverted: true,
    fromTemperatureLuminosity: (temperature, luminosity) => absoluteVisualMagnitude(luminosity, temperature),
    fromStar: (star) => star.absoluteV,
    fromCurvePoint: (point) => point.absoluteV,
    toLuminosity: (value, temperature) => luminosityFromAbsoluteVisualMagnitude(value, temperature),
    temperatureRange: TABLE_TEMPERATURE_RANGE,
  });

  public static readonly ABSOLUTE_G = new AxisQuantity({
    key: "absoluteG",
    log: false,
    range: new Range(AXIS_QUANTITY_SETTINGS.ABSOLUTE_G_RANGE_MIN, AXIS_QUANTITY_SETTINGS.ABSOLUTE_G_RANGE_MAX),
    inverted: true,
    fromTemperatureLuminosity: (temperature, luminosity) =>
      bolometricMagnitudeFromLuminosity(luminosity) - gBolometricCorrection(bpRpFromTemperature(temperature)),
    fromStar: (star) => {
      if (star.absoluteG !== undefined && Number.isFinite(star.absoluteG)) {
        return star.absoluteG;
      }
      const bpRp = Number.isFinite(star.bpRp) ? star.bpRp : bpRpFromTemperature(star.temperature);
      return bolometricMagnitudeFromLuminosity(star.luminosity) - gBolometricCorrection(bpRp);
    },
    fromCurvePoint: (point) => point.absoluteG,
    toLuminosity: (value, temperature) =>
      luminosityFromBolometricMagnitude(value + gBolometricCorrection(bpRpFromTemperature(temperature))),
    temperatureRange: BP_RP_TEMPERATURE_RANGE,
  });

  public static readonly enumeration = new Enumeration(AxisQuantity);

  /** Horizontal choices on the Explore, Radius and Star Samples screens. */
  public static readonly HORIZONTAL = [
    AxisQuantity.TEMPERATURE,
    AxisQuantity.COLOR_INDEX,
    AxisQuantity.SPECTRAL_TYPE,
  ] as const;

  /** Vertical choices on the Explore, Radius and Star Samples screens. */
  public static readonly VERTICAL = [AxisQuantity.LUMINOSITY, AxisQuantity.ABSOLUTE_MAGNITUDE] as const;

  /** Key into the `axes` string group. */
  public readonly key: AxisQuantityKey;
  public readonly log: boolean;
  public readonly range: Range;
  public readonly inverted: boolean;
  private readonly config: AxisQuantityConfig;

  public constructor(config: AxisQuantityConfig) {
    super();
    this.config = config;
    this.key = config.key;
    this.log = config.log;
    this.range = config.range;
    this.inverted = config.inverted;
  }

  /** The chart-coordinate range: log₁₀ of the data range on a log axis. */
  public get chartRange(): Range {
    return this.log
      ? new Range(Math.log10(this.range.min), Math.log10(this.range.max))
      : new Range(this.range.min, this.range.max);
  }

  /** Data value → chart coordinate (NaN when it can't be placed). */
  public toChart(value: number): number {
    return this.log ? (value > 0 ? Math.log10(value) : Number.NaN) : value;
  }

  /** Chart coordinate → data value. */
  public fromChart(coordinate: number): number {
    return this.log ? 10 ** coordinate : coordinate;
  }

  /** Chart coordinate of a temperature–luminosity pair. */
  public chartValueOf(temperature: number, luminosity: number): number {
    return this.toChart(this.config.fromTemperatureLuminosity(temperature, luminosity));
  }

  /** Chart coordinate of a guide point: the value it carries, or else the one its (T, L) gives. */
  public chartValueOfCurvePoint(point: ClassCurvePoint): number {
    const value = this.config.fromCurvePoint?.(point);
    return value === undefined ? this.chartValueOf(point.temperature, point.luminosity) : this.toChart(value);
  }

  /** Whether this quantity can place a guide point. */
  public acceptsCurvePoint(point: ClassCurvePoint): boolean {
    return this.config.fromCurvePoint?.(point) !== undefined || this.acceptsTemperature(point.temperature);
  }

  /** Whether this quantity can place a star of temperature T (K). */
  public acceptsTemperature(temperature: number): boolean {
    const range = this.config.temperatureRange;
    return range === undefined || (temperature >= range.min * 0.999 && temperature <= range.max * 1.001);
  }

  /** Temperature (K) at a horizontal chart coordinate. */
  public temperatureAt(coordinate: number): number {
    const toTemperature = this.config.toTemperature;
    assert?.(toTemperature, `${this.key} is not a horizontal quantity`);
    return toTemperature ? toTemperature(this.fromChart(coordinate)) : Number.NaN;
  }

  /** Luminosity (L☉) at a vertical chart coordinate, for a star of temperature T. */
  public luminosityAt(coordinate: number, temperature: number): number {
    const toLuminosity = this.config.toLuminosity;
    assert?.(toLuminosity, `${this.key} is not a vertical quantity`);
    return toLuminosity ? toLuminosity(this.fromChart(coordinate), temperature) : Number.NaN;
  }

  /** Chart coordinate of a real star. */
  public chartValueOfStar(star: PlottableStar): number {
    return this.toChart(this.config.fromStar(star));
  }
}
