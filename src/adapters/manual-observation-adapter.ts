import { randomUUID } from "crypto";
import type { AirStateObservation } from "../domain/observation";
import type { UUID } from "../domain/units";

export function createManualObservation(input: {
  areaId: UUID;
  temperatureC: number;
  relativeHumidityPct: number;
  pressurePa?: number;
  dewPointC?: number;
  windSpeedMps?: number;
  label?: string;
  observedAt?: string;
}): AirStateObservation {
  return {
    id: randomUUID(),
    areaId: input.areaId,
    observedAt: input.observedAt ?? new Date().toISOString(),
    temperatureC: input.temperatureC,
    relativeHumidityPct: input.relativeHumidityPct,
    pressurePa: input.pressurePa,
    dewPointC: input.dewPointC,
    windSpeedMps: input.windSpeedMps,
    source: {
      type: "manual",
      label: input.label,
    },
  };
}
