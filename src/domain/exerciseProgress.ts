import type { Exercise, SetResult } from './types'
import { setVolume } from './session'

export type ProgressMetric = 'weight' | 'reps' | 'seconds' | 'volume'

// The first available metric is also the default when the exercise changes.
export function progressMetrics(exercise:Exercise):ProgressMetric[] {
  if(exercise.measurementType==='seconds')return ['seconds']
  if(exercise.equipment==='bodyweight')return ['reps']
  return ['weight','reps','volume']
}

export function progressValue(exercise:Exercise,metric:ProgressMetric,results:SetResult[]):number|null {
  if(!progressMetrics(exercise).includes(metric))return null
  const sets=results.filter(r=>r.exerciseId===exercise.id&&r.completed&&!r.skipped&&!r.isWarmup)
  if(!sets.length)return null
  if(metric==='volume')return sets.reduce((sum,r)=>sum+setVolume(r,exercise.id),0)
  return Math.max(...sets.map(r=>metric==='weight'?r.weight:metric==='seconds'?r.duration:exercise.unilateral?Math.min(r.actualReps,r.actualRepsRight??0):r.actualReps))
}
