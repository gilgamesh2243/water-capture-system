import { floridaSummerDay, arizonaHighDesertDay, simulateDailyProfile, deratingFactorPct } from "./daily-profiles";
import { captureSystems } from "./capture-system-profiles";
import { formatNumber } from "./format-estimate";

type SuitabilityScore = {
  profileName: string;
  captureSystemId: string;
  captureSystemName: string;
  technology: string;
  totalCapturedLiters: number;
  averageLitersPerKwh?: number;
  totalEnergyKwh?: number;
  operatingWarningHours: number;
  environmentalCautionHours: number;
  volumeScore: number;
  efficiencyScore: number;
  reliabilityScore: number;
  energyScore: number;
  averagePerformanceMultiplier?: number;
  totalScore: number;
  recommendation: "strong" | "balanced" | "conditional" | "poor";
  notes: string[];
};

function clamp0to100(v: number) {
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(100, v));
}

function getOperationalWarnings(warnings: string[] | undefined) {
  if (!warnings || warnings.length === 0) return [];
  return warnings.filter(
    (w) => w !== "PRESSURE_ASSUMED" && w !== "DEW_POINT_ESTIMATED"
  );
}

function getBlockingOperationalWarnings(warnings: string[] | undefined) {
  const ops = getOperationalWarnings(warnings);
  return ops.filter(
    (w) =>
      w === "OUTSIDE_OPERATING_HUMIDITY" ||
      w === "OUTSIDE_OPERATING_TEMPERATURE" ||
      w === "ENERGY_PROFILE_MISSING"
  );
}

function getEnvironmentalCautions(warnings: string[] | undefined) {
  const ops = getOperationalWarnings(warnings);
  return ops.filter((w) => w === "LOW_HUMIDITY");
}

function simulateSystemOnDailyProfile(input: {
  profile: typeof floridaSummerDay;
  captureSystem: typeof captureSystems[number];
  deratingFactorPct?: number;
}) {
  const result = simulateDailyProfile(input.profile, input.captureSystem, input.deratingFactorPct ?? deratingFactorPct);
  const operatingWarningHours = result.hourlyResults.filter((h) => getBlockingOperationalWarnings(h.warnings).length > 0).length;
  const environmentalCautionHours = result.hourlyResults.filter((h) => getEnvironmentalCautions(h.warnings).length > 0).length;
  const averagePerformanceMultiplier = (result as any).averagePerformanceMultiplier ?? 1;

  return {
    captureSystem: input.captureSystem,
    totalCapturedLiters: result.totalCapturedLiters,
    averageLitersPerKwh: result.averageLitersPerKwh,
    totalEnergyKwh: result.totalEnergyKwh,
    operatingWarningHours,
    environmentalCautionHours,
    averagePerformanceMultiplier,
  };
}

