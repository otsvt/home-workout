import { describe, expect, it } from 'vitest'
import { exerciseById, exercises } from '../../src/data/exercises'
import { exerciseVideoById } from '../../src/data/exerciseVideos'
import { programs, programById, previousTemplateIds, templateById } from '../../src/data/programs'
import { createEnrollment } from '../../src/domain/calendar'
import { updateUpcomingPrograms } from '../../src/domain/programUpdates'
import { createSession, finishSession, togglePause } from '../../src/domain/session'
import { clone, emptyState, exportState, parseImport, validateState } from '../../src/storage/repository'

function oldProgramState(){
  const state=emptyState(),program=programById['five-day']!
  const enrollment=createEnrollment(program,'2026-11-30')
  for(const scheduled of enrollment.scheduledWorkouts)scheduled.workoutTemplateId=previousTemplateIds[scheduled.workoutTemplateId]??scheduled.workoutTemplateId
  state.enrollments.push(enrollment)
  return {state,enrollment}
}

describe('Упражнения на ноги и недельное распределение',()=>{
  it.each(programs)('$name включает ноги минимум в двух занятиях недельного блока',program=>{
    const legDays=program.workoutTemplates.filter(t=>t.exercises.some(p=>exerciseById[p.exerciseId]!.primaryMuscles.some(m=>['Квадрицепсы','Задняя поверхность бедра'].includes(m))))
    expect(legDays.length).toBeGreaterThanOrEqual(2)
  })
  it('пятидневка содержит приседания в понедельник, среду и пятницу, с отдельной работой задней поверхности и икр',()=>{
    const p=programById['five-day']!
    expect(p.workoutTemplates[0]!.exercises[0]!.exerciseId).toBe('sumo-squat')
    const quadDays=p.workoutTemplates.flatMap((t,i)=>t.exercises.some(plan=>exerciseById[plan.exerciseId]!.primaryMuscles.includes('Квадрицепсы'))?[p.schedule[i]]:[])
    expect(quadDays).toEqual([1,3,5])
    for(const muscle of ['Задняя поверхность бедра','Икры'])expect(p.workoutTemplates.filter(t=>t.exercises.some(plan=>exerciseById[plan.exerciseId]!.primaryMuscles.includes(muscle)))).toHaveLength(2)
    const quadSets=p.workoutTemplates.flatMap(t=>t.exercises).filter(plan=>exerciseById[plan.exerciseId]!.primaryMuscles.includes('Квадрицепсы')).reduce((sum,plan)=>sum+plan.sets,0)
    expect(quadSets).toBe(13)
  })
  it('новые движения имеют правильный учёт гантелей и подтверждённое видео',()=>{
    expect(exerciseById['sumo-squat']!.weightMode).toBe('one-dumbbell')
    expect(exerciseById['dumbbell-rdl']!.weightMode).toBe('two-dumbbells')
    for(const id of ['sumo-squat','dumbbell-rdl']){
      expect(exerciseVideoById[id]!.author).toBe('OPEX Fitness')
      expect(exerciseById[id]!.media).toContain(exerciseVideoById[id]!.youtubeId)
    }
    expect(new Set(exercises.map(e=>e.id)).size).toBe(exercises.length)
  })
})

describe('Совместимость обновлённой программы с сохранёнными тренировками',()=>{
  it('принимает старую копию и обновляет только ещё не начатые занятия',()=>{
    const {state,enrollment}=oldProgramState(),before=clone(enrollment.scheduledWorkouts)
    expect(parseImport(exportState(state))).toEqual(state)
    expect(updateUpcomingPrograms(state)).toBe(true)
    expect(enrollment.scheduledWorkouts[0]!.workoutTemplateId).toBe('five-push-v2')
    expect(enrollment.scheduledWorkouts[4]!.workoutTemplateId).toBe('five-lower-b-v2')
    expect(enrollment.scheduledWorkouts.map(w=>[w.id,w.date,w.week,w.sequence,w.status])).toEqual(before.map(w=>[w.id,w.date,w.week,w.sequence,w.status]))
    expect(()=>validateState(state)).not.toThrow()
    expect(updateUpcomingPrograms(state)).toBe(false)
  })
  it('оставляет начатое занятие, подходы и паузу на исходном шаблоне после перезагрузки и обновления',()=>{
    const {state,enrollment}=oldProgramState(),scheduled=enrollment.scheduledWorkouts[0]!,now=Date.parse('2026-11-30T12:00:00Z')
    const session=createSession(state,enrollment,scheduled,now)
    scheduled.sessionId=session.id;state.sessions.push(session);togglePause(session,now+1000)
    const saved=clone(session)
    expect(updateUpcomingPrograms(state)).toBe(true)
    expect(scheduled.workoutTemplateId).toBe('five-push')
    expect(session).toEqual(saved)
    expect(templateById[session.workoutTemplateId]!.exercises.map(e=>e.exerciseId)).toEqual(saved.exerciseResults.map(e=>e.exerciseId))
    expect(enrollment.scheduledWorkouts[5]!.workoutTemplateId).toBe('five-push-v2')
    expect(parseImport(exportState(state)).sessions[0]).toEqual(saved)
  })
  it('сохраняет завершённую историю и архивные программы',()=>{
    const {state,enrollment}=oldProgramState(),scheduled=enrollment.scheduledWorkouts[0]!,now=Date.parse('2026-11-30T12:00:00Z')
    const session=createSession(state,enrollment,scheduled,now)
    scheduled.sessionId=session.id;state.sessions.push(session);finishSession(session,enrollment,now+60_000)
    const history=clone(session)
    updateUpcomingPrograms(state)
    expect(session).toEqual(history)
    expect(scheduled.workoutTemplateId).toBe('five-push')
    expect(()=>validateState(state)).not.toThrow()
    const archived=oldProgramState().state;archived.enrollments[0]!.status='archived'
    const before=clone(archived)
    expect(updateUpcomingPrograms(archived)).toBe(false)
    expect(archived).toEqual(before)
  })
  it('не принимает отсутствующий шаблон в календаре',()=>{
    const {state,enrollment}=oldProgramState()
    Object.assign(enrollment.scheduledWorkouts[1]!,{workoutTemplateId:undefined})
    expect(()=>validateState(state)).toThrow()
  })
})
