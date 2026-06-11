import { describe, it, expect } from "vitest";
import { calculateAbsoluteHumidityGm3 } from "../src/services/psychrometrics";

describe("psychrometrics", () => {
  it("absolute humidity increases when temperature increases (RH fixed)", () => {
    const ah20 = calculateAbsoluteHumidityGm3({ temperatureC: 20, relativeHumidityPct: 50 });
    const ah30 = calculateAbsoluteHumidityGm3({ temperatureC: 30, relativeHumidityPct: 50 });

    expect(ah30).toBeGreaterThan(ah20);
  });

  it("absolute humidity increases when RH increases (temp fixed)", () => {
    const ah50 = calculateAbsoluteHumidityGm3({ temperatureC: 25, relativeHumidityPct: 50 });
    const ah80 = calculateAbsoluteHumidityGm3({ temperatureC: 25, relativeHumidityPct: 80 });

    expect(ah80).toBeGreaterThan(ah50);
  });
});
