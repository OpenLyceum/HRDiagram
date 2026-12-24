/**
 * StarCatalog.test.ts
 *
 * The bundled snapshot, decoded: famous stars land where the literature puts them.
 */

import { describe, expect, it } from "vitest";
import { GAIA_CENSUS, NAMED_STARS, type Star } from "../../src/common/model/StarCatalog.js";
import { StarCategory } from "../../src/common/model/StarCategory.js";
import { parseSpectralType, spectralCodeFromTemperature } from "../../src/common/model/spectralTypes.js";
import { temperatureFromColorIndex } from "../../src/common/model/stellarPhysics.js";

const star = (name: string): Star => {
  const found = NAMED_STARS.find((s) => s.name === name);
  if (!found) {
    throw new Error(`${name} missing from the snapshot`);
  }
  return found;
};

describe("named stars", () => {
  it("has both sets", () => {
    expect(NAMED_STARS.filter((s) => s.nearest).length).toBeGreaterThan(200);
    expect(NAMED_STARS.filter((s) => s.brightest).length).toBeGreaterThan(150);
  });

  it("puts Sirius A at about 25 L☉ and 1.7 R☉", () => {
    const sirius = star("Sirius");
    expect(sirius.luminosity).toBeGreaterThan(20);
    expect(sirius.luminosity).toBeLessThan(30);
    expect(sirius.radius).toBeGreaterThan(1.5);
    expect(sirius.radius).toBeLessThan(2);
    expect(sirius.nearest && sirius.brightest).toBe(true);
  });

  it("makes Betelgeuse a supergiant of several hundred solar radii", () => {
    const betelgeuse = star("Betelgeuse");
    expect(betelgeuse.luminosity).toBeGreaterThan(2e4);
    expect(betelgeuse.radius).toBeGreaterThan(300);
    expect(betelgeuse.category).toBe(StarCategory.SUPERGIANT);
  });

  it("makes Arcturus a giant of about 25 R☉", () => {
    const arcturus = star("Arcturus");
    expect(arcturus.radius).toBeGreaterThan(18);
    expect(arcturus.radius).toBeLessThan(32);
    expect(arcturus.category).toBe(StarCategory.GIANT);
  });

  it("puts Proxima Centauri at about 0.0016 L☉", () => {
    const proxima = star("Proxima Centauri");
    expect(proxima.luminosity).toBeGreaterThan(0.001);
    expect(proxima.luminosity).toBeLessThan(0.0025);
    expect(proxima.category).toBe(StarCategory.DWARF);
  });

  it("gives every star finite values", () => {
    for (const s of NAMED_STARS) {
      expect(Number.isFinite(s.temperature) && Number.isFinite(s.luminosity) && Number.isFinite(s.radius)).toBe(true);
    }
  });
});

