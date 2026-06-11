import type { CaptureArea } from "../domain/area";
import type { CaptureSystemProfile } from "../domain/capture-system";
import type { WaterCaptureEstimate } from "../domain/estimate";
import { createManualObservation } from "../adapters/manual-observation-adapter";
import { estimateWaterCapture } from "../services/water-capture-estimator";
import { formatNumber } from "./format-estimate";

type ScenarioInput = {
  name: string;
  description?: string;
  temperatureC: number;
  relativeHumidityPct: number;
  pressurePa?: number;
  dewPointC?: number;
  windSpeedMps?: number;
};

type ScenarioResult = {
  scenario: ScenarioInput;
  estimate: WaterCaptureEstimate;
};

const area: CaptureArea = {
  id: "area_comparison_001",
  name: "Water Capture Comparison Area",
  location: {
    latitude: 34.54,
    longitude: -112.468,
    elevationMeters: 1600,
  },
};

const captureSystem: CaptureSystemProfile = {
  id: "capture_comparison_001",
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

const durationHours = 24;
const deratingFactorPct = 85;

const scenarios: ScenarioInput[] = [
  {
    name: "Florida humid morning",
    description: "Warm, humid baseline for a Southeastern US site.",
    temperatureC: 27,
    relativeHumidityPct: 82,
  },
  {
    name: "Florida hot afternoon",
    description: "Hotter daytime condition with reduced relative humidity.",
    temperatureC: 34,
    relativeHumidityPct: 55,
  },
  {
    name: "Arizona dry afternoon",
    description: "High temperature with low humidity.",
    temperatureC: 38,
    relativeHumidityPct: 18,
  },
  {
    name: "Arizona desert night",
    description: "Cooler nighttime condition with improved relative humidity.",
    temperatureC: 21,
    relativeHumidityPct: 42,
  },
  {
    name: "High-elevation monsoon window",
    description: "Temporary humidity spike useful for opportunistic capture.",
    temperatureC: 24,
    relativeHumidityPct: 68,
  },
];

const results: ScenarioResult[] = scenarios
  .map((scenario) => {
    const observation = createManualObservation({
      areaId: area.id,
      temperatureC: scenario.temperatureC,
      relativeHumidityPct: scenario.relativeHumidityPct,
      pressurePa: scenario.pressurePa,
      dewPointC: scenario.dewPointC,
      windSpeedMps: scenario.windSpeedMps,
      label: scenario.name,
    });

    const estimate = estimateWaterCapture({
      area,
      observation,
      captureSystem,
      durationHours,
      assumptions: { deratingFactorPct },
    });

    return { scenario, estimate };
  })
  .sort((a, b) => b.estimate.estimatedCapturedWaterLiters - a.estimate.estimatedCapturedWaterLiters);

printScenarioComparison(results);
printBestScenario(results);

function printScenarioComparison(results: ScenarioResult[]): void {
  console.log("");
  console.log("Water Capture Scenario Comparison");
  console.log("---------------------------------");
  console.log(`Duration: ${durationHours} hours`);
  console.log(`Airflow: ${captureSystem.airflowM3PerHour} m³/hour`);
  console.log(`Capture efficiency: ${captureSystem.captureEfficiencyPct}%`);
  console.log(`Derating factor: ${deratingFactorPct}%`);
  console.log("");

  const rows = results.map(({ scenario, estimate }) => ({
    Scenario: scenario.name,
    Temp: formatNumber(scenario.temperatureC, 1),
    RH: formatNumber(scenario.relativeHumidityPct, 0),
    AbsHum: formatNumber(estimate.atmospheric.absoluteHumidityGm3, 2),
    CapturedLday: formatNumber(estimate.estimatedCapturedWaterLiters, 2),
    LperHour: formatNumber(estimate.estimatedLitersPerHour, 2),
    LperKwh: formatNumber(estimate.energy?.litersPerKwh, 2),
    Warnings: estimate.warnings.length > 0 ? estimate.warnings.join(", ") : "-",
  }));

  // Compute column widths
  const headers = ["Scenario", "Temp °C", "RH %", "Abs Humidity g/m³", "Captured L/day", "L/hour", "L/kWh", "Warnings"];

  const colWidths = [30, 8, 6, 18, 14, 8, 8, 30];

  const pad = (s: string, w: number) => (s.length >= w ? s.slice(0, w - 1) + "…" : s.padEnd(w));

  // Print header
  const headerLine = headers
    .map((h, i) => pad(h, colWidths[i]))
    .join("  ");

  console.log(headerLine);
  console.log(colWidths.map((w) => "-".repeat(w)).join("  "));

  for (const r of rows) {
    const line = [
      pad(r.Scenario, colWidths[0]),
      pad(String(r.Temp), colWidths[1]),
      pad(String(r.RH), colWidths[2]),
      pad(String(r.AbsHum), colWidths[3]),
      pad(String(r.CapturedLday), colWidths[4]),
      pad(String(r.LperHour), colWidths[5]),
      pad(String(r.LperKwh), colWidths[6]),
      pad(String(r.Warnings), colWidths[7]),
    ].join("  ");

    console.log(line);
  }

  console.log("");
}

function printBestScenario(results: ScenarioResult[]): void {
  const best = results[0];

  if (!best) {
    console.log("No scenario results available.");
    return;
  }

  console.log("");
  console.log("Best scenario");
  console.log("-------------");
  console.log(`${best.scenario.name}`);
  console.log(
    `${formatNumber(best.estimate.estimatedCapturedWaterLiters, 2)} liters over ${durationHours} hours`
  );
  console.log(`${formatNumber(best.estimate.estimatedLitersPerHour, 2)} liters/hour`);

  if (best.scenario.description) {
    console.log(best.scenario.description);
  }

  if (best.estimate.warnings.length > 0) {
    console.log("Warnings:", best.estimate.warnings.join(", "));
  }

  console.log("");
}
