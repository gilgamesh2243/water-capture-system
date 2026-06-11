import { describe, it, expect } from "vitest";
import { normalizeSensorReading } from "../src/adapters/future-sensor-adapter";

describe("adapters", () => {
  it("normalizes a sensor reading into AirStateObservation", () => {
    const reading = {
      sensorId: "sensor_1",
      areaId: "area_1",
      observedAt: new Date().toISOString(),
      temperatureC: 22,
      relativeHumidityPct: 55,
    };

    const obs = normalizeSensorReading(reading as any);

    expect(obs.areaId).toBe(reading.areaId);
    expect(obs.temperatureC).toBe(reading.temperatureC);
    expect(obs.relativeHumidityPct).toBe(reading.relativeHumidityPct);
    expect(obs.source.type).toBe("sensor");
  });
});
