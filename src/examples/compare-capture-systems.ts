import { floridaSummerDay, arizonaHighDesertDay, simulateDailyProfile } from "./daily-profiles";
import { captureSystems } from "./capture-system-profiles";
import { formatNumber } from "./format-estimate";

type CaptureSystemDailyResult = {
  profileName: string;
  captureSystemId: string;
  captureSystemName: string;
  technology: string;
  totalCapturedLiters: number;
  totalEnergyKwh?: number;
  averageLitersPerKwh?: number;
  averagePerformanceMultiplier?: number;
  averageLitersPerHour: number;
  operatingWarningHours: number;
  bestHour: number;
  bestHourLiters: number;
  worstHour: number;
  worstHourLiters: number;
};

function getOperationalWarnings(warnings: string[]): string[] {
  return warnings.filter(
    (warning) =>
      warning !== "PRESSURE_ASSUMED" &&
      warning !== "DEW_POINT_ESTIMATED"
  );
}

function evaluateSystemsForProfile(profile: typeof floridaSummerDay | typeof arizonaHighDesertDay) {
  const results: CaptureSystemDailyResult[] = captureSystems.map((sys) => {
    const sim = simulateDailyProfile(profile, sys);

    const operatingWarningHours = sim.hourlyResults.reduce((c, h) => {
      const ops = getOperationalWarnings(h.warnings);
      return c + (ops.length > 0 ? 1 : 0);
    }, 0);

    const totalEnergyKwh = sim.totalEnergyKwh;

    const avgLpk = sim.averageLitersPerKwh;

    const best = sim.bestHour;
    const worst = sim.worstHour;

    return {
      profileName: profile.name,
      captureSystemId: sys.id,
      captureSystemName: sys.name,
      technology: sys.technology,
      totalCapturedLiters: sim.totalCapturedLiters,
      totalEnergyKwh,
      averageLitersPerKwh: avgLpk,
      averagePerformanceMultiplier: (sim as any).averagePerformanceMultiplier ?? 1,
      averageLitersPerHour: sim.averageLitersPerHour,
      operatingWarningHours,
      bestHour: best?.condition.hour ?? -1,
      bestHourLiters: best?.estimatedCapturedWaterLiters ?? 0,
      worstHour: worst?.condition.hour ?? -1,
      worstHourLiters: worst?.estimatedCapturedWaterLiters ?? 0,
    };
  });

  return results;
}

function printByTotal(results: CaptureSystemDailyResult[]) {
  console.log("\nSorted by total captured liters (desc)");
  console.log("System  Technology  Total L/day  Avg L/hour  Energy kWh  Avg L/kWh  Avg Mult  Warning hrs  Best hr  Worst hr");
  console.log("---------------------------------------------------------------------------------------------------------------");

  for (const r of results) {
    console.log(`${r.captureSystemName.padEnd(24)} ${String(r.technology).padEnd(11)} ${formatNumber(r.totalCapturedLiters,2).padStart(11)} ${formatNumber(r.averageLitersPerHour,2).padStart(12)} ${formatNumber(r.totalEnergyKwh,2).padStart(11)} ${formatNumber(r.averageLitersPerKwh,2).padStart(10)} ${formatNumber(r.averagePerformanceMultiplier,2).padStart(9)} ${String(r.operatingWarningHours).padStart(11)} ${String(r.bestHour).padStart(8)} ${String(r.worstHour).padStart(9)}`);
  }
}

function printByLpk(results: CaptureSystemDailyResult[]) {
  console.log("\nSorted by average L/kWh (desc)");
  console.log("System  Technology  Avg L/kWh  Total L/day  Energy kWh  Avg Mult  Warning hrs");
  console.log("-----------------------------------------------------------------------------" );

  for (const r of results) {
    console.log(`${r.captureSystemName.padEnd(24)} ${String(r.technology).padEnd(11)} ${formatNumber(r.averageLitersPerKwh,2).padStart(10)} ${formatNumber(r.totalCapturedLiters,2).padStart(13)} ${formatNumber(r.totalEnergyKwh,2).padStart(11)} ${formatNumber(r.averagePerformanceMultiplier,2).padStart(9)} ${String(r.operatingWarningHours).padStart(11)}`);
  }
}

const profiles = [floridaSummerDay, arizonaHighDesertDay];

for (const p of profiles) {
  console.log(`\nProfile: ${p.name}`);
  const res = evaluateSystemsForProfile(p);

  const byTotal = [...res].sort((a,b) => b.totalCapturedLiters - a.totalCapturedLiters);
  printByTotal(byTotal);

  const byLpk = [...res].sort((a,b) => (b.averageLitersPerKwh ?? 0) - (a.averageLitersPerKwh ?? 0));
  printByLpk(byLpk);
}
