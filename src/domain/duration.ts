import type { WorkoutTemplate } from './types'
import { exerciseById } from '../data/exercises'
import { periodSets } from './progression'

// Estimate includes the same rests and barbell warm-up sets as the session engine.
// Repetition tempo and time spent changing weights are estimates, not timers.
export function workoutTiming(template: WorkoutTemplate, week = 2) {
  let workSeconds = 0, restSeconds = 0, transitionSeconds = 0
  let warmupSeconds = 6 * 60
  template.exercises.forEach((plan, index) => {
    const exercise = exerciseById[plan.exerciseId]!
    const sets = periodSets(plan.sets, week)
    const averageReps = (plan.minReps + plan.maxReps) / 2
    const oneSetSeconds = exercise.measurementType === 'seconds'
      ? averageReps
      : averageReps * 4 * (exercise.unilateral ? 2 : 1)
    workSeconds += sets * oneSetSeconds
    restSeconds += (sets - (index === template.exercises.length - 1 ? 1 : 0)) * plan.restSeconds
    transitionSeconds += 90
    if (exercise.equipment === 'barbell') warmupSeconds += 6 * 4 + 60
  })
  const totalSeconds = warmupSeconds + workSeconds + restSeconds + transitionSeconds
  return { warmupSeconds, workSeconds, restSeconds, transitionSeconds, totalSeconds }
}

export function estimateWorkoutDuration(template: WorkoutTemplate, week = 2) {
  return template.durationEstimate === 'detailed'
    ? Math.round(workoutTiming(template, week).totalSeconds / 60 / 5) * 5
    : template.estimatedDuration
}
