// One line saying what a round scored and what made up the points.
import type { RevealInfo } from "../RoundResult";

export function describePoints({ pointsEarned, breakdown }: RevealInfo): string {
  if (pointsEarned === 0) return "No points";
  const total = `${pointsEarned.toLocaleString()} points`;
  if (!breakdown) return total;
  const { makePoints, modelPoints, yearBonus, timeBonus, modeMultiplier, proBonus, dailyDiscoveryBonus } = breakdown;
  const parts = [
    makePoints > 0 && "make",
    modelPoints > 0 && "model",
    !!yearBonus && `year +${yearBonus}`,
    timeBonus > 0 && `speed +${timeBonus}`,
    modeMultiplier > 1 && `×${modeMultiplier.toFixed(1)}`,
    proBonus > 0 && `rare find +${proBonus}`,
    !!dailyDiscoveryBonus && `daily discovery +${dailyDiscoveryBonus.toLocaleString()}`,
  ].filter(Boolean);
  return parts.length > 0 ? `${total}: ${parts.join(", ")}` : total;
}
