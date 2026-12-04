import { describe, expect, it } from 'vitest'
import { quickWorkouts } from '../../src/data/quickWorkouts'
import { programs, templateById } from '../../src/data/programs'
import { exerciseById } from '../../src/data/exercises'
import { createEnrollment } from '../../src/domain/calendar'
import { advanceTimer, assessExercise, completeSet, createSession, elapsedSeconds, finishSession, sessionStats, startQuickWorkout, togglePause } from '../../src/domain/session'
import { availableWeights } from '../../src/domain/progression'
import { clone, emptyState, exportState, parseImport, validateState } from '../../src/storage/repository'
import type { AppState, WorkoutSession } from '../../src/domain/types'

const start=Date.parse('2026-12-06T10:00:00Z') // Sunday, outside the five-day schedule.
function completeQuick(session:WorkoutSession,state:AppState,now:number){
  advanceTimer(session,now+360_000);now+=360_000
  for(let guard=0;session.activePhase!=='summary'&&guard<100;guard++){
    expect(session.activePhase).not.toBe('assessment')
    if(session.activePhase==='rest'){now=session.restEndsAt!;advanceTimer(session,now)}
    else {now+=30_000;completeSet(session,state,false,now)}
  }
  expect(session.activePhase).toBe('summary')
  return now
}

