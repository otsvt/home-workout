import { describe, expect, it } from 'vitest'
import { programs } from '../../src/data/programs'
import { exerciseById } from '../../src/data/exercises'
import { createEnrollment } from '../../src/domain/calendar'
import { continuationOptions, continueSession, plannedCompletion } from '../../src/domain/continuation'
import { availableWeights, nextLoad } from '../../src/domain/progression'
import { advanceExtraAssessment, advanceTimer, assessExercise, completeSet, createSession, elapsedSeconds, enterSummary, finishSession, sessionStats, togglePause } from '../../src/domain/session'
import { clone, emptyState, exportState, parseImport, validateState } from '../../src/storage/repository'
import type { AppState, Effort, WorkoutSession } from '../../src/domain/types'

function fixture(){
  const state=emptyState(),enrollment=createEnrollment(programs[0]!,'2026-11-30')
  state.enrollments.push(enrollment)
  const scheduled=enrollment.scheduledWorkouts[0]!,start=Date.parse('2026-11-30T10:00:00Z')
  const session=createSession(state,enrollment,scheduled,start)
  scheduled.sessionId=session.id;state.sessions.push(session)
  return {state,enrollment,session,scheduled,start}
}
function runToSummary(session:WorkoutSession,state:AppState,now:number,effort:Effort='normal'){
  for(let guard=0;session.activePhase!=='summary'&&guard<200;guard++){
    if(session.activePhase==='warmup'){now=session.phaseEndsAt!+300_000;advanceTimer(session,now)}
    else if(session.activePhase==='rest'){now=session.restEndsAt!;advanceTimer(session,now)}
    else if(session.activePhase==='exercise'){now+=10_000;completeSet(session,state,false,now)}
    else if(session.activePhase==='assessment'){now+=1000;assessExercise(session,state,effort,now)}
  }
  expect(session.activePhase).toBe('summary')
  return now
}

describe('Время на экране итогов',()=>{
  it('фиксируется после последнего упражнения и не включает ожидание сохранения',()=>{
    const {session,state,enrollment,start}=fixture(),end=runToSummary(session,state,start)
    const duration=elapsedSeconds(session,end)
    expect(duration).toBeGreaterThan(0)
    expect(session.summaryStartedAt).toBe(end)
    expect(elapsedSeconds(session,end+600_000)).toBe(duration)
    togglePause(session,end+10_000)
    expect(session.paused).toBe(false)
    finishSession(session,enrollment,end+600_000)
    expect(session.duration).toBe(duration)
    expect(session.finishedAt).toBe(new Date(end).toISOString())
    expect(elapsedSeconds(session,end+900_000)).toBe(duration)
    expect(parseImport(exportState(state)).sessions[0]!.duration).toBe(duration)
  })
  it('останавливает старые итоги без временной отметки один раз и явно помечает оценку',()=>{
    const {session,start}=fixture();session.activePhase='summary'
    expect(enterSummary(session,start+120_000)).toBe(true)
    expect(session.summaryTimeEstimated).toBe(true)
    expect(elapsedSeconds(session,start+600_000)).toBe(120)
    expect(enterSummary(session,start+600_000)).toBe(false)
    expect(session.duration).toBe(120)
  })
  it('исключает незавершённую общую паузу при досрочном сохранении',()=>{
    const {session,enrollment,start}=fixture()
    togglePause(session,start+30_000)
    finishSession(session,enrollment,start+300_000)
    expect(session.duration).toBe(30)
    expect(session.paused).toBe(false)
  })
})

