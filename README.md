# Water Capture System

A small TypeScript modeling system for estimating how much water can be captured from air under different environmental conditions and capture-system profiles.

The project is intentionally sensor-agnostic. It does not define real hardware sensors yet. Instead, it defines normalized environmental observations that can later be produced by manual input, simulated data, weather APIs, or physical sensors.

## Purpose

This project helps answer questions like:

* How much water is theoretically available in the air?
* How much water could a capture system realistically collect?
* How do Florida and Arizona daily humidity/temperature profiles compare?
* Which capture system profile performs best in a given climate?
* Which system is best for different goals, such as maximum water, highest efficiency, or lowest energy use?
* Which hours of the day are worth operating?

The system is currently a planning and simulation MVP, not a vendor-grade or laboratory-validated model.

## Current Capabilities

The project can:

* Estimate atmospheric water capture from temperature and relative humidity.
* Calculate absolute humidity and dew point.
* Model capture systems with airflow, efficiency, power draw, and operating limits.
* Run static scenario comparisons.
* Simulate full 24-hour daily environmental profiles.
* Optimize operating windows by skipping low-value hours.
* Compare multiple synthetic capture-system profiles.
* Apply synthetic humidity/temperature performance curves.
* Score systems by suitability.
* Recommend systems by deployment goal.

## Design Philosophy

The core model is centered around:

`AirStateObservation`

not around sensors.

A sensor, weather API, simulation, or manual input should all normalize into the same observation structure before entering the estimator.

This keeps the calculation engine independent from hardware and ingestion details.

## Project Structure

```
src/
  adapters/
    future-sensor-adapter.ts
    manual-observation-adapter.ts
    simulated-observation-adapter.ts
  domain/
    area.ts
    capture-system.ts
    estimate.ts
    observation.ts
    units.ts
    warnings.ts
  examples/
    capture-system-profiles.ts
    compare-capture-systems.ts
    compare-scenarios.ts
    daily-profiles.ts
    format-estimate.ts
    optimize-operating-window.ts
    recommend-capture-systems.ts
    run-estimate.ts
    score-capture-systems.ts
    simulate-daily-profile.ts
  services/
    psychrometrics.ts
    water-capture-estimator.ts
tests/
  adapters.test.ts
  estimator.test.ts
  psychrometrics.test.ts
```

## Installation

```
npm install
```

## Available Scripts

### Run a single estimate

```
npm run dev
```

Runs:

```
tsx src/examples/run-estimate.ts
```

This estimates water capture for one area, one observation, and one capture-system profile.

### Compare static scenarios

```
npm run compare
```

Runs:

```
tsx src/examples/compare-scenarios.ts
```

Compares static environmental scenarios such as humid Florida morning, Arizona dry afternoon, and monsoon-like humidity windows.

### Simulate daily profiles

```
npm run simulate:day
```

Runs:

```
tsx src/examples/simulate-daily-profile.ts
```

Simulates 24 hourly observations for each daily climate profile.

Current included profiles:

* Florida summer day
* Arizona high desert day

### Optimize operating windows

```
npm run optimize:window
```

Runs:

```
tsx src/examples/optimize-operating-window.ts
```

Compares full-day operation against selective operation policies, such as:

* Run all hours
* Skip poor humidity hours
* Minimum liters/hour
* Minimum liters/kWh
* Strict efficiency window

### Compare capture systems

```
npm run compare:systems
```

Runs:

```
tsx src/examples/compare-capture-systems.ts
```

Compares synthetic capture-system profiles across daily climate profiles.

Current synthetic systems:

* Condensation baseline
* High-airflow condensation
* Arid-climate desiccant
* Solar-assisted hybrid
* Low-power experimental

### Score capture systems

```
npm run score:systems
```

Runs:

```
tsx src/examples/score-capture-systems.ts
```

Scores each capture system using a suitability model based on:

* Daily water production
* Liters per kWh
* Energy demand
* Blocking operating-limit warning hours
* Low-humidity caution hours
* Average performance multiplier

### Recommend capture systems

```
npm run recommend:systems
```

Runs:

```
tsx src/examples/recommend-capture-systems.ts
```

Recommends the best capture system for each climate profile by goal.

Supported goals:

```
type RecommendationGoal =
  | "balanced"
  | "maximize_water"
  | "maximize_efficiency"
  | "minimize_energy"
  | "avoid_blocking_warnings";
```

### Run tests

```
npm test
```

### Typecheck

```
npm run typecheck
```

## Core Domain Concepts

### CaptureArea

Represents the area or site being modeled.

```
interface CaptureArea {
  id: UUID;
  name: string;
  location: GeoPoint;
  areaSquareMeters?: number;
  notes?: string;
}
```

### AirStateObservation

A normalized environmental reading.

```
interface AirStateObservation {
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
```

Observation sources can be:

```
type ObservationSource =
  | { type: "manual"; label?: string }
  | { type: "simulated"; modelName?: string }
  | { type: "weather_api"; provider: string }
  | { type: "sensor"; sensorId: UUID };
```

