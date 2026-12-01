<script setup lang="ts">
import { computed } from 'vue'
import type { Program, ProgramEnrollment, WorkoutTemplate } from '../domain/types'
import { templateById } from '../data/programs'
import { exerciseById } from '../data/exercises'
import { periodSets } from '../domain/progression'
import { formatDate } from '../shared/format'

const props=withDefaults(defineProps<{program:Program;enrollment?:ProgramEnrollment;week?:number;nextId?:string}>(),{week:2})
const days=['Вс','Пн','Вт','Ср','Чт','Пт','Сб']
const lowerBodyMuscles=new Set(['Квадрицепсы','Ягодицы','Задняя поверхность бедра','Икры'])
const legExercises=(workout:WorkoutTemplate)=>workout.exercises.filter(plan=>exerciseById[plan.exerciseId]!.primaryMuscles.some(muscle=>lowerBodyMuscles.has(muscle)))
const entries=computed(()=>props.enrollment
  ? props.enrollment.scheduledWorkouts.filter(w=>w.week===props.week).map(w=>({id:w.id,date:w.date,day:'',workout:templateById[w.workoutTemplateId]!,status:w.status}))
  : props.program.workoutTemplates.map((workout,index)=>({id:workout.id,date:'',day:days[props.program.schedule[index]!]!,workout,status:'upcoming'})))
const legDays=computed(()=>entries.value.filter(entry=>legExercises(entry.workout).length).length)
</script>
<template>
  <div class="program-week-overview">
    <div class="week-overview-heading"><h3>{{ $t('Неделя программы') }}</h3><span>{{ $t('Нагрузка на ноги') }}: {{ legDays }} / {{ entries.length }} {{ $t('тренировок') }}</span></div>
    <ol class="program-week-list">
      <li v-for="entry in entries" :key="entry.id" :class="{'next-session':entry.id===nextId,'finished-session':entry.status==='completed'||entry.status==='partial'}">
        <span class="program-week-day">{{ entry.date?formatDate(entry.date,{weekday:'short',day:'numeric',month:'short'}):$t(entry.day) }}</span>
        <div class="program-week-content"><div class="program-week-title"><strong>{{ $t(entry.workout.name) }}</strong><span v-if="entry.id===nextId" class="small-tag">{{ $t('Ближайшая') }}</span><span v-else-if="entry.status==='completed'" class="small-tag">{{ $t('Выполнена') }}</span><span v-else-if="entry.status==='partial'" class="small-tag">{{ $t('Частично') }}</span></div>
          <p v-if="legExercises(entry.workout).length" class="program-week-legs">{{ legExercises(entry.workout).map(plan=>$t(exerciseById[plan.exerciseId]!.name)).join(' · ') }}</p><p v-else>{{ $t(entry.workout.muscleGroups.join(' · ')) }}</p>
          <span v-if="legExercises(entry.workout).length" class="program-week-volume">{{ $t('Рабочих подходов на ноги') }}: {{ legExercises(entry.workout).reduce((total,plan)=>total+periodSets(plan.sets,week),0) }}</span>
        </div>
      </li>
    </ol>
  </div>
</template>
<style scoped>
.week-overview-heading{display:flex;justify-content:space-between;align-items:baseline;gap:10px 20px;flex-wrap:wrap;margin-bottom:12px}.week-overview-heading h3{font-size:1rem}.week-overview-heading>span{font-size:.875rem;color:var(--muted)}.program-week-list{list-style:none;padding:0;margin:0}.program-week-list>li{display:grid;grid-template-columns:100px minmax(0,1fr);gap:16px;border-top:1px solid var(--border);padding:16px 0}.program-week-day{font-size:.875rem;color:var(--muted);line-height:1.6}.program-week-content{min-width:0}.program-week-title{display:flex;align-items:baseline;flex-wrap:wrap;gap:8px 12px}.program-week-title strong{font-size:.875rem;font-weight:500;line-height:1.5}.program-week-content p{margin:7px 0 0;font-size:.875rem;line-height:1.6;color:var(--muted)}.program-week-content .program-week-legs{color:var(--text)}.program-week-volume{display:block;margin-top:6px;color:var(--muted);font-size:.8125rem}.next-session .program-week-day{color:var(--accent)}.finished-session .program-week-title strong{color:var(--muted)}
@media(max-width:760px){.program-week-list>li{grid-template-columns:72px minmax(0,1fr);gap:12px}.week-overview-heading{align-items:start;flex-direction:column}}
</style>
