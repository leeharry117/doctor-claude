import { z } from 'zod';
import { GRACEInputSchema } from '../schemas.js';
import type { ScoreResult } from '../types.js';
import { getRiskGuidance } from '../utils.js';

// In-hospital mortality nomogram, total 1-372: Granger CB et al., Arch Intern Med 2003;163(19):2345-2353.
// Other published GRACE tables use different points or predict 6-month death, so don't mix rows between them.
const AGE_POINTS = [
  { below: 30, points: 0 },
  { below: 40, points: 8 },
  { below: 50, points: 25 },
  { below: 60, points: 41 },
  { below: 70, points: 58 },
  { below: 80, points: 75 },
  { below: 90, points: 91 },
  { below: Infinity, points: 100 },
];

const HEART_RATE_POINTS = [
  { below: 50, points: 0 },
  { below: 70, points: 3 },
  { below: 90, points: 9 },
  { below: 110, points: 15 },
  { below: 150, points: 24 },
  { below: 200, points: 38 },
  { below: Infinity, points: 46 },
];

const SYSTOLIC_BP_POINTS = [
  { below: 80, points: 58 },
  { below: 100, points: 53 },
  { below: 120, points: 43 },
  { below: 140, points: 34 },
  { below: 160, points: 24 },
  { below: 200, points: 10 },
  { below: Infinity, points: 0 },
];

const CREATININE_POINTS = [
  { below: 0.4, points: 1 },
  { below: 0.8, points: 4 },
  { below: 1.2, points: 7 },
  { below: 1.6, points: 10 },
  { below: 2, points: 13 },
  { below: 4, points: 21 },
  { below: Infinity, points: 28 },
];

const KILLIP_CLASS_POINTS = [0, 20, 39, 59];

function getPointsFromRange(value: number, ranges: { below: number; points: number }[]): number {
  for (const range of ranges) {
    if (value < range.below) {
      return range.points;
    }
  }
  return ranges[ranges.length - 1].points;
}

export function calculateGRACE(inputs: z.infer<typeof GRACEInputSchema>): ScoreResult {
  let score = 0;
  const details: string[] = [];

  const agePoints = getPointsFromRange(inputs.age, AGE_POINTS);
  score += agePoints;
  details.push(`Age ${inputs.age} years: +${agePoints}`);

  const hrPoints = getPointsFromRange(inputs.heartRate, HEART_RATE_POINTS);
  score += hrPoints;
  details.push(`Heart rate ${inputs.heartRate} bpm: +${hrPoints}`);

  const bpPoints = getPointsFromRange(inputs.systolicBloodPressure, SYSTOLIC_BP_POINTS);
  score += bpPoints;
  details.push(`Systolic BP ${inputs.systolicBloodPressure} mmHg: +${bpPoints}`);

  const creatPoints = getPointsFromRange(inputs.creatinine, CREATININE_POINTS);
  score += creatPoints;
  details.push(`Creatinine ${inputs.creatinine.toFixed(2)} mg/dL: +${creatPoints}`);

  const killipPoints = KILLIP_CLASS_POINTS[inputs.killipClass - 1];
  score += killipPoints;
  details.push(`Killip class ${inputs.killipClass}: +${killipPoints}`);

  if (inputs.cardiacArrest) {
    score += 39;
    details.push('Cardiac arrest at admission: +39');
  }

  if (inputs.stDeviation) {
    score += 28;
    details.push('ST-segment deviation: +28');
  }

  if (inputs.elevatedCardiacMarkers) {
    score += 14;
    details.push('Elevated cardiac biomarkers: +14');
  }

  const { riskCategory, interpretation, recommendation } = getRiskGuidance('grace', score);

  return {
    score,
    maxScore: 372,
    interpretation,
    recommendation,
    riskCategory,
    details: details.join('\n'),
  };
}