### CaptureSystemProfile

Represents a synthetic or real-world capture system profile.

```
interface CaptureSystemProfile {
  id: UUID;
  name: string;
  technology: CaptureTechnology;
  airflowM3PerHour: CubicMetersPerHour;
  captureEfficiencyPct: Percent;
  powerDrawWatts?: Watts;
  performanceCurve?: CapturePerformanceCurve;
  operatingLimits?: {
    minTemperatureC?: Celsius;
    maxTemperatureC?: Celsius;
    minRelativeHumidityPct?: Percent;
    maxRelativeHumidityPct?: Percent;
  };
}
```

### CapturePerformanceCurve

An optional synthetic performance model that modifies baseline efficiency based on relative humidity and temperature.

```
interface CapturePerformanceCurve {
  optimalRelativeHumidityPct: Percent;
  minEfficiencyMultiplier: number;
  maxEfficiencyMultiplier: number;
  lowHumidityCutoffPct?: Percent;
  highHumidityCutoffPct?: Percent;
  temperatureSweetSpotC?: Celsius;
  temperaturePenaltyPerDegree?: number;
}
```

The performance curve is not intended to represent real vendor data unless calibrated later.

## Estimation Model

The base calculation is:

```
water captured =
air volume processed
× absolute humidity
× effective capture efficiency
```

Where:

```
air volume processed =
airflow m³/hour × duration hours
```

and:

```
effective capture efficiency =
baseline capture efficiency
× performance multiplier
× derating factor
```

The estimator returns:

```
interface WaterCaptureEstimate {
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
```

## Warnings

Current warnings:

```
type WaterCaptureWarning =
  | "LOW_HUMIDITY"
  | "OUTSIDE_OPERATING_TEMPERATURE"
  | "OUTSIDE_OPERATING_HUMIDITY"
  | "PRESSURE_ASSUMED"
  | "DEW_POINT_ESTIMATED"
  | "EFFICIENCY_ASSUMED"
  | "ENERGY_PROFILE_MISSING";
```

In scoring and recommendations, the project distinguishes between:

### Assumption notes

These are useful metadata, but not deployment blockers:

```
PRESSURE_ASSUMED
DEW_POINT_ESTIMATED
```

### Environmental cautions

These indicate potentially weak climate conditions, but not necessarily a system failure:

```
LOW_HUMIDITY
```

### Blocking operational warnings

These indicate the system is outside its declared operating limits or lacks required energy data:

```
OUTSIDE_OPERATING_HUMIDITY
OUTSIDE_OPERATING_TEMPERATURE
ENERGY_PROFILE_MISSING
```

## Example Results

Recent recommendation output showed:

Florida summer day

* Balanced: Solar-assisted hybrid
* Maximize water: High-airflow condensation
* Maximize efficiency: Solar-assisted hybrid
* Minimize energy: Low-power experimental
* Avoid blocking warnings: High-airflow condensation

Arizona high desert day

* Balanced: Solar-assisted hybrid
* Maximize water: Solar-assisted hybrid
* Maximize efficiency: Solar-assisted hybrid
* Minimize energy: Low-power experimental
* Avoid blocking warnings: Solar-assisted hybrid

This demonstrates that the best system depends on the deployment objective.

## Current Limitations

This project is currently an MVP planning model.

Known limitations:

* Capture-system profiles are synthetic.
* Performance curves are synthetic.
* No real sensor integrations exist yet.
* No weather API ingestion exists yet.
* No physical validation has been performed.
* No cost model exists yet.
* No storage, routing, or deployment infrastructure exists yet.
* The estimator does not model detailed thermodynamics, condensation hardware behavior, desiccant regeneration cycles, compressor efficiency, fan curves, or solar availability.
* Absolute humidity and dew point calculations are approximate but useful for planning-level simulation.

## Intended Next Steps

Recommended next milestones:

1. Add real weather API ingestion.
2. Add CSV import/export for hourly profiles.
3. Add monthly and seasonal simulations.
4. Add cost model:
    * electricity cost
    * maintenance factor
    * liters per dollar
    * solar offset
5. Add calibrated machine profiles once real specs or test data exist.
6. Add sensor ingestion adapters.
7. Add persistence for observations and simulation runs.
8. Add reporting output for site viability.
9. Add charting or dashboard UI.
10. Add test profiles for more climates:
    * coastal Florida
    * inland desert
    * high-elevation monsoon
    * humid greenhouse
    * controlled lab chamber

## Development Notes

Run the full validation set before committing:

```
npm run typecheck
npm test
npm run compare:systems
npm run score:systems
npm run recommend:systems
```

## Important Modeling Note

The system should not be treated as a proof of real-world water production.

It is a software modeling layer for comparing assumptions, climates, system profiles, operating windows, and planning strategies.

Real deployment would require calibrated machine data, measured weather data, energy data, environmental constraints, and field validation.
