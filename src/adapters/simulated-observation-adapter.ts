import { randomUUID } from "crypto";
import type { AirStateObservation } from "../domain/observation";
import type { UUID } from "../domain/units";

export function createSimulatedObservation(input: {
  areaId: UUID;
  temperatureC: number;
  relativeHumidityPct: number;
  modelName?: string;
  observedAt?: string;
}): AirStateObservation {
  return {
    id: randomUUID(),
    areaId: input.areaId,
    observedAt: input.observedAt ?? new Date().toISOString(),
    temperatureC: input.temperatureC,
    relativeHumidityPct: input.relativeHumidityPct,
    source: {
      type: "simulated",
      modelName: input.modelName,
    },
  };
}
