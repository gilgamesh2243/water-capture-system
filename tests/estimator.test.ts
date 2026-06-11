import { describe, it, expect } from "vitest";
import { createManualObservation } from "../src/adapters/manual-observation-adapter";
import { estimateWaterCapture } from "../src/services/water-capture-estimator";

const area = {
  id: "area_test",
  name: "Test",
  location: { latitude: 0, longitude: 0 },
};

const baseCaptureSystem = {
  id: "cap_test",
  name: "TestCap",
  technology: "condensation" as const,
  airflowM3PerHour: 100,
  captureEfficiencyPct: 50,
};

describe("water capture estimator", () => {
  it("returns nonzero captured liters for valid humid air", () => {
    const obs = createManualObservation({
      areaId: area.id,
      temperatureC: 25,
      relativeHumidityPct: 80,
    });

    const est = estimateWaterCapture({
      area,
      observation: obs,
      captureSystem: baseCaptureSystem,
      durationHours: 1,
    });

    expect(est.estimatedCapturedWaterLiters).toBeGreaterThan(0);
  });

  it("returns PRESSURE_ASSUMED when pressure is missing", () => {
    const obs = createManualObservation({
      areaId: area.id,
      temperatureC: 20,
      relativeHumidityPct: 60,
    });

    const est = estimateWaterCapture({
      area,
      observation: obs,
      captureSystem: baseCaptureSystem,
      durationHours: 2,
    });

    expect(est.warnings).toContain("PRESSURE_ASSUMED");
  });

  it("returns LOW_HUMIDITY when RH is below 25%", () => {
    const obs = createManualObservation({
      areaId: area.id,
      temperatureC: 20,
      relativeHumidityPct: 20,
    });

    const est = estimateWaterCapture({
      area,
      observation: obs,
      captureSystem: baseCaptureSystem,
      durationHours: 1,
    });

    expect(est.warnings).toContain("LOW_HUMIDITY");
  });

  it("throws if RH is outside 0-100", () => {
    const obs = createManualObservation({
      areaId: area.id,
      temperatureC: 20,
      relativeHumidityPct: 120,
    });

    expect(() =>
      estimateWaterCapture({
        area,
        observation: obs,
        captureSystem: baseCaptureSystem,
        durationHours: 1,
      })
    ).toThrow();
  });

  it("throws if duration is 0 or negative", () => {
    const obs = createManualObservation({
      areaId: area.id,
      temperatureC: 20,
      relativeHumidityPct: 50,
    });

    expect(() =>
      estimateWaterCapture({
        area,
        observation: obs,
        captureSystem: baseCaptureSystem,
        durationHours: 0,
      })
    ).toThrow();
  });

  it("includes energy metrics when powerDrawWatts is present", () => {
    const obs = createManualObservation({
      areaId: area.id,
      temperatureC: 25,
      relativeHumidityPct: 70,
    });

    const cap = { ...baseCaptureSystem, powerDrawWatts: 500 };

    const est = estimateWaterCapture({
      area,
      observation: obs,
      captureSystem: cap,
      durationHours: 2,
    });

    expect(est.energy).toBeDefined();
    expect(est.energy?.estimatedWattHours).toBeGreaterThan(0);
    expect(est.energy?.litersPerKwh).toBeGreaterThan(0);
  });

  it("omits energy metrics and returns ENERGY_PROFILE_MISSING when power is missing", () => {
    const obs = createManualObservation({
      areaId: area.id,
      temperatureC: 25,
      relativeHumidityPct: 70,
    });

    const est = estimateWaterCapture({
      area,
      observation: obs,
      captureSystem: baseCaptureSystem,
      durationHours: 2,
    });

    expect(est.energy).toBeUndefined();
    expect(est.warnings).toContain("ENERGY_PROFILE_MISSING");
  });

  it("performanceMultiplier is 1 when no performanceCurve is provided", () => {
    const obs = createManualObservation({ areaId: area.id, temperatureC: 25, relativeHumidityPct: 70 });
    const est = estimateWaterCapture({ area, observation: obs, captureSystem: baseCaptureSystem, durationHours: 1 });
    expect(est.efficiency.performanceMultiplier).toBe(1);
  });

  it("low RH derates multiplier for condensation curve", () => {
    const curvedCaptureSystem = {
      ...baseCaptureSystem,
      performanceCurve: {
        optimalRelativeHumidityPct: 70,
        lowHumidityCutoffPct: 20,
        highHumidityCutoffPct: 95,
        minEfficiencyMultiplier: 0.35,
        maxEfficiencyMultiplier: 1.05,
        temperatureSweetSpotC: 30,
        temperaturePenaltyPerDegree: 0.005,
      },
    };

    const lowObs = createManualObservation({ areaId: area.id, temperatureC: 25, relativeHumidityPct: 15 });
    const highObs = createManualObservation({ areaId: area.id, temperatureC: 25, relativeHumidityPct: 75 });

    const estLow = estimateWaterCapture({ area, observation: lowObs, captureSystem: curvedCaptureSystem, durationHours: 1 });
    const estHigh = estimateWaterCapture({ area, observation: highObs, captureSystem: curvedCaptureSystem, durationHours: 1 });

    expect(estLow.efficiency.performanceMultiplier).toBeLessThan(estHigh.efficiency.performanceMultiplier);
    expect(estLow.efficiency.performanceMultiplier).toBeGreaterThanOrEqual(0.35);
  });

  it("invalid performance curve validation throws", () => {
    const badCurveSystem = {
      ...baseCaptureSystem,
      performanceCurve: {
        optimalRelativeHumidityPct: 120,
        lowHumidityCutoffPct: 20,
        highHumidityCutoffPct: 95,
        minEfficiencyMultiplier: 0.35,
        maxEfficiencyMultiplier: 1.05,
        temperatureSweetSpotC: 30,
        temperaturePenaltyPerDegree: 0.005,
      },
    } as any;

    const obs = createManualObservation({ areaId: area.id, temperatureC: 25, relativeHumidityPct: 50 });

    expect(() =>
      estimateWaterCapture({ area, observation: obs, captureSystem: badCurveSystem, durationHours: 1 })
    ).toThrow();
  });
});
