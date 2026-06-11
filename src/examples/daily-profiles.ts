import type { CaptureArea } from "../domain/area";
import type { CaptureSystemProfile } from "../domain/capture-system";
import { createManualObservation } from "../adapters/manual-observation-adapter";
import { estimateWaterCapture } from "../services/water-capture-estimator";
import { formatNumber } from "./format-estimate";

export type HourlyCondition = {
  hour: number; // 0-23
  temperatureC: number;
  relativeHumidityPct: number;
  pressurePa?: number;
  dewPointC?: number;
  windSpeedMps?: number;
};

export type DailyProfile = {
  name: string;
  description?: string;
  conditions: HourlyCondition[];
};

export type HourlyCaptureResult = {
  condition: HourlyCondition;
  estimatedCapturedWaterLiters: number;
  estimatedLitersPerHour: number;
  absoluteHumidityGm3: number;
  litersPerKwh?: number;
  performanceMultiplier?: number;
  effectiveEfficiencyPct?: number;
  warnings: string[];
};

export const floridaSummerDay: DailyProfile = {
  name: "Florida summer day",
  description: "Synthetic humid subtropical day with high overnight and morning humidity.",
  conditions: [
    { hour: 0, temperatureC: 25, relativeHumidityPct: 92 },
    { hour: 1, temperatureC: 25, relativeHumidityPct: 93 },
    { hour: 2, temperatureC: 24, relativeHumidityPct: 94 },
    { hour: 3, temperatureC: 24, relativeHumidityPct: 95 },
    { hour: 4, temperatureC: 24, relativeHumidityPct: 96 },
    { hour: 5, temperatureC: 24, relativeHumidityPct: 96 },
    { hour: 6, temperatureC: 25, relativeHumidityPct: 94 },
    { hour: 7, temperatureC: 26, relativeHumidityPct: 90 },
    { hour: 8, temperatureC: 28, relativeHumidityPct: 84 },
    { hour: 9, temperatureC: 30, relativeHumidityPct: 76 },
    { hour: 10, temperatureC: 32, relativeHumidityPct: 68 },
    { hour: 11, temperatureC: 33, relativeHumidityPct: 62 },
    { hour: 12, temperatureC: 34, relativeHumidityPct: 58 },
    { hour: 13, temperatureC: 35, relativeHumidityPct: 54 },
    { hour: 14, temperatureC: 35, relativeHumidityPct: 52 },
    { hour: 15, temperatureC: 34, relativeHumidityPct: 55 },
    { hour: 16, temperatureC: 33, relativeHumidityPct: 60 },
    { hour: 17, temperatureC: 32, relativeHumidityPct: 66 },
    { hour: 18, temperatureC: 30, relativeHumidityPct: 74 },
    { hour: 19, temperatureC: 28, relativeHumidityPct: 82 },
    { hour: 20, temperatureC: 27, relativeHumidityPct: 86 },
    { hour: 21, temperatureC: 26, relativeHumidityPct: 89 },
    { hour: 22, temperatureC: 26, relativeHumidityPct: 90 },
    { hour: 23, temperatureC: 25, relativeHumidityPct: 91 },
  ],
};

export const arizonaHighDesertDay: DailyProfile = {
  name: "Arizona high desert day",
  description: "Synthetic arid day with low afternoon humidity and modest nighttime recovery.",
  conditions: [
    { hour: 0, temperatureC: 22, relativeHumidityPct: 42 },
    { hour: 1, temperatureC: 21, relativeHumidityPct: 44 },
    { hour: 2, temperatureC: 20, relativeHumidityPct: 46 },
    { hour: 3, temperatureC: 19, relativeHumidityPct: 48 },
    { hour: 4, temperatureC: 18, relativeHumidityPct: 50 },
    { hour: 5, temperatureC: 18, relativeHumidityPct: 51 },
    { hour: 6, temperatureC: 19, relativeHumidityPct: 48 },
    { hour: 7, temperatureC: 22, relativeHumidityPct: 40 },
    { hour: 8, temperatureC: 26, relativeHumidityPct: 32 },
    { hour: 9, temperatureC: 30, relativeHumidityPct: 26 },
    { hour: 10, temperatureC: 33, relativeHumidityPct: 22 },
    { hour: 11, temperatureC: 35, relativeHumidityPct: 19 },
    { hour: 12, temperatureC: 37, relativeHumidityPct: 17 },
    { hour: 13, temperatureC: 38, relativeHumidityPct: 16 },
    { hour: 14, temperatureC: 39, relativeHumidityPct: 15 },
    { hour: 15, temperatureC: 39, relativeHumidityPct: 15 },
    { hour: 16, temperatureC: 38, relativeHumidityPct: 16 },
    { hour: 17, temperatureC: 36, relativeHumidityPct: 18 },
    { hour: 18, temperatureC: 33, relativeHumidityPct: 22 },
    { hour: 19, temperatureC: 30, relativeHumidityPct: 26 },
    { hour: 20, temperatureC: 27, relativeHumidityPct: 31 },
    { hour: 21, temperatureC: 25, relativeHumidityPct: 35 },
    { hour: 22, temperatureC: 24, relativeHumidityPct: 38 },
    { hour: 23, temperatureC: 23, relativeHumidityPct: 40 },
  ],
};

