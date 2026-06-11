import { randomUUID } from "crypto";
import type { AirStateObservation } from "../domain/observation";
import type { UUID } from "../domain/units";

export interface NormalizedSensorReading {
  sensorId: UUID;
  areaId: UUID;
  observedAt: string;
  temperatureC: number;
  relativeHumidityPct: number;
  pressurePa?: number;
  dewPointC?: number;
  windSpeedMps?: number;
}

export function normalizeSensorReading(
  reading: NormalizedSensorReading
): AirStateObservation {
  return {
    id: randomUUID(),
    areaId: reading.areaId,
    observedAt: reading.observedAt,
    temperatureC: reading.temperatureC,
    relativeHumidityPct: reading.relativeHumidityPct,
    pressurePa: reading.pressurePa,
    dewPointC: reading.dewPointC,
    windSpeedMps: reading.windSpeedMps,
    source: {
      type: "sensor",
      sensorId: reading.sensorId,
    },
  };
}
