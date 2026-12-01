import type { Program, ProgramEnrollment, ScheduledWorkout } from './types'
export const uid = () => crypto.randomUUID()
export function dateKey(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`
}
export const parseDate = (value: string) => new Date(`${value}T12:00:00`)
export function addDays(value: string, days: number) { const d = parseDate(value); d.setDate(d.getDate()+days); return dateKey(d) }
export const formatDate = (value: string, options: Intl.DateTimeFormatOptions = {day:'numeric',month:'long'}) => parseDate(value).toLocaleDateString('ru-RU', options)
export function createEnrollment(program: Program, start: string, preferredDays: number[] = program.schedule): ProgramEnrollment {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || dateKey(parseDate(start)) !== start) throw new Error('Некорректная дата начала.')
  const days = [...new Set(preferredDays)].sort((a,b)=>a-b)
  if (days.length !== program.workoutsPerWeek || days.some(d=>d<0||d>6)) throw new Error(`Выберите ${program.workoutsPerWeek} разных дня недели.`)
  if (program.fixedSchedule && days.some(day=>!program.schedule.includes(day))) throw new Error('В этой программе тренировки с понедельника по пятницу. Суббота и воскресенье — выходные.')
  const scheduledWorkouts: ScheduledWorkout[] = []
  let date = start
  while (scheduledWorkouts.length < program.durationWeeks * program.workoutsPerWeek) {
    if (days.includes(parseDate(date).getDay())) {
      const index = scheduledWorkouts.length
      scheduledWorkouts.push({id:uid(), date, week:Math.floor(index/program.workoutsPerWeek)+1, sequence:index+1, workoutTemplateId:program.workoutTemplates[index%program.workoutTemplates.length]!.id, status:'upcoming'})
    }
    date = addDays(date,1)
  }
  return {id:uid(),programId:program.id,startedAt:start,currentWeek:1,currentWorkout:1,status:'active',scheduledWorkouts}
}
export function reschedule(enrollment: ProgramEnrollment, scheduledId: string, newDate: string, days: number[], today = dateKey(), weekdaysOnly = false) {
  if (newDate < today || dateKey(parseDate(newDate)) !== newDate) throw new Error('Выберите сегодняшнюю или будущую дату.')
  if (weekdaysOnly && [0,6].includes(parseDate(newDate).getDay())) throw new Error('Суббота и воскресенье — выходные. Выберите будний день.')
  const index = enrollment.scheduledWorkouts.findIndex(s=>s.id===scheduledId)
  const item = enrollment.scheduledWorkouts[index]
  if (!item || item.status !== 'upcoming' || item.sessionId) throw new Error('Перенести можно только не начатое занятие.')
  const previous = enrollment.scheduledWorkouts[index-1]
  if (previous && newDate <= previous.date) throw new Error('Новая дата должна быть позже предыдущего занятия программы.')
  if (!days.length) throw new Error('Сначала выберите тренировочные дни.')
  item.date = newDate
  let cursor = addDays(newDate,1)
  for (const next of enrollment.scheduledWorkouts.slice(index+1)) {
    if (next.status !== 'upcoming' || next.sessionId) throw new Error('Сначала завершите начатую тренировку.')
    while (!days.includes(parseDate(cursor).getDay())) cursor = addDays(cursor,1)
    next.date = cursor
    cursor = addDays(cursor,1)
  }
}
export function weekDates(today = dateKey()) {
  const offset = (parseDate(today).getDay()+6)%7
  return Array.from({length:7},(_,i)=>addDays(today,i-offset))
}
export function monthDates(month: string) {
  const first = `${month}-01`
  const start = weekDates(first)[0]!
  return Array.from({length:42},(_,i)=>addDays(start,i))
}
