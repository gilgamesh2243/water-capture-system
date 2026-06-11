import type { CaptureArea } from "./area";
import type { CaptureSystemProfile } from "./capture-system";
import type { AirStateObservation } from "./observation";
import type {
  CubicMeters,
  ISODateTime,
  Liters,
  LitersPerHour,
  Pascals,
  Percent,
  UUID,
  WattHours,
} from "./units";
import type { WaterCaptureWarning } from "./warnings";

export interface WaterCaptureAssumptions {
  pressurePaFallback?: Pascals;
  useDewPointIfAvailable?: boolean;
  deratingFactorPct?: Percent;
}

export interface WaterCaptureEstimateInput {
  area: CaptureArea;
  observation: AirStateObservation;
  captureSystem: CaptureSystemProfile;
  durationHours: number;
  assumptions?: WaterCaptureAssumptions;
}

export interface WaterCaptureEstimate {
  id: UUID;
  areaId: UUID;
  captureSystemId: UUID;
  observationId: UUID;
  calculatedAt: ISODateTime;

  durationHours: number;

  theoreticalWaterAvailableLiters: Liters;
  estimatedCapturedWaterLiters: Liters;
  estimatedLitersPerHour: LitersPerHour;

  airProcessedM3: CubicMeters;

  atmospheric: {
    temperatureC: number;
    relativeHumidityPct: number;
    pressurePa: Pascals;
    absoluteHumidityGm3: number;
    dewPointC?: number;
  };

  efficiency: {
    captureEfficiencyPct: Percent;
    deratingFactorPct?: Percent;
    performanceMultiplier: number;
    effectiveEfficiencyPct: Percent;
  };

  energy?: {
    estimatedWattHours: WattHours;
    litersPerKwh?: number;
  };

  warnings: WaterCaptureWarning[];
}
