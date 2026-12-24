/**
 * StarCatalog.ts
 *
 * The bundled star snapshot (written by scripts/catalog/fetch-catalog.ts), turned into physical
 * quantities once at load time:
 *
 *   - NAMED_STARS: the nearest stars (within 10 pc) and the brightest stars (V < 3), one entry each.
 *     Stars Gaia measured well use Gaia G and BP−RP; the brightest stars, which saturate Gaia, use
 *     Hipparcos V, B−V and spectral type.
 *   - GAIA_CENSUS: a random 1-in-10 sample of the Gaia Catalogue of Nearby Stars out to 100 pc,
 *     as typed columns.
 *
 * The snapshot stores only observables; the conversions live in stellarPhysics.ts.
 */

import { STAR_CATEGORY } from "../../HRDiagramConstants.js";
import censusJson from "./data/gaiaCensus.json";
import namedJson from "./data/namedStars.json";
import { StarCategory } from "./StarCategory.js";
import {
  type LuminosityClassName,
  type ParsedSpectralType,
  parseSpectralType,
  spectralCodeFromTemperature,
  temperatureFromCode,
} from "./spectralTypes.js";
import {
  absoluteMagnitude,
  deriveFromGaia,
  type GaiaDerived,
  luminosityFromAbsoluteVisualMagnitude,
  mainSequenceAbsoluteG,
  mainSequenceLuminosity,
  radiusFromLuminosityAndTemperature,
  temperatureFromColorIndex,
} from "./stellarPhysics.js";

/** A row of data/namedStars.json. */
type NamedStarRow = {
  readonly name: string;
  readonly designation: string;
  readonly hip: number | null;
  readonly gaia: string | null;
  readonly photometry: "gaia" | "hipparcos";
  readonly distance: number | null;
  readonly v: number | null;
  readonly bv: number | null;
  readonly g: number | null;
  readonly bpRp: number | null;
  readonly spType: string | null;
  readonly whiteDwarf: boolean;
  readonly nearest: boolean;
  readonly brightest: boolean;
};

/** A real star with everything the diagram and the star card show. */
export type Star = {
  readonly name: string;
  readonly designation: string;
  readonly hip: number | null;
  readonly gaia: string | null;
  readonly photometry: "gaia" | "hipparcos";
  /** Distance from the Sun (pc). */
  readonly distance: number;
  /** Apparent V magnitude (measured by Hipparcos, or converted from Gaia G). */
  readonly apparentV: number;
  readonly absoluteV: number;
  /** Measured B−V, or NaN. */
  readonly colorIndex: number;
  /** Gaia BP−RP, or NaN. */
  readonly bpRp: number;
  /** The catalogue's spectral type, verbatim, or null. */
  readonly spectralType: string | null;
  /** Spectral code (G2 = 42): from the catalogued type when it can be trusted, otherwise from the temperature. */
  readonly spectralCode: number;
  /** True when the star's colour contradicts the catalogued type (or its missing subtype), so the colour is used. */
  readonly spectralTypeOverruled: boolean;
  readonly temperature: number; // K
  readonly luminosity: number; // L☉
  readonly radius: number; // R☉
  readonly category: StarCategory;
  /** True when the category comes from the star's place on the diagram rather than a catalogued class. */
  readonly categoryInferred: boolean;
  readonly nearest: boolean;
  readonly brightest: boolean;
};

/**
 * The kind of star at (T, L), judged by how far above the main sequence it sits. Used when no
 * luminosity class is catalogued (most Gaia stars). Main-sequence stars scatter up to about 0.75 mag
 * (×2) above the line when they are unresolved binaries, so "dwarf" reaches ×4.
 */
const categoryFromPosition = (
  temperature: number,
  luminosity: number,
  absoluteV: number,
  whiteDwarf: boolean,
): StarCategory => {
  if (whiteDwarf) {
    return StarCategory.WHITE_DWARF;
  }
  const ratio = luminosity / mainSequenceLuminosity(temperature);
  if (ratio < STAR_CATEGORY.WHITE_DWARF_LUMINOSITY_RATIO) {
    return StarCategory.WHITE_DWARF;
  }
  if (ratio < STAR_CATEGORY.DWARF_LUMINOSITY_RATIO || absoluteV > STAR_CATEGORY.MAX_GIANT_ABSOLUTE_V) {
    return StarCategory.DWARF;
  }
  if (ratio < STAR_CATEGORY.SUBGIANT_LUMINOSITY_RATIO && temperature > STAR_CATEGORY.SUBGIANT_MIN_TEMPERATURE) {
    return StarCategory.SUBGIANT;
  }
  return luminosity > STAR_CATEGORY.SUPERGIANT_MIN_LUMINOSITY ? StarCategory.SUPERGIANT : StarCategory.GIANT;
};

