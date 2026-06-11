import type { CaptureArea } from "../domain/area";
import { floridaSummerDay, arizonaHighDesertDay, simulateDailyProfile } from "./daily-profiles";
import { formatNumber } from "./format-estimate";

// Run simulations
const profiles = [floridaSummerDay, arizonaHighDesertDay];

for (const p of profiles) {
  try {
    const res = simulateDailyProfile(p);
    console.log("");
    console.log(`Profile: ${p.name}`);
    if (p.description) console.log(p.description);
    console.log(`Total captured liters/day: ${formatNumber(res.totalCapturedLiters, 2)}`);
    console.log(`Average liters/hour: ${formatNumber(res.averageLitersPerHour, 2)}`);
    console.log(`Average liters/kWh: ${formatNumber(res.averageLitersPerKwh, 2)}`);
    console.log("");
  } catch (err) {
    console.error(`Error simulating profile ${p.name}:`, err instanceof Error ? err.message : String(err));
  }
}

