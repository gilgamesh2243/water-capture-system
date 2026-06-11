import { floridaSummerDay, arizonaHighDesertDay, simulateDailyProfile } from "./daily-profiles";
import { captureSystems } from "./capture-system-profiles";
import { formatNumber } from "./format-estimate";

type RecommendationGoal =
  | "balanced"
  | "maximize_water"
  | "maximize_efficiency"
  | "minimize_energy"
  | "avoid_blocking_warnings";

type RecommendationInputResult = {
  profileName: string;
  captureSystemId: string;
  captureSystemName: string;
  technology: string;
  totalCapturedLiters: number;
  averageLitersPerKwh?: number;
  totalEnergyKwh?: number;
  averagePerformanceMultiplier: number;
  blockingWarningHours: number;
  cautionHours: number;
};

function getOperationalWarnings(warnings: string[] | undefined) {
  if (!warnings || warnings.length === 0) return [];
  return warnings.filter((w) => w !== "PRESSURE_ASSUMED" && w !== "DEW_POINT_ESTIMATED");
}

function getBlockingOperationalWarnings(warnings: string[] | undefined) {
  const ops = getOperationalWarnings(warnings);
  return ops.filter(
    (w) => w === "OUTSIDE_OPERATING_HUMIDITY" || w === "OUTSIDE_OPERATING_TEMPERATURE" || w === "ENERGY_PROFILE_MISSING"
  );
}

function getEnvironmentalCautions(warnings: string[] | undefined) {
  const ops = getOperationalWarnings(warnings);
  return ops.filter((w) => w === "LOW_HUMIDITY");
}

function evaluateForProfile(profile: typeof floridaSummerDay | typeof arizonaHighDesertDay) {
  const results: RecommendationInputResult[] = captureSystems.map((sys) => {
    const sim = simulateDailyProfile(profile, sys);
    const blockingWarningHours = sim.hourlyResults.reduce((c, h) => c + (getBlockingOperationalWarnings(h.warnings).length > 0 ? 1 : 0), 0);
    const cautionHours = sim.hourlyResults.reduce((c, h) => c + (getEnvironmentalCautions(h.warnings).length > 0 ? 1 : 0), 0);
    return {
      profileName: profile.name,
      captureSystemId: sys.id,
      captureSystemName: sys.name,
      technology: sys.technology,
      totalCapturedLiters: sim.totalCapturedLiters,
      averageLitersPerKwh: sim.averageLitersPerKwh,
      totalEnergyKwh: sim.totalEnergyKwh,
      averagePerformanceMultiplier: (sim as any).averagePerformanceMultiplier ?? 1,
      blockingWarningHours,
      cautionHours,
    };
  });

  return results;
}

