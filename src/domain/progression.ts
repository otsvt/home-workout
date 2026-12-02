import type { Exercise, ExerciseResult, Settings, WorkoutExercise } from './types'
export function availableWeights(exercise: Exercise, settings: Settings): number[] {
  if (exercise.equipment==='bodyweight') return [0]
  if (exercise.equipment==='dumbbell') return [...settings.availableDumbbellWeights].sort((a,b)=>a-b)
  let sums = new Set([settings.barbellWeight])
  for (const plate of settings.availablePlates) {
    const pairs = Math.floor(plate.count/2)
    const next = new Set<number>()
    for (const base of sums) for (let i=0;i<=pairs;i++) next.add(Math.round((base+plate.weight*2*i)*1000)/1000)
    sums = next
  }
  return [...sums].sort((a,b)=>a-b)
}
export function nextLoad(exercise: Exercise, plan: WorkoutExercise, previous: ExerciseResult | undefined, settings: Settings, hold = false) {
  const weights = availableWeights(exercise, settings)
  const initial = settings.initialWeights[exercise.id]
  if (!previous) return {targetReps:plan.minReps,workingWeight:weights.includes(initial!) ? initial! : weights[0]!,failures:0,recommendation: exercise.equipment==='bodyweight' ? 'Начните с нижней границы диапазона.' : 'Перед первым рабочим подходом подберите лёгкий вес с запасом 2–3 повторения. Здесь указан минимальный доступный вес.'}
  const sets = previous.results.filter(s=>!s.isWarmup&&!s.isExtra)
  const previousWeight=previous.plannedWorkingWeight??previous.workingWeight
  const successful = sets.length===(previous.plannedSets??previous.sets) && sets.every(s=>s.completed&&!s.skipped&&s.weight>=previousWeight&&s.actualReps>=previous.targetReps&&(!exercise.unilateral||(s.actualRepsRight??0)>=previous.targetReps)) && ['easy','normal'].includes(previous.effort??'')
  const currentWeight = weights.includes(previousWeight) ? previousWeight : weights.filter(w=>w<=previousWeight).at(-1) ?? weights[0]!
  const base = {targetReps:Math.min(plan.maxReps,Math.max(plan.minReps,previous.targetReps)),workingWeight:currentWeight, failures: successful ? 0 : previous.failures+1, recommendation:'Повторите текущую цель. Повышение нагрузки пока не требуется.'}
  if (previous.effort==='pain'||previous.extraEffort==='pain'||previous.results.some(r=>r.isExtra&&r.effort==='pain')) return {...base,recommendation:'При боли прекратите упражнение. Повышение нагрузки отключено; перед возвращением к нему выясните причину боли.'}
  if (hold) return {...base,failures:previous.failures,recommendation:'Восстановительная неделя: меньше подходов, без увеличения нагрузки.'}
  if (currentWeight!==previousWeight) return {...base,recommendation:'Инвентарь изменился. Выбран доступный вес; оцените его лёгким пробным подходом.'}
  if (!successful) return {...base,recommendation:base.failures>=2 ? 'Цель не выполнена повторно. Рассмотрите снижение до предыдущего доступного веса.' : base.recommendation}
  if (base.targetReps<plan.maxReps) return {...base,targetReps:base.targetReps+1,recommendation:'Все подходы выполнены с запасом от 2 повторений: цель увеличена на 1.'}
  if (exercise.equipment==='bodyweight') return {...base,recommendation:'Верхняя граница достигнута. Сохраняйте текущую нагрузку и качество техники.'}
  const next = weights.find(w=>w>currentWeight)
  if (!next) return {...base,recommendation:'Максимальный доступный вес достигнут. Сохраняйте текущую нагрузку.'}
  if ((next-currentWeight)/Math.max(currentWeight,0.1) > .1) return {...base,recommendation:`Следующий доступный вес ${next} кг увеличивает нагрузку больше чем на 10%. Автоматическое повышение отключено.`}
  return {...base,targetReps:plan.minReps,workingWeight:next,recommendation:'Верхняя граница выполнена во всех подходах. Выбран следующий доступный вес, повторения возвращены к нижней границе.'}
}
export const periodSets = (sets:number, week:number) => week===1||week===5 ? Math.max(1,sets-1) : sets
