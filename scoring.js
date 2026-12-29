const clamp01 = (v) => Math.max(0, Math.min(1, v));

/**
 * Calculates a level completion score (0–1000) and awards 1–3 stars.
 */
export function calculateLevelScore({
  rotorAlignment = 1,
  valveEfficiency = 1,
  completionTime = 60,
  parTime = 90,
  obstacleHits = 0,
  windStability = 1,
  remainingEnergy = 100,
} = {}) {
  const rotorPts = Math.round(clamp01(rotorAlignment) * 200);
  const valvePts = Math.round(clamp01(valveEfficiency) * 180);

  const speedRatio = completionTime <= parTime ? 1 : Math.max(0.25, parTime / completionTime);
  const speedPts = Math.round(clamp01(speedRatio) * 170);

  const avoidancePts = Math.max(0, 150 - Math.max(0, obstacleHits) * 35);

  const stabilityPts = Math.round(clamp01(windStability) * 150);
  const energyPts = Math.round(clamp01(remainingEnergy / 100) * 150);

  const totalScore = rotorPts + valvePts + speedPts + avoidancePts + stabilityPts + energyPts;

  let stars = 1;
  if (totalScore >= 820) stars = 3;
  else if (totalScore >= 580) stars = 2;

  return {
    totalScore,
    stars,
    breakdown: {
      rotorAlignment: rotorPts,
      valveEfficiency: valvePts,
      completionSpeed: speedPts,
      obstacleAvoidance: avoidancePts,
      windStability: stabilityPts,
      remainingEnergy: energyPts,
    },
  };
}
