import type { AppState, ExerciseResult, Effort, ProgramEnrollment, ScheduledWorkout, SetResult, WorkoutSession, WorkoutTemplate } from './types'
import { exerciseById } from '../data/exercises'
import { templateById, warmup } from '../data/programs'
import { availableWeights, nextLoad, periodSets } from './progression'
import { uid } from './calendar'
import { quickWorkoutById } from '../data/quickWorkouts'
export const currentResult = (session:WorkoutSession) => session.exerciseResults[session.currentExerciseIndex]!
export const isWarmupSet = (block:ExerciseResult) => block.needsWarmup&&!block.results.some(s=>s.isWarmup)
export const remainingSeconds = (endsAt:number|null, now=Date.now()) => Math.max(0,Math.ceil(((endsAt??now)-now)/1000))
export const elapsedSeconds = (session:WorkoutSession, now=Date.now()) => session.status!=='active'?session.duration:Math.max(0,Math.floor(((session.summaryStartedAt??session.pausedAt??now)-Date.parse(session.startedAt)-session.pausedMs)/1000))
export const plannedSetCount = (block:ExerciseResult) => block.plannedSets??block.sets
export const isExtraSet = (session:WorkoutSession) => {
  const block=currentResult(session)
  return block.plannedSets!==undefined&&session.currentSetIndex>=block.plannedSets
}
export const hasPendingSets = (block:ExerciseResult) => Array.from({length:block.sets},(_,i)=>i+1).some(n=>!block.results.some(r=>!r.isWarmup&&r.setNumber===n))

