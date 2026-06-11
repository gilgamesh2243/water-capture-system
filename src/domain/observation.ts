import type { Celsius, ISODateTime, Pascals, Percent, UUID } from "./units";

export type ObservationSource =
  | { type: "manual"; label?: string }
  | { type: "simulated"; modelName?: string }
  | { type: "weather_api"; provider: string }
  | { type: "sensor"; sensorId: UUID };

export interface AirStateObservation {
  id: UUID;
  areaId: UUID;
  observedAt: ISODateTime;

  temperatureC: Celsius;
  relativeHumidityPct: Percent;

  pressurePa?: Pascals;
  windSpeedMps?: number;
  dewPointC?: Celsius;

  source: ObservationSource;
}