/**
 * The kind of star from Gaia photometry: how many magnitudes it sits above the main sequence at its
 * BP−RP colour. Comparing magnitudes at fixed colour avoids the steep cool end of the main sequence,
 * where a small temperature error is a large luminosity ratio. Unresolved binaries and young stars sit
 * up to about 1.5 mag above the line, so "dwarf" reaches that far; and no giant is fainter than about
 * M_G = 5, so fainter stars are dwarfs however red they are (the M-dwarf sequence is broad).
 */

const categoryFromGaia = (absoluteG: number, bpRp: number, whiteDwarf: boolean): StarCategory => {
  if (whiteDwarf) {
    return StarCategory.WHITE_DWARF;
  }
  const aboveMainSequence = mainSequenceAbsoluteG(bpRp) - absoluteG;
  if (aboveMainSequence < STAR_CATEGORY.GAIA_WHITE_DWARF_ABOVE) {
    return StarCategory.WHITE_DWARF;
  }
  if (aboveMainSequence < STAR_CATEGORY.GAIA_DWARF_ABOVE || absoluteG > STAR_CATEGORY.MAX_GIANT_ABSOLUTE_G) {
    return StarCategory.DWARF;
  }
  if (aboveMainSequence < STAR_CATEGORY.GAIA_SUBGIANT_ABOVE && bpRp < STAR_CATEGORY.GAIA_SUBGIANT_MAX_BP_RP) {
    return StarCategory.SUBGIANT;
  }
  return absoluteG < STAR_CATEGORY.GAIA_SUPERGIANT_MAX_ABSOLUTE_G ? StarCategory.SUPERGIANT : StarCategory.GIANT;
};

/**
 * Kind and physical quantities of a star with Gaia photometry. The kind comes first, because white dwarfs
 * need their own colour–temperature relation. A star that is a white dwarf only by its position, not by the
 * catalogue's flag, may be a white dwarf blended with a red dwarf; it keeps the normal-star values when the
 * white dwarf relation would make it too large to be a single white dwarf.
 */
const classifyAndDerive = (
  g: number,
  bpRp: number,
  distance: number,
  flagged: boolean,
): { readonly category: StarCategory; readonly derived: GaiaDerived } => {
  const category = categoryFromGaia(absoluteMagnitude(g, distance), bpRp, flagged);
  if (category === StarCategory.WHITE_DWARF) {
    const derived = deriveFromGaia(g, bpRp, distance, true);
    const radius = radiusFromLuminosityAndTemperature(derived.luminosity, derived.temperature);
    if (flagged || radius < STAR_CATEGORY.MAX_UNFLAGGED_WHITE_DWARF_RADIUS) {
      return { category, derived };
    }
  }
  return { category, derived: deriveFromGaia(g, bpRp, distance, false) };
};

const GIANT_CLASSES: readonly LuminosityClassName[] = ["Ia", "Iab", "Ib", "II", "III"];

/** Whether the dwarf relations apply to a star of this type: class V, IV or none, and an OBAFGKM type. */
const isDwarfLike = (parsed: ParsedSpectralType): boolean =>
  parsed.code !== null && (parsed.luminosityClass === null || !GIANT_CLASSES.includes(parsed.luminosityClass));

/**
 * Whether B−V contradicts the type of a Hipparcos star. Checked only for dwarfs from F0 on: the colours of
 * O, B and A stars barely depend on temperature and are easily reddened by dust, and giants don't follow
 * the dwarf colours. A type with no subtype always yields to the colour.
 */
const colorOverrulesType = (parsed: ParsedSpectralType, bv: number): boolean => {
  if (!isDwarfLike(parsed) || parsed.code === null || parsed.code < STAR_CATEGORY.TYPE_CHECK_MIN_CODE) {
    return false;
  }
  const ratio = temperatureFromColorIndex(bv) / temperatureFromCode(parsed.code, parsed.luminosityClass);
  return !parsed.subtypeKnown || Math.abs(ratio - 1) > STAR_CATEGORY.TYPE_TEMPERATURE_TOLERANCE;
};

