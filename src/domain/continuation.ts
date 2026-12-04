import type { AppState, WorkoutSession } from './types'
import { enterSummary, hasPendingSets, loadDraft, plannedSetCount, startRest } from './session'
import { exerciseById } from '../data/exercises'

export function continuationOptions(session:WorkoutSession){
  if(session.status!=='active'||session.activePhase!=='summary'||session.kind==='quick')return []
  return session.exerciseResults.filter(block=>{
    if(block.sets>=20||block.extraEffort==='pain'||!['easy','normal'].includes(block.effort??'')||hasPendingSets(block))return false
    const sets=block.results.filter(r=>!r.isWarmup)
    return sets.length>0&&sets.every(r=>r.completed&&!r.skipped&&(r.isExtra&&r.effort===undefined||['easy','normal'].includes(r.effort??''))&&r.actualReps>=r.targetReps&&(!exerciseById[block.exerciseId]!.unilateral||(r.actualRepsRight??0)>=r.targetReps))
  })
}

// One additional set per selected existing exercise; no new exercises or random
// plans. The original target and working weight remain available for progression.
export function continueSession(session:WorkoutSession,state:AppState,exerciseIds:string[],now=Date.now()){
  if(session.status!=='active'||session.activePhase!=='summary')throw new Error('Продолжить тренировку можно с экрана итогов.')
  const selected=new Set(exerciseIds),available=new Set(continuationOptions(session).map(b=>b.exerciseId))
  if(!selected.size||selected.size!==exerciseIds.length||exerciseIds.some(id=>!available.has(id)))throw new Error('Выберите выполненные упражнения с оценкой «Легко» или «Нормально» и достигнутой целью.')
  enterSummary(session,now)
  session.pausedMs+=Math.max(0,now-session.summaryStartedAt!)
  delete session.summaryStartedAt
  for(const block of session.exerciseResults){
    if(!selected.has(block.exerciseId))continue
    block.plannedSets??=block.sets;block.plannedWorkingWeight??=block.workingWeight
    block.sets++
  }
  session.currentExerciseIndex=session.exerciseResults.findIndex(block=>selected.has(block.exerciseId))
  const block=session.exerciseResults[session.currentExerciseIndex]!
  session.currentSetIndex=block.sets-1
  session.paused=false;session.pausedAt=null;session.setEndsAt=null;session.setRemaining=null;session.phaseEndsAt=null
  loadDraft(session,state)
  startRest(session,block.restSeconds,now)
}

export function plannedCompletion(session:WorkoutSession){
  const working=session.exerciseResults.flatMap(b=>b.results).filter(r=>!r.isWarmup)
  const completed=working.filter(r=>r.completed&&!r.isExtra).length
  const total=session.exerciseResults.reduce((sum,b)=>sum+plannedSetCount(b),0)
  return {completed,total,complete:completed===total,extra:working.filter(r=>r.completed&&r.isExtra).length,skipped:working.filter(r=>r.skipped).length}
}