describe("catalogued types against measured colours", () => {
  it("makes Almach an orange bright giant", () => {
    const almach = star("Almach");
    expect(almach.temperature).toBeGreaterThan(4000);
    expect(almach.temperature).toBeLessThan(4600);
    expect(almach.radius).toBeGreaterThan(50);
    expect(almach.category).toBe(StarCategory.GIANT);
  });

  it("uses the colour of nearby dwarfs whose type is wrong or has no subtype", () => {
    for (const [name, temperature] of [
      ["GJ 661A", 3660],
      ["GJ 54", 3340],
      ["GJ 190", 3480],
    ] as const) {
      expect(star(name).temperature / temperature).toBeCloseTo(1, 2);
      expect(star(name).spectralTypeOverruled).toBe(true);
    }
  });

  it("plots dwarfs with Gaia photometry within four subtypes of their own temperature", () => {
    for (const s of NAMED_STARS.filter((candidate) => candidate.photometry === "gaia")) {
      expect(Math.abs(s.spectralCode - spectralCodeFromTemperature(s.temperature)), s.name).toBeLessThan(4);
    }
  });

  it("knows every Hipparcos star whose temperature is far from the one its B−V gives", () => {
    const outliers = NAMED_STARS.filter((s) => {
      const parsed = parseSpectralType(s.spectralType);
      if (s.photometry !== "hipparcos" || parsed === null || !Number.isFinite(s.colorIndex)) {
        return false;
      }
      const ratio = temperatureFromColorIndex(s.colorIndex) / s.temperature;
      return ratio < 0.7 || ratio > 1.25;
    }).map((s) => s.name);
    // Check a new name by hand: its type may be garbled or describe a companion, and need an override in
    // scripts/catalog/fetch-catalog.ts.
    expect(new Set(outliers)).toEqual(
      new Set([
        // Hot stars: dust reddens them, and above 15 000 K a small change of B−V is a large one in temperature.
        ...["Acrab", "Alniyat", "Alnilam", "Alnitak", "Cih", "Dschubba", "Fang", "Hatysa", "Mintaka", "Paikauhale"],
        ...[
          "Peacock",
          "α Ara",
          "α Lup",
          "γ² Vel",
          "δ Cen",
          "ε Cen",
          "ε Per",
          "ζ Oph",
          "ζ Per",
          "η Cen",
          "θ Car",
          "κ Sco",
        ],
        "Alkaid",
        // Chemically peculiar A star: bluer than its type.
        "Cor Caroli",
        // Very cool giant, whose B−V no longer follows its temperature.
        "Rasalgethi",
      ]),
    );
  });
});

describe("white dwarfs recognised by their place on the diagram", () => {
  it("get their temperature and size from the white dwarf sequence", () => {
    const eridaniB = star("GJ 166B");
    expect(eridaniB.temperature / 16200).toBeCloseTo(1, 1);
    expect(eridaniB.radius).toBeCloseTo(0.0138, 3);
    expect(eridaniB.categoryInferred).toBe(true);
    expect(star("GJ 318").radius).toBeCloseTo(0.0148, 3);
  });
});

it("gives every named star its own name", () => {
  const names = NAMED_STARS.map((s) => s.name);
  expect(new Set(names).size).toBe(names.length);
});

describe("Gaia census", () => {
  it("decodes every star", () => {
    expect(GAIA_CENSUS.size).toBe(GAIA_CENSUS.distance.length);
    expect(GAIA_CENSUS.size).toBeGreaterThan(30000);
  });

  it("is dominated by dwarfs, with a few percent white dwarfs", () => {
    const count = (category: StarCategory): number => GAIA_CENSUS.categories.filter((c) => c === category).length;
    expect(count(StarCategory.DWARF) / GAIA_CENSUS.size).toBeGreaterThan(0.8);
    const whiteDwarfShare = count(StarCategory.WHITE_DWARF) / GAIA_CENSUS.size;
    expect(whiteDwarfShare).toBeGreaterThan(0.03);
    expect(whiteDwarfShare).toBeLessThan(0.12);
  });

  it("gives white dwarfs about Earth's size (a few white dwarf + M dwarf pairs come out larger)", () => {
    const radii: number[] = [];
    for (let i = 0; i < GAIA_CENSUS.size; i++) {
      if (GAIA_CENSUS.categories[i] === StarCategory.WHITE_DWARF) {
        radii.push(GAIA_CENSUS.radius[i] ?? 0);
      }
    }
    radii.sort((a, b) => a - b);
    expect(radii[Math.floor(radii.length / 2)]).toBeLessThan(0.02);
    expect(radii.filter((r) => r > 0.04).length / radii.length).toBeLessThan(0.01);
  });

  it("finds giants only among red stars well above the main sequence", () => {
    for (let i = 0; i < GAIA_CENSUS.size; i++) {
      if (GAIA_CENSUS.categories[i] === StarCategory.GIANT) {
        expect(GAIA_CENSUS.luminosity[i]).toBeGreaterThan(1);
      }
    }
  });
});
