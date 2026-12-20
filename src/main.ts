/**
 * main.ts
 *
 * Entry point for the simulation. Initializes SceneryStack, creates the
 * screens, and starts the main event loop.
 *
 * !! CRITICAL IMPORT ORDER !!
 * brand.js MUST be the first import. Each module imports the next, so the import nesting is
 *
 *   main → brand → splash → assert → init
 *
 * and therefore the actual EXECUTION order (deepest import runs first) is the reverse:
 *
 *   init → assert → splash → brand → main
 *
 * SceneryStack requires this exact load order. Never reorder these imports.
 */

// brand.js MUST be first; importing it runs the whole chain (init→assert→splash→brand) before main.
import "./brand.js";

import { onReadyToLaunch, PreferencesModel, Sim } from "scenerystack/sim";
import { Tandem } from "scenerystack/tandem";
import { ExploreScreen } from "./explore/ExploreScreen.js";
import { GaiaCensusScreen } from "./gaia-census/GaiaCensusScreen.js";
import HRDiagramColors from "./HRDiagramColors.js";
import { StringManager } from "./i18n/StringManager.js";
import { HRDiagramPreferencesModel } from "./preferences/HRDiagramPreferencesModel.js";
import { HRDiagramPreferencesNode } from "./preferences/HRDiagramPreferencesNode.js";
import { RadiusScreen } from "./radius/RadiusScreen.js";
import { StarSamplesScreen } from "./star-samples/StarSamplesScreen.js";

onReadyToLaunch(() => {
  const stringManager = StringManager.getInstance();

  // Simulation-specific preferences; initial values come from hRDiagramQueryParameters.
  const simPreferences = new HRDiagramPreferencesModel(Tandem.ROOT.createTandem("preferences"));

  const screens = [
    new ExploreScreen(simPreferences, {
      name: stringManager.getScreenNames().exploreStringProperty,
      tandem: Tandem.ROOT.createTandem("exploreScreen"),
      backgroundColorProperty: HRDiagramColors.backgroundColorProperty,
    }),
    new RadiusScreen(simPreferences, {
      name: stringManager.getScreenNames().radiusStringProperty,
      tandem: Tandem.ROOT.createTandem("radiusScreen"),
      backgroundColorProperty: HRDiagramColors.backgroundColorProperty,
    }),
    new StarSamplesScreen({
      name: stringManager.getScreenNames().starSamplesStringProperty,
      tandem: Tandem.ROOT.createTandem("starSamplesScreen"),
      backgroundColorProperty: HRDiagramColors.backgroundColorProperty,
    }),
    new GaiaCensusScreen({
      name: stringManager.getScreenNames().gaiaCensusStringProperty,
      tandem: Tandem.ROOT.createTandem("gaiaCensusScreen"),
      backgroundColorProperty: HRDiagramColors.backgroundColorProperty,
    }),
  ];

  const sim = new Sim(stringManager.getTitleStringProperty(), screens, {
    preferencesModel: new PreferencesModel({
      visualOptions: {
        // Adds a "Projector Mode" toggle in Preferences → Visual
        supportsProjectorMode: true,
        // Adds the Preferences → Visual toggle for mouse/touch hover highlights.
        // Keyboard focus highlights are always on. See Baton ACCESSIBILITY.md → Feature flags.
        supportsInteractiveHighlights: true,
      },
      simulationOptions: {
        customPreferences: [
          {
            createContent: (tandem: Tandem) => new HRDiagramPreferencesNode(simPreferences, tandem),
          },
        ],
      },
      localizationOptions: {
        // Adds a language picker in Preferences → Language
        supportsDynamicLocale: true,
      },
    }),

    credits: {
      leadDesign: "Martin Veillette",
      softwareDevelopment: "OpenLyceum",
      team: "Inspired by the NAAP HR Diagram Explorer (University of Nebraska–Lincoln)",
      thanks:
        "Star data: ESA Gaia (Gaia Catalogue of Nearby Stars), ESA Hipparcos, IAU WGSN star names, HYG database; " +
        "reference sequences by Pecaut & Mamajek and the Montreal white dwarf group.",
    },
  });

  sim.start();
});
