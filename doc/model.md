# HR Diagram — Model

The physics, the data and their limits, for educators. Architecture and design decisions are in
[implementation-notes.md](./implementation-notes.md).

## Overview

A Hertzsprung–Russell diagram plots stars by surface temperature (horizontal, hottest on the left)
and luminosity (vertical, most luminous at the top). A star's place on the diagram fixes its size:
a hot star of low luminosity must be small, and a cool star of high luminosity must be huge. The sim
lets students:

- place a star anywhere and read its radius;
- separate the effect of temperature from the effect of luminosity on the radius;
- plot real stars to see that most nearby stars are faint red dwarfs, while the stars we see in the
  sky are mostly luminous ones far away.

It modernizes NAAP's Flash *HR Diagram Explorer* and covers the NAAP student guide (Q1–Q16) on four
screens:

- **Explore:** one movable star and the Sun, with guides (main sequence, luminosity classes, lines
  of equal radius, instability strip), a choice of axes, readouts and a to-scale size comparison.
- **Radius:** stars A and B, their B ÷ A ratios and the worked Stefan–Boltzmann ratio, with an
  option to hold luminosity or temperature fixed while dragging.
- **Star Samples:** the nearest and the brightest real stars, kind filters, a star card and Find a
  star.
- **Gaia Census:** a 1-in-10 sample of the stars within 100 pc, with distance and brightness limits
  and the share of each kind.

## Controls and ranges

| Quantity | Range | Default |
|---|---|---|
| Movable star temperature | 2300–40 000 K (log scale) | 5772 K (the Sun) |
| Movable star luminosity | 10⁻⁴–10⁶ L☉ (log scale) | 1 L☉ |
| Radius screen, star B | same ranges | 2 × T☉ = 11 544 K, 1 L☉ |
| Gaia Census distance limit | 5–100 pc | 100 pc |
| Gaia Census brightness limit (apparent V, off by default) | 3–16 | 6 (naked eye) |

Axes can show temperature, B − V, Gaia BP − RP or spectral type horizontally, and luminosity,
M_V or M_G vertically; hot stars are always on the left and bright stars on top.

## Units and the Stefan–Boltzmann law

Everything is in solar units: luminosity L in L☉, radius R in R☉, temperature T in kelvin, with
T☉ = 5772 K (IAU 2015). From L = 4πR²σT⁴:

- L = R² (T / T☉)⁴
- R = √L ÷ (T / T☉)²

So:

- At fixed luminosity, doubling the temperature makes the star 4 times smaller (R ∝ 1/T²).
- At fixed temperature, 4 times the luminosity makes it 2 times larger (R ∝ √L).
- Lines of equal radius are straight on the log–log diagram: log L = 2 log R + 4 log(T/T☉).

## Magnitudes

- Bolometric magnitude: M_bol = 4.74 − 2.5 log₁₀ L (IAU 2015: M_bol,☉ = 4.74).
- Absolute visual magnitude: M_V = M_bol − BC_V(T). The bolometric correction BC_V is near zero for
  F stars and large and negative for very hot and very cool stars, which emit mostly outside the V band.
- Absolute from apparent magnitude: M = m − 5 log₁₀(d / 10 pc). Interstellar extinction is ignored.
  It is negligible within 100 pc, but it makes the most distant bright supergiants (Deneb, Rigel)
  come out somewhat less luminous than published values.

## Reference sequences

- **Main sequence (dwarfs, class V).** E. Mamajek's *Modern Mean Dwarf Stellar Color and Effective
  Temperature Sequence* (Pecaut & Mamajek 2013, table version 2022.04.16), from O3 V to M9.5 V. It
  gives T, BC_V, log L, M_V, B − V, Gaia BP − RP, M_G and R for each type. The table's BP − RP turns back to
  the blue after M8.5, so the BP − RP relations stop there. The sim uses it for:
  - the main-sequence band;
  - BC_V(T) for every star;
  - converting between temperature, B − V, BP − RP and spectral type;
  - the G-band bolometric correction of normal stars (M_bol − M_G as a function of BP − RP).
- **White dwarfs.** The Montreal cooling sequence for 0.6 M☉ pure-hydrogen (DA) white dwarfs
  (Bédard et al. 2020): T, M_bol, V and Gaia EDR3 G, BP, RP. A typical white dwarf is about Earth's
  size, 0.012 R☉.
