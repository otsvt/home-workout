import { describe, expect, it } from 'vitest'
import { exerciseById } from '../../src/data/exercises'
import { progressMetrics, progressValue } from '../../src/domain/exerciseProgress'
import type { SetResult } from '../../src/domain/types'

function result(exerciseId:string,overrides:Partial<SetResult>={}):SetResult {
  return {id:'set',exerciseId,setNumber:1,targetReps:10,actualReps:10,weight:6,duration:0,completed:true,skipped:false,isWarmup:false,...overrides}
}

describe('Показатели прогресса по типу упражнения',()=>{
  it('не позволяет показывать вес или тоннаж скручиваний и секунды вместо повторений',()=>{
    const exercise=exerciseById.crunch!,sets=[result(exercise.id,{weight:0,actualReps:15})]
    expect(progressMetrics(exercise)[0]).toBe('reps')
    expect(progressValue(exercise,'reps',sets)).toBe(15)
    for(const metric of ['weight','volume','seconds'] as const)expect(progressValue(exercise,metric,sets)).toBeNull()
  })
  it('для планки использует записанную длительность, а не число повторений',()=>{
    const exercise=exerciseById.plank!
    expect(progressMetrics(exercise)[0]).toBe('seconds')
    expect(progressValue(exercise,'seconds',[result(exercise.id,{actualReps:99,duration:45}),result(exercise.id,{duration:60})])).toBe(60)
    expect(progressValue(exercise,'reps',[result(exercise.id)])).toBeNull()
  })
  it('различает лучший результат на сторону и общий тоннаж обеих сторон',()=>{
    const exercise=exerciseById['single-row']!,sets=[result(exercise.id,{actualReps:15,actualRepsRight:8}),result(exercise.id,{actualReps:10,actualRepsRight:12})]
    expect(progressValue(exercise,'reps',sets)).toBe(10)
    expect(progressValue(exercise,'volume',sets)).toBe((15+8+10+12)*6)
  })
  it('не удваивает рабочий вес гантели, но считает обе гантели в тоннаже',()=>{
    const exercise=exerciseById['floor-press']!,sets=[result(exercise.id),result(exercise.id,{actualReps:8,weight:12,isExtra:true})]
    expect(progressMetrics(exercise)[0]).toBe('weight')
    expect(progressValue(exercise,'weight',sets)).toBe(12)
    expect(progressValue(exercise,'volume',sets)).toBe((10*6+8*12)*2)
  })
  it('исключает разминку, пропуски и результаты другого упражнения; отсутствие данных не заменяет нулём',()=>{
    const exercise=exerciseById['barbell-row']!
    const excluded=[result(exercise.id,{weight:100,isWarmup:true}),result(exercise.id,{weight:80,completed:false,skipped:true}),result('crunch',{weight:60})]
    expect(progressValue(exercise,'weight',excluded)).toBeNull()
    expect(progressValue(exercise,'weight',[...excluded,result(exercise.id,{weight:25})])).toBe(25)
  })
})