export function enterSummary(session:WorkoutSession,now=Date.now()):boolean {
  if(session.status!=='active'||(session.activePhase==='summary'&&session.summaryStartedAt!==undefined))return false
  const stoppedAt=session.pausedAt??now
  if(session.activePhase==='summary')session.summaryTimeEstimated=true
  session.duration=elapsedSeconds(session,stoppedAt)
  session.summaryStartedAt=stoppedAt;session.activePhase='summary'
  session.restEndsAt=null;session.restRemaining=null;session.phaseEndsAt=null;session.setEndsAt=null;session.setRemaining=null
  session.paused=false;session.pausedAt=null
  return true
}
export function loadDraft(session:WorkoutSession, state:AppState) {
  const block = currentResult(session)
  if (!block) return
  const warming = isWarmupSet(block)
  session.draftReps = warming ? 6 : block.targetReps
  session.draftRight = session.draftReps
  const weights = availableWeights(exerciseById[block.exerciseId]!,state.settings)
  session.draftWeight = warming ? weights.filter(w=>w<=block.workingWeight*.5).at(-1)??weights[0]! : block.workingWeight
}
export function createSession(state:AppState,enrollment:ProgramEnrollment,scheduled:ScheduledWorkout,now=Date.now()):WorkoutSession {
  const template = templateById[scheduled.workoutTemplateId]!
  return buildSession(state,template,scheduled.week,{enrollmentId:enrollment.id,scheduledId:scheduled.id},now)
}
function buildSession(state:AppState,template:WorkoutTemplate,week:number,context:Pick<WorkoutSession,'enrollmentId'|'scheduledId'|'kind'>,now:number):WorkoutSession {
  const quick=context.kind==='quick'
  const exerciseResults:ExerciseResult[] = template.exercises.map(plan=>{
    const e = exerciseById[plan.exerciseId]!
    const pastSession = [...state.sessions].reverse().find(s=>s.status!=='active'&&(quick||s.kind!=='quick')&&s.exerciseResults.some(r=>r.exerciseId===e.id&&r.results.some(x=>!x.isWarmup)))
    const previous = pastSession?.exerciseResults.find(r=>r.exerciseId===e.id)
    const pastEnrollment = state.enrollments.find(x=>x.id===pastSession?.enrollmentId)
    const pastWeek = pastEnrollment?.scheduledWorkouts.find(x=>x.id===pastSession?.scheduledId)?.week
    const weights=availableWeights(e,state.settings),baseline=previous?.plannedWorkingWeight??previous?.workingWeight??state.settings.initialWeights[e.id]??weights[0]!
    const recommendation = quick?{targetReps:plan.minReps,workingWeight:weights.filter(w=>w<=baseline).at(-1)??weights[0]!,failures:0,recommendation:'Дополнительная тренировка: подберите комфортный вес с запасом 2–3 повторения. Она не меняет нагрузку основной программы.'}:nextLoad(e,plan,previous,state.settings,week===5||pastWeek===5)
    return {...recommendation,exerciseId:e.id,sets:quick?plan.sets:periodSets(plan.sets,week),minReps:plan.minReps,maxReps:plan.maxReps,previousWeight:previous?.plannedWorkingWeight??previous?.workingWeight??null,restSeconds:plan.restSeconds,needsWarmup:e.equipment==='barbell',results:[]}
  })
  const session:WorkoutSession = {id:uid(),...context,workoutTemplateId:template.id,startedAt:new Date(now).toISOString(),duration:0,status:'active',exerciseResults,currentExerciseIndex:0,currentSetIndex:0,activePhase:'warmup',restEndsAt:null,restRemaining:null,phaseEndsAt:now+60_000,warmupIndex:0,paused:false,pausedAt:null,pausedMs:0,draftReps:0,draftRight:0,draftWeight:0,setEndsAt:null,setRemaining:null}
  loadDraft(session,state)
  return session
}
export function startQuickWorkout(state:AppState,templateId:string,now=Date.now()):WorkoutSession {
  const template=quickWorkoutById[templateId]
  if(!template)throw new Error('Выберите короткую тренировку из списка.')
  const active=state.sessions.find(s=>s.status==='active')
  if(active){
    if(active.activePhase!=='summary')throw new Error('Сначала завершите или продолжите начатую тренировку.')
    finishSession(active,state.enrollments.find(en=>en.id===active.enrollmentId),now)
  }
  const session=buildSession(state,template,2,{kind:'quick'},now)
  state.sessions.push(session)
  return session
}
export function startRest(session:WorkoutSession,seconds:number,now=Date.now()) {
  session.activePhase='rest'; session.restEndsAt=now+seconds*1000;session.restRemaining=null
}
export function completeSet(session:WorkoutSession,state:AppState,skipped=false,now=Date.now()) {
  if(session.activePhase!=='exercise'||session.paused) return
  const b = currentResult(session), e=exerciseById[b.exerciseId]!, warming=isWarmupSet(b)
  const key = `${session.id}:${b.exerciseId}:${warming?'warmup':session.currentSetIndex}`
  if(b.results.some(r=>r.id===key)) return
  const target=warming?6:b.targetReps
  const weight=session.draftWeight
  if(!availableWeights(e,state.settings).includes(weight)) throw new Error('Этот вес недоступен. Обновите инвентарь в настройках.')
  const actual = session.draftReps, right=session.draftRight
  if(!Number.isFinite(actual)||actual<0||actual>1000||!Number.isFinite(right)||right<0||right>1000) throw new Error('Укажите результат от 0 до 1000.')
  b.results.push({id:key,exerciseId:e.id,setNumber:warming?0:session.currentSetIndex+1,targetReps:target,actualReps:skipped?0:actual,...(e.unilateral?{actualRepsRight:skipped?0:right}:{}),weight,duration:e.measurementType==='seconds'&&!skipped?actual:0,completed:!skipped,skipped,isWarmup:warming,...(!warming&&b.plannedSets!==undefined&&session.currentSetIndex>=b.plannedSets?{isExtra:true}:{})})
  session.setEndsAt=null;session.setRemaining=null
  if(!warming) b.workingWeight=weight
  if(warming) {loadDraft(session,state);startRest(session,60,now);return}
  if(session.currentSetIndex+1>=b.sets) {
    if(session.kind==='quick'||isExtraSet(session))advanceExercise(session,state,now)
    else session.activePhase='assessment'
    return
  }
  session.currentSetIndex++
  loadDraft(session,state)
  startRest(session,b.restSeconds,now)
}
export function assessExercise(session:WorkoutSession,state:AppState,effort:Effort,now=Date.now()) {
  if(!['assessment','exercise'].includes(session.activePhase)||session.paused) return
  const block=currentResult(session)
  session.setEndsAt=null;session.setRemaining=null
  const extra=isExtraSet(session)
  // Extra work has no difficulty rating. An explicit pain action only records
  // why it was stopped; it never changes the main workout's progression.
  if(extra){if(effort==='pain')block.extraEffort='pain'}
  else if(session.kind!=='quick'){block.effort=effort;block.results.filter(r=>!r.isExtra).forEach(r=>{r.effort=effort})}
  // Skipping or stopping an exercise records every omitted working set explicitly.
  for(let i=extra?block.plannedSets!:0;i<block.sets;i++) if(!block.results.some(r=>!r.isWarmup&&r.setNumber===i+1)) {
    block.results.push({id:`${session.id}:${block.exerciseId}:${i}`,exerciseId:block.exerciseId,setNumber:i+1,targetReps:block.targetReps,actualReps:0,weight:block.workingWeight,duration:0,...((!extra&&session.kind!=='quick')||effort==='pain'?{effort}:{}),completed:false,skipped:true,isWarmup:false,...(block.plannedSets!==undefined&&i>=block.plannedSets?{isExtra:true}:{})})
  }
  advanceExercise(session,state,now)
}
function advanceExercise(session:WorkoutSession,state:AppState,now:number){
  const rest=currentResult(session).restSeconds
  const next=session.exerciseResults.findIndex((candidate,index)=>index>session.currentExerciseIndex&&hasPendingSets(candidate))
  if(next<0){enterSummary(session,now);return}
  session.currentExerciseIndex=next;session.currentSetIndex=session.exerciseResults[next]!.results.filter(r=>!r.isWarmup).length
  loadDraft(session,state)
  startRest(session,rest,now)
}
// Resume old snapshots that were waiting for an extra-work rating without
// inventing an effort value or changing the recorded results.
export function advanceExtraAssessment(session:WorkoutSession,state:AppState,now=Date.now()):boolean {
  if(session.status!=='active'||session.activePhase!=='assessment'||(session.kind!=='quick'&&!isExtraSet(session)))return false
  advanceExercise(session,state,session.pausedAt??now)
  return true
}
export function advanceTimer(session:WorkoutSession,now=Date.now()) {
  if(session.paused) return false
  if(session.setEndsAt!==null&&now>=session.setEndsAt){session.setEndsAt=null;session.setRemaining=0;return true}
  if(session.activePhase==='rest'&&session.restRemaining===null&&session.restEndsAt!==null&&now>=session.restEndsAt) {
    session.activePhase='exercise';session.restEndsAt=null;return true
  }
  if(session.activePhase==='warmup'&&session.phaseEndsAt!==null&&now>=session.phaseEndsAt) {
    const elapsed = Math.floor((now-session.phaseEndsAt)/60_000)+1
    session.warmupIndex+=elapsed
    if(session.warmupIndex>=warmup.length) {session.warmupIndex=warmup.length;session.activePhase='exercise';session.phaseEndsAt=null}
    else session.phaseEndsAt+=elapsed*60_000
    return true
  }
  return false
}
export function togglePause(session:WorkoutSession,now=Date.now()) {
  if(session.status!=='active'||session.activePhase==='summary')return
  if(session.paused) {
    const difference=now-session.pausedAt!
    session.pausedMs+=difference
    if(session.phaseEndsAt!==null)session.phaseEndsAt+=difference
    if(session.restEndsAt!==null)session.restEndsAt+=difference
    if(session.setEndsAt!==null)session.setEndsAt+=difference
    session.paused=false;session.pausedAt=null
  } else {session.paused=true;session.pausedAt=now}
}
export function finishSession(session:WorkoutSession,enrollment:ProgramEnrollment|undefined,now=Date.now()) {
  if(session.status!=='active') return
  if(session.kind!=='quick'&&!enrollment)throw new Error('Не найдена программа этой тренировки.')
  enterSummary(session,now)
  session.duration=elapsedSeconds(session,now)
  session.finishedAt=new Date(session.summaryStartedAt!).toISOString()
  const full=session.exerciseResults.every(b=>b.results.filter(r=>r.completed&&!r.isWarmup&&!r.isExtra).length===plannedSetCount(b))
  session.status=full?'completed':'partial';session.activePhase='summary';session.restEndsAt=null;session.phaseEndsAt=null
  if(session.kind==='quick')return
  const scheduled=enrollment!.scheduledWorkouts.find(s=>s.id===session.scheduledId)!
  scheduled.status=session.status;scheduled.sessionId=session.id
  const next=enrollment!.scheduledWorkouts.find(s=>s.status==='upcoming')
  enrollment!.currentWeek=next?.week??8;enrollment!.currentWorkout=next?.sequence??enrollment!.scheduledWorkouts.length
  if(!next)enrollment!.status='completed'
}
export function setVolume(result:SetResult,exerciseId:string) {
  if(!result.completed||result.isWarmup) return 0
  const e=exerciseById[exerciseId]!
  if(e.equipment==='bodyweight'||e.measurementType==='seconds')return 0
  const reps=e.unilateral?result.actualReps+(result.actualRepsRight??0):result.actualReps
  return reps*result.weight*(e.weightMode==='two-dumbbells'?2:1)
}
export function sessionStats(session:WorkoutSession) {
  const sets=session.exerciseResults.flatMap(b=>b.results).filter(s=>s.completed&&!s.isWarmup)
  return {sets:sets.length,exercises:session.exerciseResults.filter(b=>b.results.some(s=>s.completed&&!s.isWarmup)).length,
    reps:sets.reduce((n,s)=>n+(exerciseById[s.exerciseId]!.measurementType==='reps'?s.actualReps+(s.actualRepsRight??0):0),0),
    volume:sets.reduce((n,s)=>n+setVolume(s,s.exerciseId),0),
    bodyweightReps:sets.filter(s=>exerciseById[s.exerciseId]!.equipment==='bodyweight'&&exerciseById[s.exerciseId]!.measurementType==='reps').reduce((n,s)=>n+s.actualReps,0),
    bodyweightSeconds:sets.filter(s=>exerciseById[s.exerciseId]!.measurementType==='seconds').reduce((n,s)=>n+s.duration,0)}
}
