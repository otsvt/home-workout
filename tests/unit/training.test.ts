import { describe, expect, it } from 'vitest'
import { programs } from '../../src/data/programs'
import { exercises, exerciseById } from '../../src/data/exercises'
import { addDays, createEnrollment, reschedule, weekDates } from '../../src/domain/calendar'
import { availableWeights, nextLoad, periodSets } from '../../src/domain/progression'
import { advanceTimer, assessExercise, completeSet, createSession, currentResult, elapsedSeconds, finishSession, remainingSeconds, sessionStats, startRest, togglePause } from '../../src/domain/session'
import { clone, emptyState, exportState, LocalRepository, parseImport, validateSettings } from '../../src/storage/repository'
import type { ExerciseResult, Settings } from '../../src/domain/types'
import { estimateWorkoutDuration, workoutTiming } from '../../src/domain/duration'
import { equipmentPreset } from '../../src/data/equipment'
import { migrateEquipment, withEquipmentPreset } from '../../src/domain/equipment'

function testSettings():Settings {
  return {...emptyState().settings,equipmentPresetId:'custom',barbellWeight:20,
    availablePlates:[{weight:1.25,count:2},{weight:2.5,count:2},{weight:5,count:2}],
    availableDumbbellWeights:[2,4,6,8,10]}
}

