import { randomUUID } from "crypto";
import type {
  WaterCaptureEstimate,
  WaterCaptureEstimateInput,
} from "../domain/estimate";
import type { WaterCaptureWarning } from "../domain/warnings";
import { calculateAbsoluteHumidityGm3, calculateDewPointC } from "./psychrometrics";

function clampMultiplier(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return 1;
  return Math.max(min, Math.min(max, value));
}

function calculatePerformanceMultiplier(input: WaterCaptureEstimateInput): number {
  const curve = (input.captureSystem as any).performanceCurve;
  if (!curve) return 1;
  const rh = input.observation.relativeHumidityPct;
  const temp = input.observation.temperatureC;
  const optimalRh = curve.optimalRelativeHumidityPct;
  const lowCutoff = curve.lowHumidityCutoffPct ?? 0;
  const highCutoff = curve.highHumidityCutoffPct ?? 100;

  let humidityMultiplier: number;
  if (rh <= lowCutoff) {
    humidityMultiplier = curve.minEfficiencyMultiplier;
  } else if (rh >= optimalRh && rh <= highCutoff) {
    humidityMultiplier = curve.maxEfficiencyMultiplier;
  } else if (rh < optimalRh) {
    const span = Math.max(1, optimalRh - lowCutoff);
    const progress = (rh - lowCutoff) / span;
    humidityMultiplier =
      curve.minEfficiencyMultiplier +
      progress * (curve.maxEfficiencyMultiplier - curve.minEfficiencyMultiplier);
  } else {
    humidityMultiplier = curve.maxEfficiencyMultiplier;
  }

  let temperatureMultiplier = 1;
  if (
    curve.temperatureSweetSpotC != null &&
    curve.temperaturePenaltyPerDegree != null &&
    curve.temperaturePenaltyPerDegree > 0
  ) {
    const distance = Math.abs(temp - curve.temperatureSweetSpotC);
    temperatureMultiplier = 1 - distance * curve.temperaturePenaltyPerDegree;
  }

  return clampMultiplier(
    humidityMultiplier * temperatureMultiplier,
    curve.minEfficiencyMultiplier,
    curve.maxEfficiencyMultiplier
  );
}

export function estimateWaterCapture(
  input: WaterCaptureEstimateInput
): WaterCaptureEstimate {
  validateInput(input);
  validatePerformanceCurve(input);

  const warnings: WaterCaptureWarning[] = [];

  const pressurePa =
    input.observation.pressurePa ?? input.assumptions?.pressurePaFallback ?? 101325;

  if (input.observation.pressurePa == null) {
    warnings.push("PRESSURE_ASSUMED");
  }

  const dewPointC =
    input.observation.dewPointC ??
    calculateDewPointC({
      temperatureC: input.observation.temperatureC,
      relativeHumidityPct: input.observation.relativeHumidityPct,
    });

  if (input.observation.dewPointC == null) {
    warnings.push("DEW_POINT_ESTIMATED");
  }

  if (input.observation.relativeHumidityPct < 25) {
    warnings.push("LOW_HUMIDITY");
  }

  const absoluteHumidityGm3 = calculateAbsoluteHumidityGm3({
    temperatureC: input.observation.temperatureC,
    relativeHumidityPct: input.observation.relativeHumidityPct,
  });

  const airProcessedM3 = input.captureSystem.airflowM3PerHour * input.durationHours;

  const theoreticalWaterAvailableLiters = (absoluteHumidityGm3 * airProcessedM3) / 1000;

  const deratingFactorPct = input.assumptions?.deratingFactorPct ?? 100;
  const performanceMultiplier = calculatePerformanceMultiplier(input);

  const effectiveEfficiencyPct =
    input.captureSystem.captureEfficiencyPct * performanceMultiplier * (deratingFactorPct / 100);

  if (input.captureSystem.captureEfficiencyPct == null) {
    warnings.push("EFFICIENCY_ASSUMED");
  }

  const estimatedCapturedWaterLiters =
    theoreticalWaterAvailableLiters * (effectiveEfficiencyPct / 100);

  const estimatedLitersPerHour = estimatedCapturedWaterLiters / input.durationHours;

  const estimatedWattHours =
    input.captureSystem.powerDrawWatts != null
      ? input.captureSystem.powerDrawWatts * input.durationHours
      : undefined;

  if (input.captureSystem.powerDrawWatts == null) {
    warnings.push("ENERGY_PROFILE_MISSING");
  }

  const energy =
    estimatedWattHours != null
      ? {
          estimatedWattHours,
          litersPerKwh:
            estimatedWattHours > 0 ? estimatedCapturedWaterLiters / (estimatedWattHours / 1000) : undefined,
        }
      : undefined;

  addOperatingLimitWarnings(input, warnings);

  return {
    id: randomUUID(),
    areaId: input.area.id,
    captureSystemId: input.captureSystem.id,
    observationId: input.observation.id,
    calculatedAt: new Date().toISOString(),
    durationHours: input.durationHours,
    theoreticalWaterAvailableLiters,
    estimatedCapturedWaterLiters,
    estimatedLitersPerHour,
    airProcessedM3: airProcessedM3,
    atmospheric: {
      temperatureC: input.observation.temperatureC,
      relativeHumidityPct: input.observation.relativeHumidityPct,
      pressurePa: pressurePa,
      absoluteHumidityGm3,
      dewPointC,
    },
    efficiency: {
      captureEfficiencyPct: input.captureSystem.captureEfficiencyPct,
      deratingFactorPct: deratingFactorPct,
      performanceMultiplier,
      effectiveEfficiencyPct,
    },
    energy,
    warnings,
  };
}

