/** Elektrik maliyeti: güç (W) × süre (saat) × tarife (para birimi / kWh). */
export function electricityCost(powerW: number, hours: number, tariffPerKwh: number): number {
  if (powerW <= 0 || hours <= 0 || tariffPerKwh <= 0) return 0;
  return (powerW / 1000) * hours * tariffPerKwh;
}