function fixture(program=programs[0]!,week=1){
  const state=emptyState();state.settings=testSettings()
  const enrollment=createEnrollment(program,'2026-11-30');state.enrollments.push(enrollment)
  const scheduled=enrollment.scheduledWorkouts[(week-1)*program.workoutsPerWeek]!
  const session=createSession(state,enrollment,scheduled,1_800_000_000_000)
  scheduled.sessionId=session.id;state.sessions.push(session)
  return {state,enrollment,session,scheduled}
}
function previous(overrides:Partial<ExerciseResult>={}):ExerciseResult {
  return {exerciseId:'floor-press',targetReps:8,workingWeight:10,sets:3,minReps:8,maxReps:12,previousWeight:null,restSeconds:120,needsWarmup:false,effort:'normal',recommendation:'',failures:0,results:Array.from({length:3},(_,i)=>({id:`set-${i}`,exerciseId:'floor-press',setNumber:i+1,targetReps:8,actualReps:8,weight:10,duration:0,completed:true,skipped:false,isWarmup:false})),...overrides}
}
describe('Готовые программы и календарь',()=>{
  it.each(programs)('$name — полный цикл на 8 недель',p=>{
    const en=createEnrollment(p,'2026-11-30')
    expect(en.scheduledWorkouts).toHaveLength(p.durationWeeks*p.workoutsPerWeek)
    expect(new Set(en.scheduledWorkouts.map(w=>w.date)).size).toBe(en.scheduledWorkouts.length)
    for(let week=1;week<=8;week++)expect(en.scheduledWorkouts.filter(w=>w.week===week)).toHaveLength(p.workoutsPerWeek)
    expect(en.scheduledWorkouts.at(-1)!.date<='2027-01-24').toBe(true)
    expect(new Set(p.workoutTemplates.map(t=>JSON.stringify(t.exercises))).size).toBe(p.workoutsPerWeek)
  })
  it.each(programs)('$name содержит все три типа нагрузки и разрешённое оборудование',p=>{
    const equipment=new Set(p.workoutTemplates.flatMap(t=>t.exercises.map(e=>exerciseById[e.exerciseId]!.equipment)))
    expect([...equipment].sort()).toEqual(['barbell','bodyweight','dumbbell'])
    expect(p.workoutTemplates.every(t=>t.exercises.every(e=>!!exerciseById[e.exerciseId]))).toBe(true)
    for(const e of exercises)expect(['barbell','dumbbell','bodyweight']).toContain(e.equipment)
    expect(exercises.some(e=>/скамь|турник|брусь|стойк|тренаж[её]р|гиря|резинк/.test(e.name.toLowerCase()))).toBe(false)
  })
  it('переносит последующие занятия без изменения последовательности и двойной нагрузки',()=>{
    const en=createEnrollment(programs[0]!,'2026-11-30'),ids=en.scheduledWorkouts.map(w=>w.id)
    reschedule(en,ids[0]!,'2026-12-08',[1,3,5],'2026-11-30')
    expect(en.scheduledWorkouts[0]!.date).toBe('2026-12-08')
    expect(en.scheduledWorkouts[1]!.date).toBe('2026-12-09')
    expect(en.scheduledWorkouts.map(w=>w.id)).toEqual(ids)
    expect(new Set(en.scheduledWorkouts.map(w=>w.date)).size).toBe(24)
    expect(en.scheduledWorkouts.every(w=>w.status==='upcoming')).toBe(true)
  })
  it('запрещает перенос начатого занятия и нарушение порядка',()=>{
    const {enrollment,scheduled}=fixture()
    expect(()=>reschedule(enrollment,scheduled.id,'2026-12-01',[1,3,5],'2026-11-30')).toThrow()
    const en=createEnrollment(programs[0]!,'2026-11-30')
    expect(()=>reschedule(en,en.scheduledWorkouts[1]!.id,'2026-11-30',[1,3,5],'2026-11-30')).toThrow()
  })
  it('вычисляет недели в локальных календарных датах',()=>{
    expect(weekDates('2026-12-06')).toEqual(['2026-11-30','2026-12-01','2026-12-02','2026-12-03','2026-12-04','2026-12-05','2026-12-06'])
    expect(addDays('2026-12-31',1)).toBe('2027-01-01')
  })
  it('пятидневка содержит 40 занятий только по будням',()=>{
    const p=programs.find(p=>p.id==='five-day')!,en=createEnrollment(p,'2026-11-30')
    expect(en.scheduledWorkouts).toHaveLength(40)
    expect(p.schedule).toEqual([1,2,3,4,5])
    expect(en.scheduledWorkouts.every(w=>![0,6].includes(new Date(`${w.date}T12:00:00`).getDay()))).toBe(true)
    expect(()=>createEnrollment(p,'2026-11-30',[1,2,3,4,6])).toThrow('выходные')
    expect(()=>reschedule(en,en.scheduledWorkouts[0]!.id,'2026-12-05',p.schedule,'2026-11-30',true)).toThrow('выходные')
    reschedule(en,en.scheduledWorkouts[0]!.id,'2026-12-04',p.schedule,'2026-11-30',true)
    expect(en.scheduledWorkouts[1]!.date).toBe('2026-12-07')
  })
  it('время пятидневки учитывает разминку, отдых, обе стороны и смену весов',()=>{
    const p=programs.find(p=>p.id==='five-day')!
    for(const [index,t] of p.workoutTemplates.entries()){
      const timing=workoutTiming(t,2)
      expect(timing.totalSeconds/60).toBeGreaterThanOrEqual(55)
      if([0,2,4].includes(index))expect(timing.totalSeconds/60).toBeGreaterThan(80)
      else expect(timing.totalSeconds/60).toBeLessThanOrEqual(65)
      expect(timing.warmupSeconds).toBeGreaterThanOrEqual(360)
      expect(timing.restSeconds).toBeGreaterThan(1000)
      expect(estimateWorkoutDuration(t,1)).toBeLessThan(estimateWorkoutDuration(t,2))
      expect(estimateWorkoutDuration(t,5)).toBe(estimateWorkoutDuration(t,1))
    }
  })
})
describe('Прогрессия',()=>{
  const e=exerciseById['floor-press']!,plan=programs[0]!.workoutTemplates[0]!.exercises[1]!,settings=testSettings()
  it('начинает с нижней границы и минимального доступного веса',()=>{
    expect(nextLoad(e,plan,undefined,settings)).toMatchObject({targetReps:8,workingWeight:2})
  })
  it('сначала увеличивает повторения',()=>{expect(nextLoad(e,plan,previous(),settings)).toMatchObject({targetReps:9,workingWeight:10})})
  it('на верхней границе выбирает минимальный доступный шаг и возвращает нижнюю цель',()=>{
    const p=previous({targetReps:12});p.results.forEach(r=>r.actualReps=12)
    expect(nextLoad(e,plan,p,{...settings,availableDumbbellWeights:[10,10.5,11]})).toMatchObject({targetReps:8,workingWeight:10.5})
  })
  it('блокирует чрезмерный шаг',()=>{
    const p=previous({targetReps:12});p.results.forEach(r=>r.actualReps=12)
    expect(nextLoad(e,plan,p,{...settings,availableDumbbellWeights:[10,12]})).toMatchObject({targetReps:12,workingWeight:10})
  })
  it('не повышает при пропуске, тяжёлом усилии, боли и недовыполнении',()=>{
    for(const effort of ['hard','failed','pain'] as const)expect(nextLoad(e,plan,previous({effort}),settings).targetReps).toBe(8)
    const p=previous();p.results[0]!.actualReps=7
    expect(nextLoad(e,plan,p,settings).targetReps).toBe(8)
    p.results[0]!.skipped=true;p.results[0]!.completed=false
    expect(nextLoad(e,plan,p,settings).targetReps).toBe(8)
  })
  it('после повторной неудачи предлагает снизить вес',()=>{expect(nextLoad(e,plan,previous({effort:'failed',failures:1}),settings).recommendation).toContain('снижение')})
  it('не повышает цель, если часть подходов выполнена с меньшим весом',()=>{
    const p=previous();p.results[0]!.weight=8
    expect(nextLoad(e,plan,p,settings).targetReps).toBe(8)
  })
  it('не повышает нагрузку на восстановительной неделе',()=>{
    expect(nextLoad(e,plan,previous(),settings,true)).toMatchObject({targetReps:8,workingWeight:10})
    expect([1,2,5,6].map(w=>periodSets(3,w))).toEqual([2,3,2,3])
    expect(periodSets(1,1)).toBe(1)
  })
  it('не увеличивает собственный вес выше верхней границы',()=>{
    const p=previous({exerciseId:'pushup',targetReps:15,workingWeight:0});p.results.forEach(r=>r.actualReps=15)
    expect(nextLoad(exerciseById.pushup!,programs[0]!.workoutTemplates[0]!.exercises[4]!,p,settings)).toMatchObject({targetReps:15,workingWeight:0})
  })
  it('проверяет обе стороны перед повышением',()=>{
    const p=previous({exerciseId:'single-row',targetReps:10});p.results.forEach(r=>{r.actualReps=10;r.actualRepsRight=9})
    expect(nextLoad(exerciseById['single-row']!,programs[0]!.workoutTemplates[2]!.exercises[3]!,p,settings).targetReps).toBe(10)
  })
  it('штанга использует только симметричные пары имеющихся блинов',()=>{
    expect(availableWeights(exerciseById.deadlift!,{...settings,barbellWeight:20,availablePlates:[{weight:1.25,count:3},{weight:5,count:2}]})).toEqual([20,22.5,30,32.5])
  })
})
describe('Тренировочный цикл',()=>{
  it('проходит разминку, все подходы, отдых, оценки и сохраняет результат один раз',()=>{
    const {state,enrollment,session,scheduled}=fixture()
    let now=Date.parse(session.startedAt)
    expect(session.activePhase).toBe('warmup')
    advanceTimer(session,now+360_000);expect(session.activePhase).toBe('exercise')
    for(let guard=0;session.activePhase!=='summary'&&guard<100;guard++){
      now+=200_000
      if(session.activePhase==='exercise')completeSet(session,state,false,now)
      else if(session.activePhase==='rest')advanceTimer(session,session.restEndsAt!)
      else if(session.activePhase==='assessment')assessExercise(session,state,'normal',now)
    }
    expect(session.activePhase).toBe('summary')
    expect(sessionStats(session).sets).toBe(9)
    expect(session.exerciseResults[2]!.results.filter(r=>r.isWarmup)).toHaveLength(1)
    finishSession(session,enrollment,now)
    const finishedAt=session.finishedAt
    finishSession(session,enrollment,now+1000)
    expect(session.finishedAt).toBe(finishedAt)
    expect(session.status).toBe('completed');expect(scheduled.status).toBe('completed');expect(enrollment.currentWorkout).toBe(2)
    const restored=parseImport(exportState(state))
    expect(restored.sessions[0]).toEqual(session)
  })
  it('не отмечает подход после окончания отдыха и защищает от двойного нажатия',()=>{
    const {state,session}=fixture();session.activePhase='exercise'
    completeSet(session,state,false,1000);completeSet(session,state,false,1001)
    expect(currentResult(session).results).toHaveLength(1)
    expect(session.activePhase).toBe('rest')
    advanceTimer(session,session.restEndsAt!)
    expect(session.activePhase).toBe('exercise');expect(currentResult(session).results).toHaveLength(1)
  })
  it('восстанавливает активное занятие и таймер по временной отметке',()=>{
    const {state,session}=fixture();session.activePhase='exercise';completeSet(session,state,false,1000)
    const restored=parseImport(exportState(state)).sessions[0]!
    expect(restored.currentSetIndex).toBe(1);expect(remainingSeconds(restored.restEndsAt,11000)).toBe(110)
    advanceTimer(restored,restored.restEndsAt!+10000)
    expect(restored.activePhase).toBe('exercise')
  })
  it('останавливает время отдыха и длительность при общей паузе',()=>{
    const {session}=fixture();const start=Date.parse(session.startedAt);startRest(session,120,start)
    togglePause(session,start+10000);advanceTimer(session,start+200000)
    expect(session.activePhase).toBe('rest');expect(elapsedSeconds(session,start+200000)).toBe(10)
    togglePause(session,start+200000)
    expect(remainingSeconds(session.restEndsAt,start+200000)).toBe(110)
  })
  it('сохраняет таймер удержания и не завершает подход автоматически',()=>{
    const {state,session}=fixture();session.activePhase='exercise';session.setEndsAt=10000
    const restored=parseImport(exportState(state)).sessions[0]!
    advanceTimer(restored,10000)
    expect(restored.setRemaining).toBe(0);expect(currentResult(restored).results).toHaveLength(0)
  })
  it('явно фиксирует пропуски и частично выполненное занятие',()=>{
    const {session,state,enrollment,scheduled}=fixture();session.activePhase='exercise'
    assessExercise(session,state,'pain')
    expect(session.exerciseResults[0]!.results.every(r=>r.skipped&&r.effort==='pain')).toBe(true)
    finishSession(session,enrollment)
    expect(session.status).toBe('partial');expect(scheduled.status).toBe('partial')
    expect(sessionStats(session).volume).toBe(0)
  })
  it('учитывает остановку из-за боли даже без выполненных рабочих подходов',()=>{
    const {state,session,enrollment}=fixture();session.activePhase='exercise'
    assessExercise(session,state,'pain');finishSession(session,enrollment)
    const next=createSession(state,enrollment,enrollment.scheduledWorkouts[3]!)
    expect(next.exerciseResults[0]!.recommendation).toContain('При боли')
  })
  it('различает одну гантель, две гантели, стороны и собственный вес',()=>{
    const {session,state}=fixture();session.activePhase='exercise'
    session.draftWeight=4;session.draftReps=10;completeSet(session,state)
    expect(sessionStats(session).volume).toBe(40)
    const b=session.exerciseResults[1]!;session.currentExerciseIndex=1;session.currentSetIndex=0;session.activePhase='exercise';session.draftReps=8;session.draftWeight=4
    completeSet(session,state);expect(sessionStats(session).volume).toBe(104)
    const unilateral=fixture(programs[0]!,1);unilateral.session.exerciseResults[0]!.exerciseId='single-row';unilateral.session.activePhase='exercise';unilateral.session.draftWeight=4;unilateral.session.draftReps=10;unilateral.session.draftRight=8
    completeSet(unilateral.session,unilateral.state);expect(sessionStats(unilateral.session).volume).toBe(72)
  })
})
describe('IndexedDB и резервные копии',()=>{
  it('сохраняет и открывает активную тренировку через новый экземпляр хранилища',async()=>{
    const name=`test-${crypto.randomUUID()}`,a=new LocalRepository(name),{state,session}=fixture()
    session.activePhase='exercise';completeSet(session,state,false,Date.now());state.revision=1
    await a.save(state,0);a.close()
    const b=new LocalRepository(name),loaded=await b.load();expect(loaded.sessions[0]).toEqual(session);b.close()
  })
  it('защищает от перезаписи из устаревшей вкладки',async()=>{
    const repo=new LocalRepository(`test-${crypto.randomUUID()}`),s=emptyState();s.revision=1;await repo.save(s,0)
    await expect(repo.save(s,0)).rejects.toThrow('другой вкладке');repo.close()
  })
  it('экспорт и импорт сохраняют все данные',()=>{const {state}=fixture();expect(parseImport(exportState(state))).toEqual(state)})
  it('пятидневка сохраняется и импортируется после 32-го занятия',()=>{
    const {state,enrollment}=fixture(programs.find(p=>p.id==='five-day')!,8)
    enrollment.currentWeek=8;enrollment.currentWorkout=36
    expect(parseImport(exportState(state)).enrollments[0]!.currentWorkout).toBe(36)
  })
  it('отклоняет битый JSON, чужой формат и повреждённые результаты',()=>{
    expect(()=>parseImport('{')).toThrow();expect(()=>parseImport('{}')).toThrow()
    const {state}=fixture();const bad=clone(state);bad.sessions[0]!.draftWeight=-1
    expect(()=>parseImport(exportState(bad))).toThrow()
    const invalid=clone(state);invalid.sessions[0]!.exerciseResults[0]!.exerciseId='forbidden'
    expect(()=>parseImport(exportState(invalid))).toThrow()
    const duplicate=clone(state);duplicate.enrollments[0]!.scheduledWorkouts[1]!.date=duplicate.enrollments[0]!.scheduledWorkouts[0]!.date
    expect(()=>parseImport(exportState(duplicate))).toThrow()
  })
})