describe('Дополнительные подходы',()=>{
  it('переходит между дополнительными упражнениями и на итоги без оценки сложности',()=>{
    const {session,state,start}=fixture(),end=runToSummary(session,state,start,'easy')
    const original=clone(session),ids=[session.exerciseResults[0]!.exerciseId,session.exerciseResults[2]!.exerciseId]
    continueSession(session,state,ids,end+30_000)
    for(const [position,id] of ids.entries()){
      const now=session.restEndsAt!;advanceTimer(session,now)
      expect(session.exerciseResults[session.currentExerciseIndex]!.exerciseId).toBe(id)
      completeSet(session,state,false,now+10_000)
      expect(session.activePhase).toBe(position===0?'rest':'summary')
    }
    for(const [index,block] of session.exerciseResults.entries()){
      expect(block.effort).toBe(original.exerciseResults[index]!.effort)
      expect(block.extraEffort).toBeUndefined()
      expect(block.results.filter(r=>r.isExtra).every(r=>r.effort===undefined)).toBe(true)
    }
    expect(continuationOptions(session).map(b=>b.exerciseId)).toEqual(continuationOptions(original).map(b=>b.exerciseId))
    expect(parseImport(exportState(state))).toEqual(state)
  })
  it('пропускает старый вопрос без выдуманной оценки, сохраняя паузу и результаты',()=>{
    const {session,state,start}=fixture(),end=runToSummary(session,state,start)
    continueSession(session,state,[session.exerciseResults[0]!.exerciseId,session.exerciseResults[2]!.exerciseId],end+30_000)
    const now=session.restEndsAt!;advanceTimer(session,now);completeSet(session,state,false,now+10_000)
    // Restore the state written by the previous version after the first extra set.
    session.currentExerciseIndex=0;session.currentSetIndex=session.exerciseResults[0]!.sets-1;session.activePhase='assessment';session.restEndsAt=null
    togglePause(session,now+11_000)
    const results=clone(session.exerciseResults)
    expect(advanceExtraAssessment(session,state,now+60_000)).toBe(true)
    expect(session.currentExerciseIndex).toBe(2)
    expect(session.activePhase).toBe('rest')
    expect(session.paused).toBe(true)
    expect(session.exerciseResults).toEqual(results)
    togglePause(session,now+61_000)
    expect(session.restEndsAt).toBe(now+61_000+session.exerciseResults[0]!.restSeconds*1000)
    expect(advanceExtraAssessment(session,state,now+62_000)).toBe(false)
    expect(()=>validateState(state)).not.toThrow()
  })
  it('возобновляет время без просмотра итогов, использует те же упражнения и не повторяет разминку',()=>{
    const {session,state,start}=fixture(),end=runToSummary(session,state,start,'easy'),base=clone(session),ids=[session.exerciseResults[0]!.exerciseId,session.exerciseResults[2]!.exerciseId]
    const baseDuration=elapsedSeconds(session,end)
    continueSession(session,state,ids,end+180_000)
    expect(session.activePhase).toBe('rest')
    expect(session.summaryStartedAt).toBeUndefined()
    expect(elapsedSeconds(session,end+180_000)).toBe(baseDuration)
    expect(session.exerciseResults.map(b=>b.exerciseId)).toEqual(base.exerciseResults.map(b=>b.exerciseId))
    const final=runToSummary(session,state,end+180_000)
    expect(sessionStats(session).sets).toBe(sessionStats(base).sets+2)
    expect(plannedCompletion(session)).toMatchObject({complete:true,extra:2})
    for(const [index,block] of session.exerciseResults.entries()){
      expect(block.results.filter(r=>!r.isExtra)).toEqual(base.exerciseResults[index]!.results)
      expect(block.effort).toBe('easy')
    }
    expect(elapsedSeconds(session,final+10_000)).toBe(elapsedSeconds(session,final))
    expect(parseImport(exportState(state))).toEqual(state)
  })
  it('поддерживает повторное продолжение и уникальные номера подходов',()=>{
    const {session,state,start}=fixture();let now=runToSummary(session,state,start)
    const id=session.exerciseResults[0]!.exerciseId,original=session.exerciseResults[0]!.sets
    for(let round=0;round<2;round++){
      continueSession(session,state,[id],now+60_000);now=runToSummary(session,state,now+60_000)
    }
    const block=session.exerciseResults[0]!
    expect(block.sets).toBe(original+2)
    expect(block.plannedSets).toBe(original)
    expect(block.results.filter(r=>r.isExtra).map(r=>r.setNumber)).toEqual([original+1,original+2])
    expect(new Set(block.results.map(r=>r.id)).size).toBe(block.results.length)
    expect(()=>validateState(state)).not.toThrow()
  })
  it('сохраняет основной план выполненным при досрочном окончании дополнительных подходов',()=>{
    const {session,state,enrollment,start}=fixture(),end=runToSummary(session,state,start)
    continueSession(session,state,[session.exerciseResults[0]!.exerciseId],end+60_000)
    finishSession(session,enrollment,end+70_000)
    expect(session.status).toBe('completed')
    expect(plannedCompletion(session).complete).toBe(true)
    expect(()=>validateState(state)).not.toThrow()
  })
  it('не дублирует продолжение при повторном клике и не принимает пустой или чужой выбор',()=>{
    const {session,state,start}=fixture(),end=runToSummary(session,state,start),before=clone(session),id=session.exerciseResults[0]!.exerciseId
    for(const choice of [[],['unknown'],[id,id]])expect(()=>continueSession(session,state,choice,end)).toThrow()
    expect(session).toEqual(before)
    continueSession(session,state,[id],end+60_000)
    const after=clone(session)
    expect(()=>continueSession(session,state,[id],end+60_001)).toThrow()
    expect(session).toEqual(after)
  })
  it('исключает тяжёлые, неудачные и болезненные упражнения, а также пропуски',()=>{
    for(const effort of ['hard','failed','pain'] as const){
      const {session,state,start}=fixture();runToSummary(session,state,start,effort)
      expect(continuationOptions(session)).toEqual([])
    }
    const {session,state,start}=fixture();runToSummary(session,state,start)
    session.exerciseResults[0]!.results.find(r=>!r.isWarmup)!.actualReps=0
    expect(continuationOptions(session).some(b=>b.exerciseId===session.exerciseResults[0]!.exerciseId)).toBe(false)
  })
  it('дополнительные результаты и старые оценки не меняют следующую нагрузку',()=>{
    const {session,state,start}=fixture();let now=runToSummary(session,state,start,'easy')
    const block=session.exerciseResults[0]!,original=clone(block),exercise=exerciseById[block.exerciseId]!,plan=programs[0]!.workoutTemplates[0]!.exercises[0]!
    const recommendation=nextLoad(exercise,plan,original,state.settings)
    continueSession(session,state,[block.exerciseId],now+30_000)
    now=session.restEndsAt!;advanceTimer(session,now)
    session.draftWeight=availableWeights(exercise,state.settings).at(-1)!
    completeSet(session,state,false,now+10_000)
    expect(session.activePhase).toBe('summary')
    expect(block.workingWeight).not.toBe(original.workingWeight)
    expect(nextLoad(exercise,plan,block,state.settings)).toEqual(recommendation)
    continueSession(session,state,[block.exerciseId],now+60_000)
    now=session.restEndsAt!;advanceTimer(session,now)
    assessExercise(session,state,'pain',now+11_000)
    expect(nextLoad(exercise,plan,block,state.settings)).toEqual(recommendation)
    expect(continuationOptions(session).some(b=>b.exerciseId===block.exerciseId)).toBe(false)
    const extra=block.results.find(r=>r.isExtra)!
    for(const effort of ['easy','normal','hard','failed','pain'] as const){
      block.extraEffort=effort;extra.effort=effort
      expect(nextLoad(exercise,plan,block,state.settings)).toEqual(recommendation)
    }
    block.effort='pain'
    expect(nextLoad(exercise,plan,block,state.settings).recommendation).toContain('При боли')
  })
  it('недовыполненный или пропущенный бонус не снижает нагрузку и не меняет основной результат',()=>{
    for(const skipped of [false,true]){
      const {session,state,start}=fixture(),end=runToSummary(session,state,start)
      const block=session.exerciseResults[0]!,exercise=exerciseById[block.exerciseId]!,plan=programs[0]!.workoutTemplates[0]!.exercises[0]!
      const recommendation=nextLoad(exercise,plan,block,state.settings),base=clone(block)
      continueSession(session,state,[block.exerciseId],end+30_000)
      const now=session.restEndsAt!;advanceTimer(session,now);session.draftReps=0
      completeSet(session,state,skipped,now+10_000)
      expect(session.activePhase).toBe('summary')
      expect(block.results.filter(r=>!r.isExtra)).toEqual(base.results)
      expect(nextLoad(exercise,plan,block,state.settings)).toEqual(recommendation)
      expect(plannedCompletion(session).complete).toBe(true)
    }
  })
  it('отклоняет повреждённые метки дополнительных подходов в копии',()=>{
    const {session,state,start}=fixture();runToSummary(session,state,start)
    session.exerciseResults[0]!.results[0]!.isExtra=true
    expect(()=>parseImport(exportState(state))).toThrow()
  })
})
