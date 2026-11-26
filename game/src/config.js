// AERIE MAIL — shared tuning constants for the whole game.
// One place for the numbers every other module reads, so the feel of the
// Kestrel K-7 stays consistent between physics, missions and the HUD.
window.Aerie = window.Aerie || {};

Aerie.Config = {
  canvasWidth: 1280,
  canvasHeight: 800,
  courseLength: 9200,          // metres from departure ridge to the far runway
  startAltitude: 260,          // metres above the valley floor at spawn
  startSpeed: 38,              // m/s, already airborne when a sortie begins
  minSpeed: 16,                // below this the wing stalls
  maxSpeed: 74,
  startFuel: 100,              // percent of one tank
  fuelBurnCruise: 0.55,        // percent per second at gentle throttle
  fuelBurnClimb: 1.15,         // percent per second at full throttle
  tankRefillAtVillage: 18,     // bonus fuel for a clean parcel drop
  damageFromHardLanding: 34,
  damageFromPostClip: 12,
  damageFromGroundScrape: 55,
  scorePerRing: 600,
  scoreForDrop: 1500,
  scoreForLanding: 2000,
  colours: {
    skyTop: "#7db8dd",
    skyHorizon: "#dceef7",
    sun: "#fff3b0",
    ridgeFar: "#8aa7bd",
    ridgeNear: "#5d8272",
    meadow: "#79a85b",
    meadowDark: "#679350",
    river: "#4d94c4",
    fieldA: "#a9bf62",
    fieldB: "#8fae4e",
    runway: "#4c4f55",
    runwayLine: "#f5f2e4",
    ring: "#ffb62e",
    ringGlow: "rgba(255,182,46,0.35)",
    dropZone: "#e4572e",
    planeBody: "#e8e3d3",
    planeTrim: "#c8452c",
    panel: "#23272e",
    panelEdge: "#3d434d",
    gaugeGlow: "#ffd76a",
    hudInk: "#10333f",
  },
};
