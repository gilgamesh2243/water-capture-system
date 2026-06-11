import type { CaptureArea } from "../domain/area";
import type { CaptureSystemProfile } from "../domain/capture-system";
import { createManualObservation } from "../adapters/manual-observation-adapter";
import { estimateWaterCapture } from "../services/water-capture-estimator";

const area: CaptureArea = {
  id: "area_001",
  name: "Arizona Test Plot",
  location: {
    latitude: 34.54,
    longitude: -112.468,
    elevationMeters: 1600,
  },
};

const observation = createManualObservation({
  areaId: area.id,
  temperatureC: 28,
  relativeHumidityPct: 38,
  label: "planning estimate",
});

const captureSystem: CaptureSystemProfile = {
  id: "capture_001",
  name: "Prototype Air-to-Water Unit",
  technology: "condensation",
  airflowM3PerHour: 500,
  captureEfficiencyPct: 35,
  powerDrawWatts: 800,
  operatingLimits: {
    minTemperatureC: 5,
    maxTemperatureC: 45,
    minRelativeHumidityPct: 20,
  },
};

const estimate = estimateWaterCapture({
  area,
  observation,
  captureSystem,
  durationHours: 24,
  assumptions: {
    deratingFactorPct: 85,
  },
});

console.log(JSON.stringify(estimate, null, 2));
