export function calculateAbsoluteHumidityGm3(input: {
  temperatureC: number;
  relativeHumidityPct: number;
}): number {
  const { temperatureC, relativeHumidityPct } = input;

  const saturationVaporPressureHpa =
    6.112 * Math.exp((17.67 * temperatureC) / (temperatureC + 243.5));

  const actualVaporPressureHpa =
    saturationVaporPressureHpa * (relativeHumidityPct / 100);

  const absoluteHumidityGm3 =
    (2.1674 * actualVaporPressureHpa * 100) / (273.15 + temperatureC);

  return absoluteHumidityGm3;
}

export function calculateDewPointC(input: {
  temperatureC: number;
  relativeHumidityPct: number;
}): number {
  const { temperatureC, relativeHumidityPct } = input;

  const a = 17.27;
  const b = 237.7;

  const alpha =
    (a * temperatureC) / (b + temperatureC) + Math.log(relativeHumidityPct / 100);

  return (b * alpha) / (a - alpha);
}