function chooseForGoal(results: RecommendationInputResult[], goal: RecommendationGoal) {
  const safeNum = (v?: number) => (v == null || !Number.isFinite(v) ? 0 : v);

  if (goal === "maximize_water") {
    return [...results].sort((a, b) => {
      if (b.totalCapturedLiters !== a.totalCapturedLiters) return b.totalCapturedLiters - a.totalCapturedLiters;
      const aLpk = safeNum(a.averageLitersPerKwh);
      const bLpk = safeNum(b.averageLitersPerKwh);
      if (bLpk !== aLpk) return bLpk - aLpk;
      if (a.blockingWarningHours !== b.blockingWarningHours) return a.blockingWarningHours - b.blockingWarningHours;
      const aEnergy = a.totalEnergyKwh ?? Number.POSITIVE_INFINITY;
      const bEnergy = b.totalEnergyKwh ?? Number.POSITIVE_INFINITY;
      return aEnergy - bEnergy;
    })[0];
  }

  if (goal === "maximize_efficiency") {
    return [...results].sort((a, b) => {
      const aLpk = safeNum(a.averageLitersPerKwh);
      const bLpk = safeNum(b.averageLitersPerKwh);
      if (bLpk !== aLpk) return bLpk - aLpk;
      if (b.totalCapturedLiters !== a.totalCapturedLiters) return b.totalCapturedLiters - a.totalCapturedLiters;
      if (a.blockingWarningHours !== b.blockingWarningHours) return a.blockingWarningHours - b.blockingWarningHours;
      const aEnergy = a.totalEnergyKwh ?? Number.POSITIVE_INFINITY;
      const bEnergy = b.totalEnergyKwh ?? Number.POSITIVE_INFINITY;
      return aEnergy - bEnergy;
    })[0];
  }

  if (goal === "minimize_energy") {
    return [...results].sort((a, b) => {
      const aEnergy = a.totalEnergyKwh ?? Number.POSITIVE_INFINITY;
      const bEnergy = b.totalEnergyKwh ?? Number.POSITIVE_INFINITY;
      if (aEnergy !== bEnergy) return aEnergy - bEnergy;
      const aLpk = safeNum(a.averageLitersPerKwh);
      const bLpk = safeNum(b.averageLitersPerKwh);
      if (bLpk !== aLpk) return bLpk - aLpk;
      if (b.totalCapturedLiters !== a.totalCapturedLiters) return b.totalCapturedLiters - a.totalCapturedLiters;
      return a.blockingWarningHours - b.blockingWarningHours;
    })[0];
  }

  if (goal === "avoid_blocking_warnings") {
    return [...results].sort((a, b) => {
      if (a.blockingWarningHours !== b.blockingWarningHours) return a.blockingWarningHours - b.blockingWarningHours;
      if (b.totalCapturedLiters !== a.totalCapturedLiters) return b.totalCapturedLiters - a.totalCapturedLiters;
      const aLpk = safeNum(a.averageLitersPerKwh);
      const bLpk = safeNum(b.averageLitersPerKwh);
      if (bLpk !== aLpk) return bLpk - aLpk;
      const aEnergy = a.totalEnergyKwh ?? Number.POSITIVE_INFINITY;
      const bEnergy = b.totalEnergyKwh ?? Number.POSITIVE_INFINITY;
      return aEnergy - bEnergy;
    })[0];
  }

  // balanced: compute weighted score similar to scoring example
  const maxVolume = Math.max(...results.map((r) => r.totalCapturedLiters));
  const maxLpk = Math.max(...results.map((r) => safeNum(r.averageLitersPerKwh)));
  const energies = results.map((r) => r.totalEnergyKwh).filter((v): v is number => v != null && Number.isFinite(v) && v > 0);
  const minEnergy = energies.length > 0 ? Math.min(...energies) : 0;

  function clamp(v: number) {
    if (!Number.isFinite(v)) return 0;
    return Math.max(0, Math.min(100, v));
  }

  const scored = results.map((r) => {
    const volumeScore = clamp((r.totalCapturedLiters / (maxVolume || 1)) * 100);
    const efficiencyScore = clamp((safeNum(r.averageLitersPerKwh) / (maxLpk || 1)) * 100);
    const blockingPenalty = (r.blockingWarningHours / 24) * 100;
    const cautionPenalty = (r.cautionHours / 24) * 35;
    const reliabilityScore = clamp(100 - blockingPenalty - cautionPenalty);
    const energyScore = clamp(r.totalEnergyKwh != null && minEnergy > 0 ? (minEnergy / r.totalEnergyKwh) * 100 : 0);
    const total = volumeScore * 0.35 + efficiencyScore * 0.3 + reliabilityScore * 0.2 + energyScore * 0.15;
    return { r, total };
  });

  scored.sort((a, b) => b.total - a.total);
  return scored[0].r;
}

function printRecommendationsForProfile(profile: typeof floridaSummerDay | typeof arizonaHighDesertDay) {
  const results = evaluateForProfile(profile);

  const goals: RecommendationGoal[] = [
    "balanced",
    "maximize_water",
    "maximize_efficiency",
    "minimize_energy",
    "avoid_blocking_warnings",
  ];

  console.log(`\nProfile: ${profile.name}\n`);
  console.log("Goal-specific recommendations");
  console.log(
    "Goal                    Recommended system        Tech          L/day   L/kWh   kWh/day   Avg Mult  Block hrs  Caution hrs"
  );
  console.log("--------------------------------------------------------------------------------------------------------------------------");

  for (const g of goals) {
    const pick = chooseForGoal(results, g);
    console.log(
      `${g.padEnd(24)} ${pick.captureSystemName.padEnd(25)} ${String(pick.technology).padEnd(13)} ${formatNumber(pick.totalCapturedLiters,2).padStart(7)} ${formatNumber(pick.averageLitersPerKwh,2).padStart(8)} ${formatNumber(pick.totalEnergyKwh,2).padStart(9)} ${formatNumber(pick.averagePerformanceMultiplier,2).padStart(9)} ${String(pick.blockingWarningHours).padStart(10)} ${String(pick.cautionHours).padStart(12)}`
    );
  }

  console.log("\nInterpretation:");
  const b = chooseForGoal(results, "balanced");
  const m = chooseForGoal(results, "maximize_water");
  const e = chooseForGoal(results, "maximize_efficiency");
  const n = chooseForGoal(results, "minimize_energy");
  const a = chooseForGoal(results, "avoid_blocking_warnings");

  console.log(`- Balanced recommendation: ${b.captureSystemName}`);
  console.log(`- Maximize water: ${m.captureSystemName}`);
  console.log(`- Maximize efficiency: ${e.captureSystemName}`);
  console.log(`- Minimize energy: ${n.captureSystemName}`);
  console.log(`- Avoid blocking warnings: ${a.captureSystemName}`);
}

function main() {
  printRecommendationsForProfile(floridaSummerDay);
  printRecommendationsForProfile(arizonaHighDesertDay);
}

main();