/** Whether the catalogued type of a named star yields to its measured colour. */
const isTypeOverruled = (row: NamedStarRow, parsed: ParsedSpectralType | null, temperature: number): boolean => {
  if (parsed === null || parsed.code === null) {
    return false;
  }
  if (row.photometry === "gaia") {
    const difference = Math.abs(parsed.code - spectralCodeFromTemperature(temperature));
    return isDwarfLike(parsed) && (!parsed.subtypeKnown || difference >= STAR_CATEGORY.TYPE_CODE_TOLERANCE);
  }
  return row.bv !== null && colorOverrulesType(parsed, row.bv);
};

/** Temperature, luminosity and magnitudes of a named star, or null when its data can't place it. */
type Placement = {
  readonly temperature: number;
  readonly luminosity: number;
  readonly absoluteV: number;
  readonly apparentV: number;
};

/**
 * Temperature (K) of a Hipparcos star: from its white dwarf index, its type and class, or its B−V when there
 * is no type or the colour contradicts it.
 */
const hipparcosTemperature = (parsed: ParsedSpectralType | null, bv: number | null): number | null => {
  if (parsed?.whiteDwarfTemperature) {
    return parsed.whiteDwarfTemperature;
  }
  if (parsed && parsed.code !== null && !(bv !== null && colorOverrulesType(parsed, bv))) {
    return temperatureFromCode(parsed.code, parsed.luminosityClass);
  }
  return bv === null ? null : temperatureFromColorIndex(bv);
};

const place = (row: NamedStarRow, parsed: ParsedSpectralType | null, distance: number): Placement | null => {
  if (row.photometry === "gaia" && row.g !== null && row.bpRp !== null) {
    const { derived } = classifyAndDerive(row.g, row.bpRp, distance, row.whiteDwarf);
    return {
      temperature: derived.temperature,
      luminosity: derived.luminosity,
      absoluteV: row.v === null ? derived.absoluteV : absoluteMagnitude(row.v, distance),
      apparentV: row.v ?? derived.apparentV,
    };
  }
  const temperature = hipparcosTemperature(parsed, row.bv);
  if (row.v === null || temperature === null) {
    return null;
  }
  const absoluteV = absoluteMagnitude(row.v, distance);
  return {
    temperature,
    luminosity: luminosityFromAbsoluteVisualMagnitude(absoluteV, temperature),
    absoluteV,
    apparentV: row.v,
  };
};

/** The catalogued luminosity class, unless a cool "giant" is too faint to be one (a catalogue error). */
const trustedClass = (
  parsed: ParsedSpectralType | null,
  whiteDwarf: boolean,
  temperature: number,
  luminosity: number,
): LuminosityClassName | null => {
  const catalogued = parsed?.luminosityClass ?? (whiteDwarf ? "D" : null);
  const implausibleGiant =
    catalogued !== null &&
    GIANT_CLASSES.includes(catalogued) &&
    temperature < STAR_CATEGORY.OVERRULE_BELOW_TEMPERATURE &&
    luminosity / mainSequenceLuminosity(temperature) < STAR_CATEGORY.MIN_GIANT_LUMINOSITY_RATIO;
  return implausibleGiant ? null : catalogued;
};

const toStar = (row: NamedStarRow): Star | null => {
  const distance = row.distance ?? Number.NaN;
  const parsed = parseSpectralType(row.spType);
  const placement = place(row, parsed, distance);
  if (placement === null) {
    return null;
  }
  const { temperature, luminosity, absoluteV, apparentV } = placement;
  if (!(Number.isFinite(temperature) && Number.isFinite(luminosity) && luminosity > 0)) {
    return null;
  }
  const catalogued = trustedClass(parsed, row.whiteDwarf, temperature, luminosity);
  const overruled = isTypeOverruled(row, parsed, temperature);
  const inferred = (): StarCategory =>
    row.photometry === "gaia" && row.g !== null && row.bpRp !== null
      ? categoryFromGaia(absoluteMagnitude(row.g, distance), row.bpRp, row.whiteDwarf)
      : categoryFromPosition(temperature, luminosity, absoluteV, row.whiteDwarf);
  return {
    name: row.name,
    designation: row.designation,
    hip: row.hip,
    gaia: row.gaia,
    photometry: row.photometry,
    distance,
    apparentV,
    absoluteV,
    colorIndex: row.bv ?? Number.NaN,
    bpRp: row.bpRp ?? Number.NaN,
    spectralType: row.spType,
    spectralCode: overruled
      ? spectralCodeFromTemperature(temperature)
      : (parsed?.code ?? spectralCodeFromTemperature(temperature)),
    spectralTypeOverruled: overruled,
    temperature,
    luminosity,
    radius: radiusFromLuminosityAndTemperature(luminosity, temperature),
    category: catalogued === null ? inferred() : StarCategory.fromLuminosityClass(catalogued),
    categoryInferred: catalogued === null,
    nearest: row.nearest,
    brightest: row.brightest,
  };
};

