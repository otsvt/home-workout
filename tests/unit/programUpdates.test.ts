import { describe, expect, it } from 'vitest'
import { exerciseById, exercises } from '../../src/data/exercises'
import { exerciseVideoById } from '../../src/data/exerciseVideos'
import { programs, programById, previousTemplateIds, templateById, isPreviousTemplate } from '../../src/data/programs'
import { createEnrollment } from '../../src/domain/calendar'
import { updateUpcomingPrograms } from '../../src/domain/programUpdates'
import { advanceTimer, completeSet, createSession, finishSession, togglePause } from '../../src/domain/session'
import { clone, emptyState, exportState, parseImport, validateState } from '../../src/storage/repository'

function oldProgramState(oldest=true){
  const state=emptyState(),program=programById['five-day']!
  const enrollment=createEnrollment(program,'2026-11-30')
  for(const scheduled of enrollment.scheduledWorkouts){
    scheduled.workoutTemplateId=previousTemplateIds[scheduled.workoutTemplateId]??scheduled.workoutTemplateId
    if(oldest)while(previousTemplateIds[scheduled.workoutTemplateId])scheduled.workoutTemplateId=previousTemplateIds[scheduled.workoutTemplateId]!
  }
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
    expect(p.workoutTemplates.filter(t=>t.exercises.some(plan=>exerciseById[plan.exerciseId]!.primaryMuscles.includes('Задняя поверхность бедра')))).toHaveLength(2)
    expect(p.workoutTemplates.filter(t=>t.exercises.some(plan=>exerciseById[plan.exerciseId]!.primaryMuscles.includes('Икры')))).toHaveLength(3)
    const quadSets=p.workoutTemplates.flatMap(t=>t.exercises).filter(plan=>exerciseById[plan.exerciseId]!.primaryMuscles.includes('Квадрицепсы')).reduce((sum,plan)=>sum+plan.sets,0)
    expect(quadSets).toBe(13)
  })
  it('в занятиях 1/3/5 сохраняет прежние упражнения и добавляет пять без повторов и запрещённого инвентаря',()=>{
    const program=programById['five-day']!,previous=['five-push-v2','five-lower-a','five-lower-b-v2']
    for(const [position,index] of [0,2,4].entries()){
      const recipe=program.workoutTemplates[index]!,old=templateById[previous[position]!]!
      expect(recipe.exercises).toHaveLength(old.exercises.length+5)
      expect(new Set(recipe.exercises.map(p=>p.exerciseId)).size).toBe(recipe.exercises.length)
      for(const plan of old.exercises)expect(recipe.exercises.find(p=>p.exerciseId===plan.exerciseId)).toEqual({...plan,order:recipe.exercises.findIndex(p=>p.exerciseId===plan.exerciseId)})
      const muscles=new Set(recipe.exercises.flatMap(p=>exerciseById[p.exerciseId]!.primaryMuscles))
      for(const muscle of ['Квадрицепсы','Грудь','Спина','Бицепс','Плечи','Пресс'])expect(muscles.has(muscle)).toBe(true)
      for(const plan of recipe.exercises){
        expect(['barbell','dumbbell','bodyweight']).toContain(exerciseById[plan.exerciseId]!.equipment)
        expect(exerciseVideoById[plan.exerciseId]).toBeDefined()
      }
    }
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
    expect(enrollment.scheduledWorkouts[0]!.workoutTemplateId).toBe('five-full-a-v1')
    expect(enrollment.scheduledWorkouts[2]!.workoutTemplateId).toBe('five-full-b-v1')
    expect(enrollment.scheduledWorkouts[4]!.workoutTemplateId).toBe('five-full-c-v1')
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
    expect(enrollment.scheduledWorkouts[5]!.workoutTemplateId).toBe('five-full-a-v1')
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
  it.each([0,2,4])('сохраняет предыдущее начатое занятие %i с реальным подходом и паузой',index=>{
    const {state,enrollment}=oldProgramState(false),scheduled=enrollment.scheduledWorkouts[index]!,now=Date.parse('2026-11-30T12:00:00Z')
    const session=createSession(state,enrollment,scheduled,now),oldId=scheduled.workoutTemplateId
    scheduled.sessionId=session.id;state.sessions.push(session)
    advanceTimer(session,now+360_000);completeSet(session,state,false,now+390_000);togglePause(session,now+395_000)
    const saved=clone(session),calendar=clone(enrollment.scheduledWorkouts)
    expect(updateUpcomingPrograms(state)).toBe(true)
    expect(scheduled.workoutTemplateId).toBe(oldId)
    expect(session).toEqual(saved)
    expect(session.exerciseResults).toHaveLength(6)
    expect(enrollment.scheduledWorkouts.map(w=>w.date)).toEqual(calendar.map(w=>w.date))
    expect(parseImport(exportState(state)).sessions[0]).toEqual(saved)
  })
  it('понимает всю цепочку версий, но не принимает шаблон другого дня',()=>{
    expect(isPreviousTemplate('five-full-a-v1','five-push')).toBe(true)
    expect(isPreviousTemplate('five-full-a-v1','five-push-v2')).toBe(true)
    expect(isPreviousTemplate('five-full-c-v1','five-lower-b')).toBe(true)
    expect(isPreviousTemplate('five-full-a-v1','five-lower-a')).toBe(false)
    const {state,enrollment}=oldProgramState()
    enrollment.scheduledWorkouts[0]!.workoutTemplateId='five-lower-a'
    expect(()=>validateState(state)).toThrow()
  })
})
