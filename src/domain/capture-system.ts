import type { Celsius, CubicMetersPerHour, Percent, UUID, Watts } from "./units";

export type CaptureTechnology =
  | "condensation"
  | "desiccant"
  | "membrane"
  | "hybrid"
  | "unknown";

export interface CaptureSystemProfile {
  id: UUID;
  name: string;
  technology: CaptureTechnology;

  airflowM3PerHour: CubicMetersPerHour;
  captureEfficiencyPct: Percent;

  powerDrawWatts?: Watts;

  performanceCurve?: {
    optimalRelativeHumidityPct: Percent;
    minEfficiencyMultiplier: number;
    maxEfficiencyMultiplier: number;
    lowHumidityCutoffPct?: Percent;
    highHumidityCutoffPct?: Percent;
    temperatureSweetSpotC?: Celsius;
    temperaturePenaltyPerDegree?: number;
  };

  operatingLimits?: {
    minTemperatureC?: Celsius;
    maxTemperatureC?: Celsius;
    minRelativeHumidityPct?: Percent;
    maxRelativeHumidityPct?: Percent;
  };
}