describe('Набор WB 26703378',()=>{
  it('настроен по умолчанию и не требует заполнения формы',()=>{
    const settings=emptyState().settings
    expect(settings.configured).toBe(true)
    expect(settings.equipmentPresetId).toBe('wb-26703378')
    expect(settings.availablePlates).toEqual([{weight:3,count:8}])
    expect(settings.barbellWeight).toBe(1)
    expect(availableWeights(exerciseById['floor-press']!,settings)).toEqual([0.5,6.5,12.5])
    expect(availableWeights(exerciseById.deadlift!,settings)).toEqual([1,7,13,19,25])
  })
  it('собирает две одинаковые гантели из имеющихся восьми дисков',()=>{
    const settings=emptyState().settings,plates=settings.availablePlates[0]!
    for(const weight of settings.availableDumbbellWeights){
      const discsPerSide=(weight-equipmentPreset.dumbbellHandleWeight)/(2*plates.weight)
      expect(Number.isInteger(discsPerSide)).toBe(true)
      expect(discsPerSide*4).toBeLessThanOrEqual(plates.count)
      expect(weight).toBeLessThanOrEqual(equipmentPreset.maxDumbbellWeight)
    }
  })
  it('заменяет старые заводские значения, сохраняя тему и расписание',()=>{
    const legacy={...testSettings(),equipmentPresetId:undefined,configured:false,theme:'light' as const,preferredDays:[1,2,3,4,5]}
    const next=migrateEquipment(legacy,false)!
    expect(next.barbellWeight).toBe(1)
    expect(next.theme).toBe('light')
    expect(next.preferredDays).toEqual([1,2,3,4,5])
    expect(next.configured).toBe(true)
  })
  it('не меняет инвентарь внутри активной тренировки',()=>{
    expect(migrateEquipment({...testSettings(),equipmentPresetId:undefined},true)).toBeNull()
  })
  it('сохраняет пользовательские настройки и не применяет набор повторно',()=>{
    const custom={...testSettings(),equipmentPresetId:undefined,barbellWeight:10}
    expect(migrateEquipment(custom,false)).toMatchObject({barbellWeight:10,equipmentPresetId:'custom'})
    expect(migrateEquipment({...custom,equipmentPresetId:'custom'},false)).toBeNull()
    const restored=withEquipmentPreset(custom)
    expect(restored.equipmentPresetId).toBe('wb-26703378')
    expect(migrateEquipment(restored,false)).toBeNull()
  })
  it('не повышает автоматически вес на слишком большой шаг дисков набора',()=>{
    const settings=emptyState().settings,p=previous({workingWeight:6.5,targetReps:12})
    p.results.forEach(r=>{r.weight=6.5;r.actualReps=12})
    const result=nextLoad(exerciseById['floor-press']!,programs[0]!.workoutTemplates[0]!.exercises[1]!,p,settings)
    expect(result.workingWeight).toBe(6.5)
    expect(result.recommendation).toContain('больше чем на 10%')
  })
})


describe('Язык в резервных копиях',()=>{
  it('сохраняет английский язык и незавершённую тренировку без изменений',()=>{
    const {state,session}=fixture()
    state.settings.language='en'
    session.draftReps=7
    togglePause(session,1_800_000_001_000)
    expect(parseImport(exportState(state))).toEqual(state)
  })
  it('принимает старую копию без языка, сохраняя все результаты',()=>{
    const {state}=fixture()
    delete state.settings.language
    const restored=parseImport(exportState(state))
    expect(restored.settings.language??'ru').toBe('ru')
    expect(restored).toEqual(state)
  })
  it('отклоняет неподдерживаемый язык в настройках',()=>{
    expect(()=>validateSettings({...emptyState().settings,language:'fr'})).toThrow()
  })
})