export const captureSystem: CaptureSystemProfile = {
  id: "capture_daily_001",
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

export const deratingFactorPct = 85;

export function simulateDailyProfile(
  profile: DailyProfile,
  system = captureSystem,
  derating = deratingFactorPct,
  areaId = "area_daily_sim"
) {
  if (!profile.conditions || profile.conditions.length !== 24) {
    throw new Error("profile must have exactly 24 hourly conditions");
  }

  const hours = profile.conditions.map((c) => c.hour);
  for (const h of hours) {
    if (h < 0 || h > 23) throw new Error(`hour out of range: ${h}`);
  }
  const unique = new Set(hours);
  if (unique.size !== 24) throw new Error("hours must be unique");

  const sorted = [...profile.conditions].sort((a, b) => a.hour - b.hour);

  const hourlyResults: HourlyCaptureResult[] = sorted.map((cond) => {
    const observation = createManualObservation({
      areaId,
      temperatureC: cond.temperatureC,
      relativeHumidityPct: cond.relativeHumidityPct,
      pressurePa: cond.pressurePa,
      dewPointC: cond.dewPointC,
      windSpeedMps: cond.windSpeedMps,
      label: `${profile.name} hour ${cond.hour}`,
    });

    const estimate = estimateWaterCapture({
      area: {
        id: areaId,
        name: "Simulation Area",
        location: { latitude: 0, longitude: 0 },
      } as CaptureArea,
      observation,
      captureSystem: system,
      durationHours: 1,
      assumptions: { deratingFactorPct: derating },
    });

    return {
      condition: cond,
      estimatedCapturedWaterLiters: estimate.estimatedCapturedWaterLiters,
      estimatedLitersPerHour: estimate.estimatedLitersPerHour,
      absoluteHumidityGm3: estimate.atmospheric.absoluteHumidityGm3,
      litersPerKwh: estimate.energy?.litersPerKwh,
      performanceMultiplier: estimate.efficiency.performanceMultiplier,
      effectiveEfficiencyPct: estimate.efficiency.effectiveEfficiencyPct,
      warnings: estimate.warnings,
    };
  });

  const totalCapturedLiters = hourlyResults.reduce((s, r) => s + r.estimatedCapturedWaterLiters, 0);
  const averageLitersPerHour = totalCapturedLiters / hourlyResults.length;

  const totalEnergyWh = hourlyResults.reduce((s, r) => {
    if (r.litersPerKwh != null && r.litersPerKwh > 0) {
      const wattHours = (r.estimatedCapturedWaterLiters / r.litersPerKwh) * 1000;
      return s + wattHours;
    }
    return s;
  }, 0);

  const totalEnergyKwh = totalEnergyWh > 0 ? totalEnergyWh / 1000 : undefined;
  const averageLitersPerKwh = totalEnergyKwh != null && totalEnergyKwh > 0 ? totalCapturedLiters / totalEnergyKwh : undefined;

  const perfMultipliers = hourlyResults.map((h) => h.performanceMultiplier).filter((v): v is number => v != null && Number.isFinite(v));
  const averagePerformanceMultiplier = perfMultipliers.length > 0 ? perfMultipliers.reduce((s, v) => s + v, 0) / perfMultipliers.length : 1;

  const bestHour = hourlyResults.reduce((best, cur) => (best == null || cur.estimatedCapturedWaterLiters > best.estimatedCapturedWaterLiters ? cur : best), undefined as HourlyCaptureResult | undefined);
  const worstHour = hourlyResults.reduce((worst, cur) => (worst == null || cur.estimatedCapturedWaterLiters < worst.estimatedCapturedWaterLiters ? cur : worst), undefined as HourlyCaptureResult | undefined);

  return {
    profile,
    hourlyResults,
    totalCapturedLiters,
    averageLitersPerHour,
    totalEnergyKwh,
    averageLitersPerKwh,
    averagePerformanceMultiplier,
    bestHour,
    worstHour,
  };
}
