import { floridaSummerDay, arizonaHighDesertDay, simulateDailyProfile } from "./daily-profiles";
import { formatNumber } from "./format-estimate";

type OperatingWindowPolicy = {
  name: string;
  minLitersPerHour?: number;
  minLitersPerKwh?: number;
  excludeWarnings?: string[];
};

type OperatingWindowHour = {
  hour: number;
  shouldRun: boolean;
  reason: string;
  temperatureC: number;
  relativeHumidityPct: number;
  absoluteHumidityGm3: number;
  estimatedCapturedWaterLiters: number;
  litersPerKwh?: number;
  warnings: string[];
};

type OperatingWindowResult = {
  profileName: string;
  policyName: string;
  selectedHours: OperatingWindowHour[];
  skippedHours: OperatingWindowHour[];
  totalCapturedLiters: number;
  totalEnergyKwh?: number;
  averageLitersPerKwh?: number;
};

const policies: OperatingWindowPolicy[] = [
  { name: "Run all hours" },
  { name: "Skip poor humidity hours", excludeWarnings: ["OUTSIDE_OPERATING_HUMIDITY"] },
  { name: "Minimum 1.25 L/hour", minLitersPerHour: 1.25 },
  { name: "Minimum 2.00 L/kWh", minLitersPerKwh: 2.0 },
  { name: "Strict efficiency window", minLitersPerHour: 1.25, minLitersPerKwh: 2.0, excludeWarnings: ["OUTSIDE_OPERATING_HUMIDITY"] },
];

function getOperationalWarnings(warnings: string[]): string[] {
  return warnings.filter(
    (w) => w !== "PRESSURE_ASSUMED" && w !== "DEW_POINT_ESTIMATED"
  );
}

function evaluatePolicyForProfile(profile: typeof floridaSummerDay | typeof arizonaHighDesertDay, policy: OperatingWindowPolicy): OperatingWindowResult {
  const sim = simulateDailyProfile(profile);

  const selected: OperatingWindowHour[] = [];
  const skipped: OperatingWindowHour[] = [];

  for (const hr of sim.hourlyResults) {
    const opWarnings = getOperationalWarnings(hr.warnings);

    let shouldRun = true;
    const reasons: string[] = [];

    if (policy.excludeWarnings && policy.excludeWarnings.some((ew) => hr.warnings.includes(ew))) {
      shouldRun = false;
      reasons.push(`excluded warning: ${policy.excludeWarnings.join(",")}`);
    }

    if (policy.minLitersPerHour != null && hr.estimatedCapturedWaterLiters < policy.minLitersPerHour) {
      shouldRun = false;
      reasons.push(`below min L/h ${policy.minLitersPerHour}`);
    }

    if (policy.minLitersPerKwh != null) {
      const lpk = hr.litersPerKwh ?? -Infinity;
      if (lpk === -Infinity || lpk < policy.minLitersPerKwh) {
        shouldRun = false;
        reasons.push(`below min L/kWh ${policy.minLitersPerKwh}`);
      }
    }

    const hourEntry: OperatingWindowHour = {
      hour: hr.condition.hour,
      shouldRun,
      reason: reasons.join("; ") || (shouldRun ? "meets policy" : "filtered"),
      temperatureC: hr.condition.temperatureC,
      relativeHumidityPct: hr.condition.relativeHumidityPct,
      absoluteHumidityGm3: hr.absoluteHumidityGm3,
      estimatedCapturedWaterLiters: hr.estimatedCapturedWaterLiters,
      litersPerKwh: hr.litersPerKwh,
      warnings: opWarnings,
    };

    if (shouldRun) selected.push(hourEntry); else skipped.push(hourEntry);
  }

  const totalCapturedLiters = selected.reduce((s, h) => s + h.estimatedCapturedWaterLiters, 0);

  const totalEnergyKwh = selected.reduce((s, h) => {
    if (h.litersPerKwh != null && h.litersPerKwh > 0) {
      const wh = (h.estimatedCapturedWaterLiters / h.litersPerKwh) * 1000;
      return s + wh / 1000;
    }
    return s;
  }, 0) || undefined;

  const avgLpk = totalEnergyKwh && totalEnergyKwh > 0 ? totalCapturedLiters / totalEnergyKwh : undefined;

  return {
    profileName: profile.name,
    policyName: policy.name,
    selectedHours: selected,
    skippedHours: skipped,
    totalCapturedLiters,
    totalEnergyKwh,
    averageLitersPerKwh: avgLpk,
  };
}

function printOperatingWindowResult(res: OperatingWindowResult) {
  console.log("");
  console.log(`Profile: ${res.profileName}`);
  console.log(`Policy: ${res.policyName}`);
  console.log(`Selected hours: ${res.selectedHours.map((h) => h.hour).join(", ")}`);
  console.log(`Skipped hours: ${res.skippedHours.map((h) => h.hour).join(", ")}`);
  console.log(`Captured liters: ${formatNumber(res.totalCapturedLiters, 2)}`);
  console.log(`Energy kWh: ${formatNumber(res.totalEnergyKwh, 2)}`);
  console.log(`Average L/kWh: ${formatNumber(res.averageLitersPerKwh, 2)}`);

  console.log("");
  console.log("Hour  Run  Captured L  L/kWh  Abs g/m³  Warnings  Reason");
  console.log("---------------------------------------------------------------");

  const rows = [...res.selectedHours, ...res.skippedHours].sort((a, b) => a.hour - b.hour);
  for (const r of rows) {
    console.log(`${String(r.hour).padStart(2)}    ${r.shouldRun ? "Y" : "N"}    ${formatNumber(r.estimatedCapturedWaterLiters, 2).padStart(9)}  ${formatNumber(r.litersPerKwh, 2).padStart(6)}  ${formatNumber(r.absoluteHumidityGm3, 2).padStart(8)}  ${ (r.warnings.length>0? r.warnings.join(', '): '-') }  ${r.reason}`);
  }
}

const profiles = [floridaSummerDay, arizonaHighDesertDay];

for (const p of profiles) {
  for (const policy of policies) {
    const res = evaluatePolicyForProfile(p, policy);
    printOperatingWindowResult(res);
  }
}