- **Giants and supergiants.**
  - The class curves for Ia, Ib, II, III and IV come from representative absolute magnitudes
    rounded from standard textbook compilations (after Schmidt-Kaler 1982).
  - Ia and Ib sit about 1.3 mag above and below Iab, II is halfway between Ib and III, and IV is
    halfway between III and V.
  - Giants (G–M) and supergiants are given cooler temperatures than dwarfs of the same type, using
    approximate scales.
  - On the spectral-type axis these bands are drawn at the type each point was built from, like the real
    stars. The movable star, the lines of equal radius and the instability strip have no type of their own,
    so they use the type of a dwarf of the same temperature.
  - The white dwarf band uses its table's own colours and magnitudes on those axes.
  - These curves are guides: real classes are broad bands, and the sim draws them as bands.
- **Instability strip.** A band about 1200–1400 K wide, from 6900–8300 K at 3 L☉ to 4800–6000 K at
  10⁵ L☉. It is where RR Lyrae, Cepheids and δ Scuti stars pulsate.

## Real stars

### Where the data come from

The data are a snapshot taken on 2026-11-11 (the `retrieved` field of each file in
`src/common/model/data/`). They are not live, because the Gaia archive cannot be queried from a web
page; `npm run fetch-data` rebuilds them (see
[implementation-notes.md](./implementation-notes.md#data-pipeline-scriptscatalogfetch-catalogts)).
Everything was fetched from the ESA Gaia archive, which also hosts Hipparcos and the GCNS.

| Set | Source | Count |
|---|---|---|
| Nearest stars | Gaia Catalogue of Nearby Stars (GCNS) within 10 pc with good photometry, plus nearby stars Gaia saturates on (Sirius, α Centauri A and B, Procyon, …) from Hipparcos | 259 |
| Brightest stars | Hipparcos stars with V < 3 | 172 |
| On both lists | Sirius, α Cen A (Rigil Kentaurus), α Cen B (Toliman), Procyon, Altair, Vega, Fomalhaut, β Hyi | 8 |
| Gaia census | A random 1 in 10 of the GCNS (100 pc) after photometric quality cuts | 44 311 |

Names are IAU proper names where they exist, otherwise Bayer/Flamsteed or Gliese designations.

### How each star is placed

- **Gaia stars.**
  - Temperature comes from the BP − RP colour, read off the dwarf sequence. White dwarfs flagged by
    the GCNS use the white dwarf sequence instead. So do stars recognised as white dwarfs only by their
    place on the diagram (GJ 166B, GJ 318), unless that would make them larger than 0.03 R☉: those are
    probably a white dwarf blended with a red dwarf.
  - On the spectral-type axis a dwarf is plotted at its catalogued type, unless the type has no subtype or is
    four or more subtypes from the one its colour gives. Then the colour's type is used, and the star card
    shows both.
  - Luminosity comes from M_G plus the G-band bolometric correction at that colour.
  - V comes from G and the G − V colour.
  - Using the dwarf colour–temperature relation for the few giants within 100 pc misplaces them by
    about 100–200 K.
- **Hipparcos stars (the brightest).**
  - Temperature comes from the catalogued spectral type and luminosity class, using the scales above.
    If there is no type, it comes from B − V.
  - For dwarfs from F0 on, B − V also wins when the type has no subtype ("K") or gives a temperature more
    than 10% away (GJ 661A, GJ 54, GJ 190). Hotter stars are not checked this way, because dust reddens the
    distant ones, and giants are not, because they don't follow the dwarf colours.
  - Luminosity comes from M_V = V − 5 log(d/10) and BC_V(T).
  - Many bright stars share a type (all B1 stars, say), so they share a temperature and line up in
    vertical columns. NAAP's data had the same binning.
- **Distances.** Gaia DR3 parallaxes where good, otherwise Hipparcos (2007). A star counts as
  "nearest" only if its parallax is at least ten times its uncertainty.
- **Overrides.** Four garbled or companion Hipparcos spectral types (Almach, Capella, Dubhe, Izar) are
  replaced in the fetch script; the overrides are recorded in `namedStars.json`.

### Kind of star

- When the catalogue gives an MK luminosity class, the class decides the kind: V dwarf, IV subgiant,
  III or II giant, I supergiant, D white dwarf.
  - A catalogued giant class is overruled for a cool star (below 5500 K) that is less than twice as
    luminous as a main-sequence star of its temperature. One Hipparcos entry calls a K dwarf a giant.
- Otherwise the kind comes from the star's place on the diagram.
  - Gaia stars are classed by how many magnitudes they sit above the main sequence at their colour.
    Up to 1.5 mag above is still a dwarf, because unresolved binaries and young stars sit that high;
    up to 3.5 mag above and bluer than BP − RP = 1.2 is a subgiant; more than 4 mag below is a white
    dwarf; above that, M_G < −3 is a supergiant and the rest are giants.
  - No giant is fainter than M_G = 5.
  - Hipparcos stars with no luminosity class are classed by L ÷ L_MS, their luminosity over that of
    a main-sequence star of the same temperature: below 0.02 a white dwarf, below 4 (or M_V > 5.5) a
    dwarf, below 20 and hotter than 4600 K a subgiant, above 3 × 10⁴ L☉ a supergiant, otherwise a
    giant.
  - The star card says "from its place on the diagram" when the kind is inferred this way.
- The census's white dwarfs are those with a GCNS white dwarf probability above 0.5. A few of them are
  white dwarf + M dwarf pairs and come out larger than a lone white dwarf.

## What students should find

| Question | What the sim shows |
|---|---|
| Hot and faint, cool and luminous (NAAP Q4–Q6) | Hot faint stars are tiny (census white dwarfs: median 0.012 R☉); cool luminous stars are huge (Betelgeuse ≈ 575 R☉ at 3600 K) |
| Radius along the main sequence (Q7–Q8) | From 0.10 R☉ (M9.5 V) to 13 R☉ (O3 V) in the Mamajek table; mass rises with temperature too |
| The nearest stars (Q11–Q12) | 235 of 259 are main-sequence dwarfs, mostly M; 18 are white dwarfs; 6 subgiants; no giants |
| Bright vs near (Q13–Q14) | The brightest stars are mostly luminous (giants, supergiants, hot dwarfs) and far; only 8 are also among the nearest |
| Volume vs brightness limit | Census within 100 pc: 92.6% dwarfs, 6.9% white dwarfs, 0.3% subgiants, 0.2% giants. Its 232 stars brighter than V = 6: 25% giants and no white dwarfs |

Counts in this table are for the 2026-11-11 snapshot; `tests/model/StarCatalog.test.ts` checks the
census mix loosely so a refresh does not break it.

## Simplifications and assumptions

- Extinction and reddening are ignored.
- Each star has a single temperature, luminosity and radius. Unresolved binaries are plotted as one
  star (e.g. Capella).
- The giant and supergiant temperature scales and class curves are approximate guides.
- The census is a 1-in-10 sample. Counts are multiplied by 10 to estimate the full catalogue.
- The list of nearest stars is not complete. It leaves out stars without good Gaia or Hipparcos measurements,
  such as Sirius B, Procyon B, GJ 65 (UV Ceti) and GJ 866. The Star Samples screen says so.
- Gaia cannot measure stars brighter than about G = 3, so the census lacks a few of the brightest
  nearby stars. The Star Samples screen takes those from Hipparcos.

## References

- E. Mamajek, [*A Modern Mean Dwarf Stellar Color and Effective Temperature Sequence*](https://www.pas.rochester.edu/~emamajek/EEM_dwarf_UBVIJHK_colors_Teff.txt),
  version 2022.04.16; M. J. Pecaut & E. E. Mamajek (2013), ApJS 208, 9.
- A. Bédard et al. (2020), ApJ 901, 93; [Montreal white dwarf cooling sequences](https://www.astro.umontreal.ca/~bergeron/CoolingModels/),
  0.6 M☉ DA table.
- Gaia Collaboration, R. L. Smart et al. (2021), *Gaia Early Data Release 3: The Gaia Catalogue of
  Nearby Stars*, A&A 649, A6; Gaia DR3 parallaxes.
- ESA (1997), *The Hipparcos Catalogue*; F. van Leeuwen (2007), *Hipparcos, the New Reduction*.
- C. Babusiaux et al. (2018), A&A 616, A10 (BP/RP excess-factor cut).
- T. Schmidt-Kaler (1982), in Landolt-Börnstein VI/2b (luminosity-class magnitudes).
- IAU Working Group on Star Names (IAU-CSN); HYG database designations.
- IAU 2015 Resolutions B2 and B3 (M_bol,☉ = 4.74, T☉ = 5772 K).
- NAAP *HR Diagram Explorer* and student guide (`../Baseline/Astronomy/astroUNL/naap/hr/`).
- Data acknowledgements: `CREDITS.md` in this repository.
