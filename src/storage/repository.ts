import Dexie, { type Table } from 'dexie'
import type { AppState, Settings } from '../domain/types'
import { programById, previousTemplateIds, templateById } from '../data/programs'
import { exerciseById } from '../data/exercises'
import { equipmentPreset, presetEquipment } from '../data/equipment'
import { isBodyDate, validateBodyProfile, weightReminderOptions } from '../domain/bodyMetrics'
import { quickWorkoutById } from '../data/quickWorkouts'

export const defaultSettings = ():Settings => ({...presetEquipment(),configured:true,equipmentPresetId:equipmentPreset.id,preferredDays:[],sound:true,voice:false,theme:'dark',initialWeights:{},language:'ru'})
export const emptyState = ():AppState => ({schemaVersion:1,revision:0,settings:defaultSettings(),enrollments:[],sessions:[],measurements:[]})
export const clone = <T>(value:T):T => JSON.parse(JSON.stringify(value))
export interface StateRepository { load():Promise<AppState>; save(state:AppState,expectedRevision:number):Promise<void> }
export class LocalRepository implements StateRepository {
  private db: Dexie
  private snapshots: Table<AppState & {id:string},string>
  constructor(name='opora-fitness') {
    this.db=new Dexie(name)
    this.db.version(1).stores({snapshots:'id'})
    this.snapshots=this.db.table('snapshots')
  }
  async load() {const saved=await this.snapshots.get('main'); if(!saved)return emptyState(); const {id,...state}=saved;validateState(state);return state}
  async save(state:AppState,expectedRevision:number) {
    await this.db.transaction('rw',this.snapshots,async()=>{
      const current=await this.snapshots.get('main')
      if((current?.revision??0)!==expectedRevision)throw new Error('Данные изменены в другой вкладке. Обновите страницу перед продолжением.')
      await this.snapshots.put({...clone(state),id:'main'})
    })
  }
  close(){this.db.close()}
}
function assert(condition:unknown,message='Файл содержит некорректные данные.'):asserts condition {if(!condition)throw new Error(message)}
const object = (x:any) => x!==null&&typeof x==='object'&&!Array.isArray(x)
const number = (x:any,max=1e9) => typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=max
const integer = (x:any,max=1e9) => number(x,max)&&Number.isInteger(x)
const string = (x:any) => typeof x==='string'&&x.length>0&&x.length<500
const date = (x:any) => typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&!Number.isNaN(Date.parse(x))&&new Date(`${x}T12:00:00Z`).toISOString().slice(0,10)===x
const timestamp = (x:any) => typeof x==='string'&&Number.isFinite(Date.parse(x))
const boolean = (x:any) => typeof x==='boolean'
const nullableNumber = (x:any) => x===null||number(x,1e15)
const unique = (items:any[]) => new Set(items).size===items.length
export function validateSettings(s:any):asserts s is Settings {
  assert(object(s),'Настройки отсутствуют.')
  assert(s.language===undefined||s.language==='ru'||s.language==='en')
  if(s.bodyProfile!==undefined)validateBodyProfile(s.bodyProfile)
  assert(s.weightReminderDays===undefined||weightReminderOptions.some(days=>days===s.weightReminderDays))
  assert(s.bodyReminderSnoozedUntil===undefined||isBodyDate(s.bodyReminderSnoozedUntil))
  assert(boolean(s.configured)&&boolean(s.sound)&&boolean(s.voice)&&['dark','light'].includes(s.theme))
  assert(s.equipmentPresetId===undefined||['wb-26703378','custom'].includes(s.equipmentPresetId))
  assert(['kg','lb'].includes(s.weightUnit)&&number(s.barbellWeight,100)&&s.barbellWeight>0)
  assert(Array.isArray(s.availablePlates)&&s.availablePlates.length<=12)
  assert(s.availablePlates.every((p:any)=>object(p)&&number(p.weight,50)&&p.weight>0&&integer(p.count,20)))
  assert(Array.isArray(s.availableDumbbellWeights)&&s.availableDumbbellWeights.length>0&&s.availableDumbbellWeights.length<=100&&s.availableDumbbellWeights.every((w:any)=>number(w,200)&&w>0)&&unique(s.availableDumbbellWeights))
  assert(Array.isArray(s.preferredDays)&&s.preferredDays.length<=7&&unique(s.preferredDays)&&s.preferredDays.every((d:any)=>integer(d,6)))
  assert(object(s.initialWeights)&&Object.entries(s.initialWeights).every(([id,w])=>exerciseById[id]&&number(w,1000)))
}
export function validateState(s:any):asserts s is AppState {
  assert(object(s)&&s.schemaVersion===1,'Неподдерживаемый формат резервной копии.')
  assert(integer(s.revision)); validateSettings(s.settings)
  assert(Array.isArray(s.enrollments)&&s.enrollments.length<=1000&&Array.isArray(s.sessions)&&s.sessions.length<=20000&&Array.isArray(s.measurements)&&s.measurements.length<=20000)
  assert(unique(s.enrollments.map((e:any)=>e.id))&&unique(s.sessions.map((e:any)=>e.id)))
  assert(s.enrollments.filter((e:any)=>e.status==='active').length<=1&&s.sessions.filter((e:any)=>e.status==='active').length<=1)
  for(const en of s.enrollments){
    assert(object(en)&&string(en.id)&&programById[en.programId]&&date(en.startedAt)&&['active','completed','archived'].includes(en.status)&&integer(en.currentWeek,8)&&en.currentWeek>=1)
    const p=programById[en.programId]!
    assert(integer(en.currentWorkout,p.durationWeeks*p.workoutsPerWeek)&&en.currentWorkout>=1)
    assert(Array.isArray(en.scheduledWorkouts)&&en.scheduledWorkouts.length===p.durationWeeks*p.workoutsPerWeek&&unique(en.scheduledWorkouts.map((w:any)=>w.id)))
    en.scheduledWorkouts.forEach((w:any,i:number)=>{
      const recipe=p.workoutTemplates[i%p.workoutsPerWeek]!
      assert(object(w)&&string(w.id)&&date(w.date)&&string(w.workoutTemplateId)&&templateById[w.workoutTemplateId]&&w.sequence===i+1&&w.week===Math.floor(i/p.workoutsPerWeek)+1&&(w.workoutTemplateId===recipe.id||w.workoutTemplateId===previousTemplateIds[recipe.id])&&['upcoming','completed','partial'].includes(w.status))
      if(i>0)assert(w.date>en.scheduledWorkouts[i-1].date,'В календаре нарушена последовательность занятий.')
      if(p.fixedSchedule)assert(p.schedule.includes(new Date(`${w.date}T12:00:00Z`).getUTCDay()),'Занятия этой программы должны приходиться на будние дни.')
      if(w.sessionId)assert(s.sessions.some((x:any)=>x.id===w.sessionId&&x.kind!=='quick'&&x.enrollmentId===en.id&&x.scheduledId===w.id))
    })
  }
  for(const session of s.sessions){
    assert(object(session)&&string(session.id)&&templateById[session.workoutTemplateId]&&timestamp(session.startedAt)&&(!session.finishedAt||timestamp(session.finishedAt)))
    assert(['active','completed','partial'].includes(session.status)&&['warmup','exercise','rest','assessment','summary'].includes(session.activePhase))
    const en=s.enrollments.find((e:any)=>e.id===session.enrollmentId)
    const scheduled=en?.scheduledWorkouts.find((w:any)=>w.id===session.scheduledId)
    assert(session.kind===undefined||session.kind==='quick')
    if(session.kind==='quick')assert(quickWorkoutById[session.workoutTemplateId]&&session.enrollmentId===undefined&&session.scheduledId===undefined)
    else{
      assert(!quickWorkoutById[session.workoutTemplateId]&&scheduled&&scheduled.workoutTemplateId===session.workoutTemplateId&&scheduled.sessionId===session.id)
      assert(session.status==='active'?scheduled.status==='upcoming':scheduled.status===session.status)
    }
    assert(Array.isArray(session.exerciseResults)&&session.exerciseResults.length===templateById[session.workoutTemplateId]!.exercises.length)
    assert(integer(session.currentExerciseIndex,session.exerciseResults.length-1)&&integer(session.currentSetIndex,20)&&integer(session.warmupIndex,6))
    assert(boolean(session.paused)&&nullableNumber(session.pausedAt)&&nullableNumber(session.restEndsAt)&&nullableNumber(session.restRemaining)&&nullableNumber(session.phaseEndsAt)&&number(session.pausedMs,1e15)&&number(session.duration))
    assert(number(session.draftReps,1000)&&number(session.draftRight,1000)&&number(session.draftWeight,1000))
    assert(nullableNumber(session.setEndsAt)&&nullableNumber(session.setRemaining))
    assert(session.summaryStartedAt===undefined||(number(session.summaryStartedAt,1e15)&&session.activePhase==='summary'&&!session.paused&&session.pausedAt===null))
    assert(session.summaryTimeEstimated===undefined||boolean(session.summaryTimeEstimated))
    if(session.paused)assert(session.pausedAt!==null)
    if(session.status!=='active')assert(timestamp(session.finishedAt))
    if(session.activePhase==='rest')assert(session.restEndsAt!==null||session.restRemaining!==null)
    if(session.activePhase==='warmup')assert(session.phaseEndsAt!==null&&session.warmupIndex<6)
    session.exerciseResults.forEach((b:any,i:number)=>{
      const plan=templateById[session.workoutTemplateId]!.exercises[i]!
      assert(object(b)&&b.exerciseId===plan.exerciseId&&integer(b.sets,20)&&b.sets>=1&&number(b.targetReps,1000)&&number(b.workingWeight,1000)&&number(b.minReps,1000)&&number(b.maxReps,1000)&&nullableNumber(b.previousWeight)&&integer(b.restSeconds,600)&&boolean(b.needsWarmup)&&integer(b.failures)&&typeof b.recommendation==='string')
      assert(!b.effort||['easy','normal','hard','failed','pain'].includes(b.effort))
      assert((b.plannedSets===undefined)===(b.plannedWorkingWeight===undefined))
      assert(b.plannedSets===undefined||(integer(b.plannedSets,b.sets)&&b.plannedSets>=1&&number(b.plannedWorkingWeight,1000)))
      assert(b.extraEffort===undefined||(b.plannedSets!==undefined&&['easy','normal','hard','failed','pain'].includes(b.extraEffort)))
      assert(Array.isArray(b.results)&&b.results.length<=b.sets+1&&unique(b.results.map((r:any)=>r.id)))
      for(const r of b.results)assert(object(r)&&string(r.id)&&r.exerciseId===b.exerciseId&&integer(r.setNumber,b.sets)&&number(r.targetReps,1000)&&number(r.actualReps,1000)&&(r.actualRepsRight===undefined||number(r.actualRepsRight,1000))&&number(r.weight,1000)&&number(r.duration,1000)&&boolean(r.completed)&&boolean(r.skipped)&&r.completed!==r.skipped&&boolean(r.isWarmup)&&(!r.effort||['easy','normal','hard','failed','pain'].includes(r.effort)))
      assert(unique(b.results.filter((r:any)=>!r.isWarmup).map((r:any)=>r.setNumber)))
      for(const r of b.results){
        assert(r.isWarmup?r.setNumber===0:r.setNumber>=1)
        assert(r.isExtra===undefined||boolean(r.isExtra))
        assert(!r.isExtra||(!r.isWarmup&&b.plannedSets!==undefined&&r.setNumber>b.plannedSets))
        if(b.plannedSets!==undefined)assert(Boolean(r.isExtra)===(!r.isWarmup&&r.setNumber>b.plannedSets))
      }
    })
  }
  for(const m of s.measurements)assert(object(m)&&string(m.id)&&date(m.date)&&number(m.weight,500)&&m.weight>0)
}
export function exportState(state:AppState) {return JSON.stringify({format:'opora-backup',version:1,exportedAt:new Date().toISOString(),data:state},null,2)}
export function parseImport(text:string):AppState {
  assert(text.length<25_000_000,'Размер файла превышает 25 МБ.')
  let payload:any
  try{payload=JSON.parse(text)}catch{throw new Error('Не удалось прочитать JSON. Выберите резервную копию приложения.')}
  assert(payload?.format==='opora-backup'&&payload?.version===1,'Это не резервная копия приложения.')
  validateState(payload.data)
  return clone(payload.data)
}