describe('Самостоятельные короткие тренировки',()=>{
  it.each(quickWorkouts)('$name — доступна без программы и сохраняется без оценки усилия',template=>{
    const state=emptyState(),session=startQuickWorkout(state,template.id,start)
    expect(session.enrollmentId).toBeUndefined()
    expect(session.scheduledId).toBeUndefined()
    expect(session.exerciseResults.map(b=>b.sets)).toEqual(template.exercises.map(p=>p.sets))
    expect(templateById[template.id]).toEqual(template)
    const end=completeQuick(session,state,start)
    const stats=sessionStats(session)
    expect(stats.sets).toBe(template.exercises.reduce((n,p)=>n+p.sets,0))
    expect(session.exerciseResults.every(b=>b.effort===undefined&&b.results.every(r=>r.effort===undefined))).toBe(true)
    finishSession(session,undefined,end+120_000)
    expect(session.status).toBe('completed')
    expect(session.duration).toBe(elapsedSeconds(session,end))
    expect(state.enrollments).toEqual([])
    expect(parseImport(exportState(state))).toEqual(state)
  })
  it('не сдвигает расписание, не закрывает занятие программы и не запрещает её запуск в тот же день',()=>{
    const state=emptyState(),enrollment=createEnrollment(programs.find(p=>p.id==='five-day')!,'2026-12-07')
    state.enrollments.push(enrollment)
    const before=clone(enrollment),session=startQuickWorkout(state,quickWorkouts[0]!.id,start)
    const end=completeQuick(session,state,start);finishSession(session,undefined,end)
    expect(enrollment).toEqual(before)
    expect(state.sessions.filter(s=>s.kind!=='quick')).toEqual([])
    const scheduled=enrollment.scheduledWorkouts[0]!,main=createSession(state,enrollment,scheduled,end+60_000)
    scheduled.sessionId=main.id;state.sessions.push(main)
    expect(()=>validateState(state)).not.toThrow()
  })
  it('дополнительный вес и результаты не меняют рекомендацию следующей основной тренировки',()=>{
    const state=emptyState(),enrollment=createEnrollment(programs[0]!,'2026-12-07'),scheduled=enrollment.scheduledWorkouts[0]!
    state.enrollments.push(enrollment)
    const expected=createSession(state,enrollment,scheduled,start).exerciseResults
    const session=startQuickWorkout(state,quickWorkouts.find(t=>t.id==='quick-chest-v1')!.id,start)
    advanceTimer(session,start+360_000)
    for(const block of session.exerciseResults)block.workingWeight=availableWeights(exerciseById[block.exerciseId]!,state.settings).at(-1)!
    session.draftWeight=session.exerciseResults[0]!.workingWeight
    completeQuick(session,state,start+360_000)
    finishSession(session,undefined,start+3600_000)
    expect(createSession(state,enrollment,scheduled,start+4000_000).exerciseResults).toEqual(expected)
  })
  it('не создаёт второй активный сеанс и не меняет начатую тренировку',()=>{
    const state=emptyState();startQuickWorkout(state,quickWorkouts[0]!.id,start)
    const before=clone(state)
    expect(()=>startQuickWorkout(state,quickWorkouts[1]!.id,start+1)).toThrow('Сначала завершите')
    expect(state).toEqual(before)
    expect(()=>startQuickWorkout(state,'unknown',start+1)).toThrow('Выберите')
    expect(state).toEqual(before)
  })
  it('сохраняет итоги перед запуском следующего комплекса, удерживая время окончания',()=>{
    const state=emptyState(),session=startQuickWorkout(state,quickWorkouts[0]!.id,start)
    const end=completeQuick(session,state,start),duration=elapsedSeconds(session,end)
    const next=startQuickWorkout(state,quickWorkouts[1]!.id,end+600_000)
    expect(session.status).toBe('completed')
    expect(session.duration).toBe(duration)
    expect(session.finishedAt).toBe(new Date(end).toISOString())
    expect(state.sessions.filter(s=>s.status==='active')).toEqual([next])
    expect(parseImport(exportState(state))).toEqual(state)
  })
  it('с итогов программы сохраняет основное занятие и запускает комплекс без подмены его календарного слота',()=>{
    const state=emptyState(),enrollment=createEnrollment(programs[0]!,'2026-12-07'),scheduled=enrollment.scheduledWorkouts[0]!
    state.enrollments.push(enrollment)
    const main=createSession(state,enrollment,scheduled,start)
    state.sessions.push(main);scheduled.sessionId=main.id
    advanceTimer(main,start+360_000)
    let now=start+360_000
    for(let guard=0;main.activePhase!=='summary'&&guard<100;guard++){
      if(main.activePhase==='rest'){now=main.restEndsAt!;advanceTimer(main,now)}
      else if(main.activePhase==='assessment'){now+=1000;assessExercise(main,state,'normal',now)}
      else {now+=30_000;completeSet(main,state,false,now)}
    }
    expect(main.activePhase).toBe('summary')
    const results=clone(main.exerciseResults),nextId=enrollment.scheduledWorkouts[1]!.id
    const quick=startQuickWorkout(state,quickWorkouts[0]!.id,now+120_000)
    expect(scheduled.status).toBe('completed')
    expect(scheduled.sessionId).toBe(main.id)
    expect(main.exerciseResults).toEqual(results)
    expect(enrollment.scheduledWorkouts.find(w=>w.status==='upcoming')!.id).toBe(nextId)
    expect(quick.scheduledId).toBeUndefined()
    expect(parseImport(exportState(state))).toEqual(state)
  })
  it('восстанавливает паузу и допускает частичное завершение без программы',()=>{
    const state=emptyState(),session=startQuickWorkout(state,quickWorkouts[0]!.id,start)
    togglePause(session,start+10_000)
    expect(parseImport(exportState(state))).toEqual(state)
    finishSession(session,undefined,start+120_000)
    expect(session.status).toBe('partial')
    expect(session.duration).toBe(10)
    expect(()=>validateState(state)).not.toThrow()
  })
  it('при остановке из-за боли не спрашивает оценку и сохраняет пропуск',()=>{
    const state=emptyState(),session=startQuickWorkout(state,'quick-core-v1',start)
    advanceTimer(session,start+360_000);assessExercise(session,state,'pain',start+365_000)
    expect(session.activePhase).toBe('rest')
    expect(session.exerciseResults[0]!.effort).toBeUndefined()
    expect(session.exerciseResults[0]!.results[0]).toMatchObject({skipped:true,effort:'pain'})
    expect(()=>validateState(state)).not.toThrow()
  })
  it('отклоняет ложную связь короткого комплекса с календарём и сохраняет старые копии',()=>{
    const state=emptyState();expect(parseImport(exportState(state))).toEqual(state)
    const session=startQuickWorkout(state,quickWorkouts[0]!.id,start)
    session.enrollmentId='fake'
    expect(()=>parseImport(exportState(state))).toThrow()
    delete session.enrollmentId;delete session.kind
    expect(()=>parseImport(exportState(state))).toThrow()
  })
})
