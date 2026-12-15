import type { Stage, Suggestion } from './engine/types'
import { fmtWeight } from './units'

const STAGE_LABELS: Record<Stage, string> = {
  CALIBRATION: 'calibration',
  NOVICE: 'novice',
  EARLY_INT: 'early-intermediate',
}

export const stageLabel = (stage: Stage): string => STAGE_LABELS[stage]

/** The headline target, e.g. "90 lb × 9", or the rep aim alone when the lifter must choose the weight. */
export function fmtTarget(s: Pick<Suggestion, 'weight' | 'unit' | 'reps'>): string {
  return s.weight === null ? `pick a weight, ${s.reps} reps` : `${fmtWeight(s.weight, s.unit)} × ${s.reps}`
}