/** Shape of data/namedStars.json (the parts the sim reads). */
type NamedSnapshot = {
  readonly retrieved: string;
  readonly nearestLimitPc: number;
  readonly brightestLimitV: number;
  readonly stars: readonly NamedStarRow[];
};

const namedSnapshot = namedJson as NamedSnapshot;

/** Every named star the snapshot could place on the diagram, nearest first. */
export const NAMED_STARS: readonly Star[] = namedSnapshot.stars.flatMap((row) => {
  const star = toStar(row);
  return star === null ? [] : [star];
});

/** Distance limit of the "nearest" set (pc) and magnitude limit of the "brightest" set (V). */
export const NEAREST_LIMIT_PC = namedSnapshot.nearestLimitPc;
export const BRIGHTEST_LIMIT_V = namedSnapshot.brightestLimitV;

/** Shape of data/gaiaCensus.json. */
type CensusSnapshot = {
  readonly retrieved: string;
  readonly sampleFraction: number;
  readonly count: number;
  readonly distance: readonly (number | null)[];
  readonly g: readonly (number | null)[];
  readonly bpRp: readonly (number | null)[];
  readonly whiteDwarf: readonly number[];
};

const toFloat64 = (values: readonly (number | null)[]): Float64Array =>
  Float64Array.from(values, (value) => (value === null ? Number.NaN : value));

/** The Gaia 100 pc sample as typed columns, ordered by distance. */
export class GaiaCensus {
  public readonly size: number;
  public readonly retrieved: string;
  /** Fraction of the full catalogue in this sample (0.1: every star stands for 10). */
  public readonly sampleFraction: number;
  public readonly distance: Float64Array; // pc
  public readonly apparentG: Float64Array;
  public readonly bpRp: Float64Array;
  public readonly absoluteG: Float64Array;
  public readonly apparentV: Float64Array;
  public readonly absoluteV: Float64Array;
  public readonly temperature: Float64Array; // K
  public readonly luminosity: Float64Array; // L☉
  public readonly radius: Float64Array; // R☉
  public readonly categories: readonly StarCategory[];

  public constructor(snapshot: CensusSnapshot) {
    this.size = snapshot.count;
    this.retrieved = snapshot.retrieved;
    this.sampleFraction = snapshot.sampleFraction;
    this.distance = toFloat64(snapshot.distance);
    this.apparentG = toFloat64(snapshot.g);
    this.bpRp = toFloat64(snapshot.bpRp);
    const n = this.size;
    this.absoluteG = new Float64Array(n);
    this.apparentV = new Float64Array(n);
    this.absoluteV = new Float64Array(n);
    this.temperature = new Float64Array(n);
    this.luminosity = new Float64Array(n);
    this.radius = new Float64Array(n);
    const categories: StarCategory[] = [];
    for (let i = 0; i < n; i++) {
      const whiteDwarf = snapshot.whiteDwarf[i] === 1;
      const { category, derived } = classifyAndDerive(
        this.apparentG[i] ?? 0,
        this.bpRp[i] ?? 0,
        this.distance[i] ?? 1,
        whiteDwarf,
      );
      this.absoluteG[i] = derived.absoluteG;
      this.apparentV[i] = derived.apparentV;
      this.absoluteV[i] = derived.absoluteV;
      this.temperature[i] = derived.temperature;
      this.luminosity[i] = derived.luminosity;
      this.radius[i] = radiusFromLuminosityAndTemperature(derived.luminosity, derived.temperature);
      categories.push(category);
    }
    this.categories = categories;
  }
}

export const GAIA_CENSUS = new GaiaCensus(censusJson as CensusSnapshot);
