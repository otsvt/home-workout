import type { WorkoutTemplate } from '../domain/types'
import { exerciseById } from './exercises'
import { estimateWorkoutDuration } from '../domain/duration'

// Versioned, fixed recipes. Keep existing ids immutable for history and backups.
function quick(id:string,name:string,muscleGroups:string[],items:[string,number,number,number][]):WorkoutTemplate {
  const template:WorkoutTemplate={id,name,description:'Короткая дополнительная тренировка',muscleGroups,estimatedDuration:0,durationEstimate:'detailed',exercises:items.map(([exerciseId,sets,reps,restSeconds],order)=>({exerciseId,sets,minReps:reps,maxReps:reps,restSeconds,order,progressionType:exerciseById[exerciseId]!.measurementType==='seconds'?'time':'reps'}))}
  template.estimatedDuration=estimateWorkoutDuration(template)
  return template
}
export const quickWorkouts:WorkoutTemplate[]=[
  quick('quick-back-v1','Спина',['Спина','Задняя дельта'],[['dumbbell-row',2,10,120],['rear-fly',2,12,90]]),
  quick('quick-shoulders-v1','Плечи',['Плечи','Задняя дельта'],[['overhead-press',1,10,120],['lateral-raise',1,12,90],['rear-fly',1,12,90]]),
  quick('quick-chest-v1','Грудь',['Грудь','Трицепс'],[['floor-press',2,10,120],['pushup',2,8,120]]),
  quick('quick-arms-v1','Руки',['Бицепс','Трицепс'],[['hammer-curl',2,10,90],['close-pushup',2,8,120]]),
  quick('quick-legs-v1','Ноги',['Квадрицепсы','Ягодицы','Икры'],[['goblet-squat',1,12,120],['glute-bridge',1,15,60],['calf-raise',1,15,90]]),
  quick('quick-core-v1','Пресс',['Пресс'],[['crunch',1,15,60],['reverse-crunch',1,12,60],['plank',1,30,60]])
]
export const quickWorkoutById=Object.fromEntries(quickWorkouts.map(t=>[t.id,t])) as Record<string,WorkoutTemplate>
