import type { Program, WorkoutExercise, WorkoutTemplate } from '../domain/types'
import { exerciseById } from './exercises'
import { estimateWorkoutDuration } from '../domain/duration'
import { quickWorkouts } from './quickWorkouts'
const work = (exerciseId: string, sets: number, minReps: number, maxReps = minReps): WorkoutExercise => {
  const e = exerciseById[exerciseId]!
  const restSeconds = ['deadlift', 'rdl', 'dumbbell-rdl'].includes(exerciseId) ? 180 : ['crunch', 'reverse-crunch', 'plank', 'glute-bridge'].includes(exerciseId) ? 60 : ['curl', 'raise', 'fly'].some(s => exerciseId.includes(s)) ? 90 : 120
  return { exerciseId, sets, minReps, maxReps, restSeconds, progressionType: e.measurementType === 'seconds' ? 'time' : e.equipment === 'bodyweight' ? 'reps' : 'double', order: 0, ...(e.measurementType === 'seconds' ? { durationSeconds: minReps } : {}) }
}
const template = (id: string, name: string, description: string, muscleGroups: string[], estimatedDuration: number, items: WorkoutExercise[]): WorkoutTemplate => ({ id, name, description, muscleGroups, estimatedDuration, exercises: items.map((e, order) => ({ ...e, order })) })
const hourTemplate = (id: string, name: string, muscleGroups: string[], items: WorkoutExercise[]): WorkoutTemplate => {
  const workout = { ...template(id, name, '', muscleGroups, 60, items), durationEstimate: 'detailed' as const }
  workout.estimatedDuration = estimateWorkoutDuration(workout)
  return workout
}
// Retain immutable recipes for saved sessions and old version-1 backups.
const previousTemplates = [
  hourTemplate('five-push', 'Жим · грудь, плечи, трицепс', ['Грудь','Плечи','Трицепс','Пресс'], [
    work('floor-press',4,8,12),work('overhead-press',3,8,12),work('neutral-press',2,10,12),
    work('lateral-raise',3,12,15),work('close-pushup',3,8,15),work('crunch',3,15,20)
  ]),
  hourTemplate('five-lower-b', 'Ноги B', ['Ноги','Ягодицы','Икры','Пресс'], [
    work('deadlift',2,6,8),work('dumbbell-squat',3,10,15),work('split-squat',3,10),
    work('glute-bridge',3,12,15),work('calf-raise',3,15,20),work('reverse-crunch',3,12,15)
  ]),
  hourTemplate('five-push-v2', 'Приседания и жим · ноги, грудь, плечи', ['Ноги','Ягодицы','Грудь','Плечи','Трицепс','Пресс'], [
    work('sumo-squat',3,10,15),work('floor-press',4,8,12),work('overhead-press',3,8,12),
    work('lateral-raise',2,12,15),work('close-pushup',2,8,15),work('crunch',2,15,20)
  ]),
  hourTemplate('five-lower-a', 'Ноги A', ['Ноги','Ягодицы','Икры','Пресс'], [
    work('goblet-squat',3,10,15),work('rdl',3,8,12),work('reverse-lunge',2,8,12),
    work('glute-bridge',2,12,15),work('calf-raise',3,15,20),work('plank',3,30,45)
  ]),
  hourTemplate('five-lower-b-v2', 'Ноги B · приседания и задняя поверхность бедра', ['Ноги','Ягодицы','Икры','Пресс'], [
    work('dumbbell-squat',3,10,15),work('dumbbell-rdl',3,8,12),work('split-squat',2,10),
    work('glute-bridge',3,12,15),work('calf-raise',3,15,20),work('reverse-crunch',3,12,15)
  ])
]
export const previousTemplateIds:Record<string,string>={
  'five-push-v2':'five-push','five-lower-b-v2':'five-lower-b',
  'five-full-a-v1':'five-push-v2','five-full-b-v1':'five-lower-a','five-full-c-v1':'five-lower-b-v2'
}
export function isPreviousTemplate(currentId:string,candidateId:string):boolean {
  const visited=new Set<string>()
  let previous=previousTemplateIds[currentId]
  while(previous&&!visited.has(previous)){
    if(previous===candidateId)return true
    visited.add(previous);previous=previousTemplateIds[previous]
  }
  return false
}
export const programs: Program[] = [
  {
    id: 'full-body', name: 'Full Body — набор массы', description: 'Три тренировки на всё тело: понедельник, среда, пятница.', difficulty: 'Начальный', durationWeeks: 8, workoutsPerWeek: 3,
    equipment: ['barbell', 'dumbbell', 'bodyweight'], schedule: [1, 3, 5], progressionRules: 'Двойная прогрессия. Адаптация на 1-й неделе, восстановление на 5-й.',
    workoutTemplates: [
      template('fb-a', 'День A · ноги, грудь, спина', 'Базовые движения и работа на всё тело.', ['Ноги', 'Грудь', 'Спина', 'Бицепс', 'Пресс'], 50, [work('goblet-squat',3,10,15), work('floor-press',3,8,12), work('barbell-row',3,8,12), work('dumbbell-curl',2,10,15), work('pushup',2,8,15), work('crunch',2,15,20)]),
      template('fb-b', 'День B · ноги, плечи, спина', 'Задняя поверхность бедра, устойчивость и плечевой пояс.', ['Ноги', 'Ягодицы', 'Плечи', 'Спина', 'Пресс'], 55, [work('rdl',3,8,12),work('reverse-lunge',3,8,12),work('overhead-press',3,8,12),work('dumbbell-row',3,10,12),work('lateral-raise',2,12,15),work('plank',2,30,45)]),
      template('fb-c', 'День C · комплексная тренировка', 'Тяга с пола, приседания и работа верхней части тела.', ['Ноги', 'Спина', 'Грудь', 'Руки', 'Пресс'], 60, [work('deadlift',2,6,8),work('dumbbell-squat',3,10,15),work('floor-press',3,8,12),work('single-row',3,10,12),work('close-pushup',2,8,15),work('hammer-curl',2,10,15),work('reverse-crunch',2,12,15)])
    ]
  },
  {
    id: 'upper-lower', name: 'Upper / Lower — набор массы', description: 'Верх и низ тела по очереди: понедельник, вторник, четверг, пятница.', difficulty: 'Средний', durationWeeks: 8, workoutsPerWeek: 4,
    equipment: ['barbell', 'dumbbell', 'bodyweight'], schedule: [1,2,4,5], progressionRules: 'Двойная прогрессия. Адаптация на 1-й неделе, восстановление на 5-й.',
    workoutTemplates: [
      template('ul-upper-a','Верх тела A','Жимы, тяга и руки.', ['Грудь','Спина','Плечи','Руки'],55,[work('floor-press',3,8,12),work('barbell-row',3,8,12),work('overhead-press',3,8,12),work('pushup',2,8,15),work('barbell-curl',2,10,12),work('lateral-raise',2,12,15)]),
      template('ul-lower-a','Низ тела A','Приседания, наклоны и выпады.', ['Ноги','Ягодицы','Икры','Пресс'],50,[work('goblet-squat',3,10,15),work('rdl',3,8,12),work('reverse-lunge',3,10),work('calf-raise',3,15,20),work('crunch',3,15,20)]),
      template('ul-upper-b','Верх тела B','Другие углы жима и работа плечевого пояса.', ['Грудь','Спина','Плечи','Руки'],50,[work('neutral-press',3,8,12),work('dumbbell-row',3,10,12),work('rear-fly',2,12,15),work('close-pushup',3,8,15),work('hammer-curl',3,10,12),work('lateral-raise',2,12,15)]),
      template('ul-lower-b','Низ тела B','Тяга с пола, односторонняя работа и ягодицы.', ['Ноги','Ягодицы','Икры','Пресс'],55,[work('deadlift',2,6,8),work('dumbbell-squat',3,10,15),work('split-squat',3,10),work('glute-bridge',3,12,15),work('calf-raise',3,15,20),work('reverse-crunch',3,12,15)])
    ]
  },
  {
    id: 'five-day', name: '5 дней в неделю',
    description: 'Понедельник–пятница. В занятиях 1, 3 и 5 — ноги и верх тела; выходные — отдых. Длительность зависит от состава занятия.',
    difficulty: 'Средний', durationWeeks: 8, workoutsPerWeek: 5,
    equipment: ['barbell', 'dumbbell', 'bodyweight'], schedule: [1,2,3,4,5], fixedSchedule: true,
    progressionRules: 'Двойная прогрессия. Недели 1 и 5 — сокращённый объём. Расширенные занятия на всё тело дольше занятий на верх тела.',
    workoutTemplates: [
      hourTemplate('five-full-a-v1', 'Всё тело A · приседания, жим и тяга', ['Ноги','Ягодицы','Икры','Грудь','Спина','Плечи','Бицепс','Трицепс','Пресс'], [
        work('sumo-squat',3,10,15),work('floor-press',4,8,12),work('dumbbell-row',2,10,12),
        work('overhead-press',3,8,12),work('glute-bridge',2,12,15),work('lateral-raise',2,12,15),
        work('rear-fly',2,12,15),work('hammer-curl',2,10,15),work('close-pushup',2,8,15),
        work('calf-raise',2,15,20),work('crunch',2,15,20)
      ]),
      hourTemplate('five-pull', 'Тяга · спина, бицепс', ['Спина','Бицепс','Задняя дельта','Пресс'], [
        work('barbell-row',3,8,12), work('single-row',3,10,12), work('rear-fly',3,12,15),
        work('barbell-curl',2,10,12), work('hammer-curl',2,10,12), work('reverse-crunch',3,12,15)
      ]),
      hourTemplate('five-full-b-v1', 'Всё тело B · ноги, грудь и спина', ['Ноги','Ягодицы','Икры','Грудь','Спина','Плечи','Бицепс','Трицепс','Пресс'], [
        work('goblet-squat',3,10,15),work('floor-press',2,8,12),work('rdl',3,8,12),
        work('dumbbell-row',2,10,12),work('reverse-lunge',2,8,12),work('overhead-press',2,8,12),
        work('glute-bridge',2,12,15),work('hammer-curl',2,10,15),work('calf-raise',3,15,20),
        work('pushup',2,8,15),work('plank',3,30,45)
      ]),
      hourTemplate('five-upper', 'Верх тела', ['Грудь','Спина','Плечи','Руки'], [
        work('neutral-press',3,8,12), work('single-row',3,10,12), work('overhead-press',2,8,12),
        work('rear-fly',2,12,15), work('dumbbell-curl',2,10,15), work('pushup',2,8,15), work('lateral-raise',2,12,15)
      ]),
      hourTemplate('five-full-c-v1', 'Всё тело C · ноги, спина и руки', ['Ноги','Ягодицы','Икры','Грудь','Спина','Плечи','Бицепс','Трицепс','Пресс'], [
        work('dumbbell-squat',3,10,15),work('neutral-press',2,10,12),work('dumbbell-rdl',3,8,12),
        work('single-row',2,10,12),work('split-squat',2,10),work('lateral-raise',2,12,15),
        work('glute-bridge',3,12,15),work('dumbbell-curl',2,10,15),work('calf-raise',3,15,20),
        work('close-pushup',2,8,15),work('reverse-crunch',3,12,15)
      ])
    ]
  }
]
export const programById = Object.fromEntries(programs.map(p => [p.id,p])) as Record<string,Program>
export const templateById = Object.fromEntries([...previousTemplates,...programs.flatMap(p => p.workoutTemplates),...quickWorkouts].map(t=>[t.id,t])) as Record<string,WorkoutTemplate>
export const warmup = [
  {name:'Шаги на месте', instruction:'Спокойно шагайте, постепенно подключая движения руками.', videoId:'warmup-march'},
  {name:'Круговые движения плечами', instruction:'Медленно вращайте плечами вперёд и назад, без боли.', videoId:'warmup-shoulders'},
  {name:'Наклоны через таз', instruction:'Слегка согните колени, отводите таз назад с прямой спиной.', videoId:'warmup-hinge'},
  {name:'Приседания без веса', instruction:'Плавно приседайте в комфортной амплитуде.', videoId:'warmup-squat'},
  {name:'Повороты грудного отдела', instruction:'Мягко поворачивайте корпус, не делайте резких движений.', videoId:'warmup-rotation'},
  {name:'Репетиция движений', instruction:'Повторите первое движение занятия без отягощения.', videoId:null}
]
