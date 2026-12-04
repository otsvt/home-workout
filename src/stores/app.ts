import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import type { AppState, Effort, Settings, ProgramBodySetup } from '../domain/types'
import { LocalRepository, clone, emptyState, exportState, parseImport, validateSettings, validateState } from '../storage/repository'
import { addDays, createEnrollment, dateKey, reschedule, uid } from '../domain/calendar'
import { upsertMeasurement, validateBodyProfile, weightReminderOptions } from '../domain/bodyMetrics'
import { programById } from '../data/programs'
import { assessExercise, advanceExtraAssessment, advanceTimer, completeSet, createSession, currentResult, enterSummary, finishSession, startQuickWorkout, togglePause } from '../domain/session'
import { continueSession } from '../domain/continuation'
import { migrateEquipment, withEquipmentPreset } from '../domain/equipment'
import { setLocale, type Language } from '../i18n'
import { updateUpcomingPrograms } from '../domain/programUpdates'

const repository = new LocalRepository()
export const useAppStore = defineStore('app',()=>{
  const state=ref<AppState>(emptyState()),ready=ref(false),busy=ref(false),error=ref(''),notice=ref(''),fatal=ref(false)
  const enrollment=computed(()=>state.value.enrollments.find(e=>e.status==='active')??[...state.value.enrollments].reverse().find(e=>e.status==='completed'))
  const program=computed(()=>enrollment.value?programById[enrollment.value.programId]:undefined)
  const active=computed(()=>state.value.sessions.find(s=>s.status==='active'))
  const next=computed(()=>enrollment.value?.scheduledWorkouts.find(s=>s.status==='upcoming'))
  async function init(){try{
    const loaded=await repository.load()
    const migrated=migrateEquipment(loaded.settings,loaded.sessions.some(s=>s.status==='active'))
    const updated=updateUpcomingPrograms(loaded)
    let normalized=false
    for(const session of loaded.sessions){
      normalized=advanceExtraAssessment(session,loaded)||normalized
      if(session.status==='active'&&session.activePhase==='summary')normalized=enterSummary(session)||normalized
    }
    if(migrated||updated||normalized){const revision=loaded.revision;if(migrated)loaded.settings=migrated;loaded.revision++;validateState(loaded);await repository.save(loaded,revision)}
    state.value=loaded;applyPreferences();ready.value=true
  }catch(e){fatal.value=true;error.value=`Не удалось открыть хранилище. Данные не перезаписаны. ${e instanceof Error?e.message:''}`}}
  function applyPreferences(){document.documentElement.dataset.theme=state.value.settings.theme;setLocale(state.value.settings.language??'ru')}
  async function change(fn:(draft:AppState)=>void, message='') {
    if(busy.value||!ready.value)return false
    busy.value=true;error.value=''
    try{
      const draft=clone(state.value),revision=state.value.revision
      fn(draft);draft.revision=revision+1;validateState(draft)
      await repository.save(draft,revision)
      state.value=draft;applyPreferences();if(message)notice.value=message
      return true
    }catch(e){error.value=e instanceof Error?e.message:'Не удалось сохранить данные. Проверьте доступ к хранилищу браузера.';return false}
    finally{busy.value=false}
  }
  async function configure(settings:Settings){validateSettings(settings);return change(s=>{s.settings=clone(settings)},'Настройки сохранены')}
  const setLanguage=(language:Language)=>change(s=>{s.settings.language=language})
  const restoreEquipmentPreset=()=>change(s=>{
    if(s.sessions.some(session=>session.status==='active'))throw new Error('Сначала завершите текущую тренировку.')
    s.settings=withEquipmentPreset(s.settings)
  },'Исходные веса восстановлены')
  async function enroll(programId:string,days:number[],start:string,body:ProgramBodySetup) {
    return change(s=>{
      if(s.sessions.some(x=>x.status==='active'))throw new Error('Сначала завершите текущую тренировку.')
      const profile={heightCm:body.heightCm,age:body.age,updatedOn:dateKey()}
      validateBodyProfile(profile)
      s.measurements=upsertMeasurement(s.measurements,body.weightKg,dateKey(),uid(),dateKey())
      s.settings.bodyProfile=profile
      delete s.settings.bodyReminderSnoozedUntil
      s.enrollments.filter(e=>e.status==='active').forEach(e=>e.status='archived')
      s.settings.preferredDays=[...days]
      s.enrollments.push(createEnrollment(programById[programId]!,start,days))
    },'Программа начата. Календарь готов.')
  }
  async function start(){return change(s=>{
    if(s.sessions.some(x=>x.status==='active'))return
    if(!s.settings.configured)throw new Error('Сначала укажите доступный инвентарь в настройках.')
    const en=s.enrollments.find(e=>e.status==='active'),scheduled=en?.scheduledWorkouts.find(w=>w.status==='upcoming')
    if(!en||!scheduled)throw new Error('Сначала выберите программу.')
    const currentProgram=programById[en.programId]!
    if(scheduled.date!==dateKey()) reschedule(en,scheduled.id,dateKey(),currentProgram.fixedSchedule?currentProgram.schedule:s.settings.preferredDays.length?s.settings.preferredDays:currentProgram.schedule,dateKey(),currentProgram.fixedSchedule)
    const session=createSession(s,en,scheduled);scheduled.sessionId=session.id;s.sessions.push(session)
  })}
  async function sessionAction(fn:(session:NonNullable<typeof active.value>,state:AppState)=>void) {return change(s=>{const session=s.sessions.find(x=>x.status==='active');if(session){fn(session,s);advanceExtraAssessment(session,s)}})}
  const complete=(skipped=false)=>sessionAction((session,s)=>completeSet(session,s,skipped))
  const assess=(effort:Effort)=>sessionAction((session,s)=>assessExercise(session,s,effort))
  const pause=()=>sessionAction(s=>togglePause(s))
  const continueWorkout=(exerciseIds:string[])=>sessionAction((session,s)=>continueSession(session,s,exerciseIds))
  const startQuick=(templateId:string)=>change(s=>{startQuickWorkout(s,templateId)})
  const tick=async()=>{
    const session=active.value
    if(!session||busy.value)return false
    const now=Date.now()
    if(session.activePhase==='summary')return session.summaryStartedAt===undefined?sessionAction(s=>{enterSummary(s,now)}):false
    if(session.paused)return false
    if((session.setEndsAt!==null&&now>=session.setEndsAt)||(session.activePhase==='rest'&&session.restRemaining===null&&session.restEndsAt!==null&&now>=session.restEndsAt)||(session.activePhase==='warmup'&&session.phaseEndsAt!==null&&now>=session.phaseEndsAt))return sessionAction(s=>{advanceTimer(s,now)})
    return false
  }
  const finish=()=>sessionAction((session,s)=>{
    finishSession(session,s.enrollments.find(e=>e.id===session.enrollmentId)!)
    const migrated=migrateEquipment(s.settings,false)
    if(migrated)s.settings=migrated
  })
  const move=(scheduledId:string,date:string)=>change(s=>{
    const en=s.enrollments.find(e=>e.status==='active')
    if(!en)throw new Error('Нет активной программы.')
    const currentProgram=programById[en.programId]!
    reschedule(en,scheduledId,date,currentProgram.fixedSchedule?currentProgram.schedule:s.settings.preferredDays.length?s.settings.preferredDays:currentProgram.schedule,dateKey(),currentProgram.fixedSchedule)
  },'Календарь перенесён с сохранением порядка занятий')
  async function importData(text:string) {
    const imported=parseImport(text)
    return change(s=>{const revision=s.revision;Object.assign(s,imported);s.revision=revision;updateUpcomingPrograms(s);for(const session of s.sessions){advanceExtraAssessment(session,s);if(session.status==='active'&&session.activePhase==='summary')enterSummary(session)}},'Резервная копия восстановлена')
  }
  const reset=()=>change(s=>{const settings=s.settings,revision=s.revision;Object.assign(s,emptyState(),{settings,revision})},'Прогресс удалён. Инвентарь и настройки сохранены.')
  const addMeasurement=(weight:number,date:string)=>change(s=>{
    s.measurements=upsertMeasurement(s.measurements,weight,date,uid(),dateKey())
    delete s.settings.bodyReminderSnoozedUntil
  },'Замер сохранён')
  const saveBodyProfile=(heightCm:number,age:number)=>change(s=>{
    const profile={heightCm,age,updatedOn:dateKey()};validateBodyProfile(profile)
    s.settings.bodyProfile=profile;delete s.settings.bodyReminderSnoozedUntil
  },'Рост и возраст сохранены')
  const setWeightReminder=(days:number)=>change(s=>{
    if(!weightReminderOptions.some(value=>value===days))throw new Error('Выберите частоту напоминаний из списка.')
    s.settings.weightReminderDays=days;delete s.settings.bodyReminderSnoozedUntil
  },'Напоминания сохранены')
  const snoozeBodyReminder=()=>change(s=>{s.settings.bodyReminderSnoozedUntil=addDays(dateKey(),1)})
  return {state,ready,busy,error,notice,fatal,enrollment,program,active,next,init,change,configure,setLanguage,restoreEquipmentPreset,enroll,start,sessionAction,complete,assess,pause,continueWorkout,startQuick,tick,finish,move,importData,reset,addMeasurement,saveBodyProfile,setWeightReminder,snoozeBodyReminder,exportData:()=>exportState(state.value),currentResult}
})