function scoreSystemsForProfile(profile: typeof floridaSummerDay) {
  const sims = captureSystems.map((cs) => simulateSystemOnDailyProfile({ profile, captureSystem: cs }));

  const maxTotalCapturedLiters = sims.reduce((m, s) => Math.max(m, s.totalCapturedLiters), 0);
  const maxAverageLitersPerKwh = sims.reduce((m, s) => Math.max(m, s.averageLitersPerKwh ?? 0), 0);
  const energies = sims.map((s) => s.totalEnergyKwh).filter((v): v is number => v != null && Number.isFinite(v) && v > 0);
  const minTotalEnergyKwh = energies.length > 0 ? Math.min(...energies) : 0;

  const scored: SuitabilityScore[] = sims.map((s) => {
    const volumeScore = clamp0to100((s.totalCapturedLiters / (maxTotalCapturedLiters || 1)) * 100);
    const efficiencyScore = clamp0to100(
      s.averageLitersPerKwh != null && maxAverageLitersPerKwh > 0 ? (s.averageLitersPerKwh / maxAverageLitersPerKwh) * 100 : 0
    );
    const blockingPenalty = (s.operatingWarningHours / 24) * 100;
    const cautionPenalty = (s.environmentalCautionHours / 24) * 35;
    const reliabilityScore = clamp0to100(100 - blockingPenalty - cautionPenalty);
    const energyScore = clamp0to100(
      s.totalEnergyKwh != null && minTotalEnergyKwh > 0 ? (minTotalEnergyKwh / s.totalEnergyKwh) * 100 : 0
    );

    const totalScore =
      volumeScore * 0.35 + efficiencyScore * 0.3 + reliabilityScore * 0.2 + energyScore * 0.15;

    let recommendation: SuitabilityScore["recommendation"] = "poor";
    if (totalScore >= 85) recommendation = "strong";
    else if (totalScore >= 70) recommendation = "balanced";
    else if (totalScore >= 50) recommendation = "conditional";

    const notes: string[] = [];
    if (volumeScore >= 90) notes.push("highest or near-highest daily production");
    if (efficiencyScore >= 90) notes.push("highest or near-highest water per kWh");
    if (s.operatingWarningHours >= 6) notes.push("frequent blocking operating-limit warnings");
    if (s.environmentalCautionHours >= 6) notes.push("frequent low-humidity caution hours");
    if (energyScore >= 90) notes.push("lowest or near-lowest energy demand");
    if (s.totalCapturedLiters < 25) notes.push("low daily production for meaningful standalone supply");
    if ((s.averageLitersPerKwh ?? 0) < 2) notes.push("weak energy efficiency for off-grid operation");
    const avgMult = (s as any).averagePerformanceMultiplier ?? 1;
    if (avgMult >= 0.95) notes.push("strong climate fit for declared performance curve");
    if (avgMult < 0.65) notes.push("performance curve heavily derated in this climate");

    return {
      profileName: profile.name,
      captureSystemId: s.captureSystem.id,
      captureSystemName: s.captureSystem.name,
      technology: s.captureSystem.technology,
      totalCapturedLiters: s.totalCapturedLiters,
      averageLitersPerKwh: s.averageLitersPerKwh,
      totalEnergyKwh: s.totalEnergyKwh,
      operatingWarningHours: s.operatingWarningHours,
      environmentalCautionHours: (s as any).environmentalCautionHours ?? 0,
      averagePerformanceMultiplier: (s as any).averagePerformanceMultiplier ?? 1,
      volumeScore,
      efficiencyScore,
      reliabilityScore,
      energyScore,
      totalScore,
      recommendation,
      notes,
    };
  });

  const sorted = scored.sort((a, b) => b.totalScore - a.totalScore);
  return sorted;
}

function printProfileScores(profile: typeof floridaSummerDay) {
  const scored = scoreSystemsForProfile(profile);

  console.log(`\nProfile: ${profile.name}\n`);
  console.log("Suitability ranking");
  console.log(
    "System                    Tech          Score  Rating       L/day   L/kWh   kWh/day   Avg Mult  Block hrs  Caution hrs"
  );
  console.log("---------------------------------------------------------------------------------------------------------------");

  for (const s of scored) {
    const line = [
      s.captureSystemName.padEnd(25),
      String(s.technology).padEnd(13),
      formatNumber(Number(s.totalScore.toFixed(1)), 1).padStart(6),
      s.recommendation.padStart(11),
      formatNumber(s.totalCapturedLiters, 2).padStart(8),
      formatNumber(s.averageLitersPerKwh, 2).padStart(8),
      formatNumber(s.totalEnergyKwh, 2).padStart(9),
      formatNumber((s as any).averagePerformanceMultiplier ?? 1, 2).padStart(9),
      String(s.operatingWarningHours).padStart(10),
      String(s.environmentalCautionHours).padStart(12),
    ].join(" ");
    console.log(line);
  }

  const top = scored[0];
  console.log(`\nRecommended system: ${top.captureSystemName}`);
  console.log("Reason:");
  for (const n of top.notes) {
    console.log(`- ${n}`);
  }
}

function main() {
  printProfileScores(floridaSummerDay);
  printProfileScores(arizonaHighDesertDay);
}

main();