function validateInput(input: WaterCaptureEstimateInput): void {
  if (!(input.durationHours > 0)) {
    throw new Error("durationHours must be greater than 0.");
  }

  const rh = input.observation.relativeHumidityPct;

  if (rh < 0 || rh > 100) {
    throw new Error("relativeHumidityPct must be between 0 and 100.");
  }

  const eff = input.captureSystem.captureEfficiencyPct;

  if (eff < 0 || eff > 100) {
    throw new Error("captureEfficiencyPct must be between 0 and 100.");
  }

  const derating = input.assumptions?.deratingFactorPct;

  if (derating != null && (derating < 0 || derating > 100)) {
    throw new Error("deratingFactorPct must be between 0 and 100.");
  }
}

function validatePerformanceCurve(input: WaterCaptureEstimateInput): void {
  const curve = (input.captureSystem as any).performanceCurve;
  if (!curve) return;
  if (curve.optimalRelativeHumidityPct < 0 || curve.optimalRelativeHumidityPct > 100) {
    throw new Error("performanceCurve.optimalRelativeHumidityPct must be between 0 and 100.");
  }
  if (curve.minEfficiencyMultiplier < 0) {
    throw new Error("performanceCurve.minEfficiencyMultiplier must be greater than or equal to 0.");
  }
  if (curve.maxEfficiencyMultiplier <= 0) {
    throw new Error("performanceCurve.maxEfficiencyMultiplier must be greater than 0.");
  }
  if (curve.minEfficiencyMultiplier > curve.maxEfficiencyMultiplier) {
    throw new Error("performanceCurve.minEfficiencyMultiplier cannot exceed maxEfficiencyMultiplier.");
  }
  if (
    curve.lowHumidityCutoffPct != null &&
    (curve.lowHumidityCutoffPct < 0 || curve.lowHumidityCutoffPct > 100)
  ) {
    throw new Error("performanceCurve.lowHumidityCutoffPct must be between 0 and 100.");
  }
  if (
    curve.highHumidityCutoffPct != null &&
    (curve.highHumidityCutoffPct < 0 || curve.highHumidityCutoffPct > 100)
  ) {
    throw new Error("performanceCurve.highHumidityCutoffPct must be between 0 and 100.");
  }
}

function addOperatingLimitWarnings(
  input: WaterCaptureEstimateInput,
  warnings: WaterCaptureWarning[]
): void {
  const limits = input.captureSystem.operatingLimits;

  if (!limits) return;

  const temp = input.observation.temperatureC;
  const rh = input.observation.relativeHumidityPct;

  if (
    limits.minTemperatureC != null &&
    temp < limits.minTemperatureC
  ) {
    warnings.push("OUTSIDE_OPERATING_TEMPERATURE");
  }

  if (
    limits.maxTemperatureC != null &&
    temp > limits.maxTemperatureC
  ) {
    warnings.push("OUTSIDE_OPERATING_TEMPERATURE");
  }

  if (
    limits.minRelativeHumidityPct != null &&
    rh < limits.minRelativeHumidityPct
  ) {
    warnings.push("OUTSIDE_OPERATING_HUMIDITY");
  }

  if (
    limits.maxRelativeHumidityPct != null &&
    rh > limits.maxRelativeHumidityPct
  ) {
    warnings.push("OUTSIDE_OPERATING_HUMIDITY");
  }
}
