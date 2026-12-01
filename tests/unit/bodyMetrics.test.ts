import { describe, expect, it } from 'vitest'
import { bodyMetrics, bodyReminder, latestMeasurement, upsertMeasurement, validateBodyProfile } from '../../src/domain/bodyMetrics'
import { emptyState, exportState, parseImport, validateSettings } from '../../src/storage/repository'
import type { BodyProfile } from '../../src/domain/types'

const profile:BodyProfile={heightCm:180,age:30,updatedOn:'2026-12-01'}

describe('ИМТ по фактическому весу и введённому профилю',()=>{
  it('рассчитывает ИМТ и справочный диапазон из роста, а не из фиксированных данных',()=>{
    const result=bodyMetrics(profile,80)
    expect(result.bmi).toBeCloseTo(80/1.8**2)
    expect(result.category).toBe('normal')
    expect(result.reference?.min).toBeCloseTo(18.5*1.8**2)
    expect(result.reference?.maxExclusive).toBeCloseTo(25*1.8**2)
    expect(bodyMetrics({...profile,heightCm:160},80).category).toBe('obesity1')
  })
  it.each([
    [18.49,'underweight'],[18.5,'normal'],[24.999,'normal'],[25,'overweight'],
    [29.999,'overweight'],[30,'obesity1'],[35,'obesity2'],[40,'obesity3'],
  ] as const)('не переносит ИМТ %s через границу при округлении', (bmi,category)=>{
    const result=bodyMetrics({...profile,heightCm:100},bmi)
    expect(result.category).toBe(category)
    if(category==='normal')expect(result.displayBmi).toBeLessThan(25)
    if(category==='underweight')expect(result.displayBmi).toBeLessThan(18.5)
    if(category==='overweight')expect(result.displayBmi).toBeLessThan(30)
  })
  it('не применяет взрослую оценку до 20 лет',()=>{
    expect(bodyMetrics({...profile,age:19},80)).toMatchObject({category:null,reference:null})
    expect(bodyMetrics({...profile,age:20},80).category).toBe('normal')
  })
  it.each([NaN,Infinity,0,501])('отклоняет некорректную массу %s',weight=>{
    expect(()=>bodyMetrics(profile,weight)).toThrow()
  })
  it.each([
    {...profile,heightCm:NaN},{...profile,heightCm:0},{...profile,age:30.5},
    {...profile,age:121},{...profile,updatedOn:'2026-02-30'},
  ])('проверяет профиль %j',value=>{expect(()=>validateBodyProfile(value)).toThrow()})
})

describe('Замеры и напоминания',()=>{
  const measurements=[{id:'first',date:'2026-12-01',weight:80}]
  it('заменяет вес за ту же дату, сохраняя id и исходный массив',()=>{
    const updated=upsertMeasurement(measurements,79,'2026-12-01','new','2026-12-02')
    expect(updated).toEqual([{id:'first',date:'2026-12-01',weight:79}])
    expect(measurements[0]!.weight).toBe(80)
  })
  it('сортирует добавленное измерение и выбирает последнее по дате',()=>{
    const updated=upsertMeasurement(measurements,81,'2026-11-30','older','2026-12-02')
    expect(updated.map(m=>m.id)).toEqual(['older','first'])
    expect(latestMeasurement([...updated,{id:'future',date:'2026-12-03',weight:70}],'2026-12-02')?.id).toBe('first')
  })
  it.each(['2026-02-30','2026-12-03','not-a-date'])('отклоняет неверную или будущую дату %s',date=>{
    expect(()=>upsertMeasurement(measurements,80,date,'new','2026-12-02')).toThrow()
  })
  it('напоминает через семь дней, переносит до завтра и считает срок от последнего замера',()=>{
    const settings={...emptyState().settings,bodyProfile:profile}
    expect(bodyReminder(settings,measurements,'2026-12-07')).toBeNull()
    expect(bodyReminder(settings,measurements,'2026-12-08')).toBe('weight')
    const snoozed={...settings,bodyReminderSnoozedUntil:'2026-12-09'}
    expect(bodyReminder(snoozed,measurements,'2026-12-08')).toBeNull()
    expect(bodyReminder(snoozed,measurements,'2026-12-09')).toBe('weight')
    expect(bodyReminder(settings,[...measurements,{id:'new',date:'2026-12-08',weight:79}],'2026-12-09')).toBeNull()
  })
  it('поддерживает отключение и изменение частоты напоминаний',()=>{
    const settings={...emptyState().settings,bodyProfile:profile}
    expect(bodyReminder({...settings,weightReminderDays:0},[],'2026-12-08')).toBeNull()
    expect(bodyReminder({...settings,weightReminderDays:14},measurements,'2026-12-14')).toBeNull()
    expect(bodyReminder({...settings,weightReminderDays:14},measurements,'2026-12-15')).toBe('weight')
  })
  it('просит заполнить старый профиль и ежегодно подтвердить возраст, не увеличивая его автоматически',()=>{
    expect(bodyReminder(emptyState().settings,measurements,'2026-12-08')).toBe('setup')
    const settings={...emptyState().settings,bodyProfile:profile}
    expect(bodyReminder(settings,measurements,'2027-12-01')).toBe('profile')
    expect(profile.age).toBe(30)
  })
})

describe('Совместимость хранилища и резервных копий',()=>{
  it('сохраняет профиль, напоминания и замеры в копии версии 1',()=>{
    const state=emptyState()
    state.settings.bodyProfile=profile;state.settings.weightReminderDays=14
    state.settings.bodyReminderSnoozedUntil='2026-12-03'
    state.measurements=[{id:'first',date:'2026-12-01',weight:80}]
    expect(parseImport(exportState(state))).toEqual(state)
  })
  it('принимает прежние копии без личных данных и не подставляет выдуманные значения',()=>{
    const state=emptyState(),restored=parseImport(exportState(state))
    expect(restored.settings.bodyProfile).toBeUndefined()
    expect(restored.measurements).toEqual([])
  })
  it('отклоняет недопустимые поля профиля и напоминаний',()=>{
    expect(()=>validateSettings({...emptyState().settings,bodyProfile:{...profile,age:'30'}})).toThrow()
    expect(()=>validateSettings({...emptyState().settings,weightReminderDays:2})).toThrow()
    expect(()=>validateSettings({...emptyState().settings,bodyReminderSnoozedUntil:'2026-02-30'})).toThrow()
  })
})
