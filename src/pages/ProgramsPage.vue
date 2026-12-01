<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { Dumbbell, Clock3, CalendarDays, X } from '@lucide/vue'
import { programs } from '../data/programs'
import { exerciseById } from '../data/exercises'
import { useAppStore } from '../stores/app'
import { dateKey } from '../domain/calendar'
import EquipmentForm from '../components/EquipmentForm.vue'
import { estimateWorkoutDuration } from '../domain/duration'
const store=useAppStore(),router=useRouter(),selected=ref(''),days=ref<number[]>([]),start=ref(dateKey()),confirmReplace=ref(false)
const program=computed(()=>programs.find(p=>p.id===selected.value))
const dayLabels=['Вс','Пн','Вт','Ср','Чт','Пт','Сб']
function select(id:string){selected.value=id;days.value=[...programs.find(p=>p.id===id)!.schedule];confirmReplace.value=false}
async function enroll(){if(!program.value)return;if(await store.enroll(program.value.id,days.value,start.value)){selected.value='';await router.push('/')}}
function toggleDay(day:number){if(program.value?.fixedSchedule)return;days.value=days.value.includes(day)?days.value.filter(d=>d!==day):[...days.value,day]}
function durationLabel(id:string){const p=programs.find(p=>p.id===id)!,values=p.workoutTemplates.map(t=>estimateWorkoutDuration(t));const min=Math.min(...values),max=Math.max(...values);return min===max?`≈ ${min} мин с отдыхом`:`${min}–${max} мин с отдыхом`}
</script>
<template>
  <div class="page-heading"><div><h1>Программы</h1><p>3, 4 или 5 занятий в неделю.</p></div></div>
  <div class="program-grid">
    <article v-for="(p,i) in programs" :key="p.id" class="panel program-card">
      <div class="program-card-top"><span class="tag" :class="{'green':i===0}">{{p.difficulty}} уровень</span><Dumbbell :size="28" class="muted"/></div>
      <p class="program-frequency">{{p.workoutsPerWeek}}<span>{{p.workoutsPerWeek===5?'занятий':'занятия'}} в неделю</span></p><h2>{{p.name}}</h2><p>{{p.description}}</p>
      <div class="program-facts"><span><CalendarDays :size="17"/>{{p.durationWeeks}} недель · {{p.durationWeeks*p.workoutsPerWeek}} {{p.workoutsPerWeek===4?'занятия':'занятий'}}</span><span><Clock3 :size="17"/>{{durationLabel(p.id)}}</span></div>
      <div class="tag-row"><span class="small-tag">Всё тело</span><span class="small-tag">Штанга</span><span class="small-tag">Гантели</span><span class="small-tag">Собственный вес</span></div>
      <button class="button primary full" :disabled="!!store.active" @click="select(p.id)">{{store.enrollment?.programId===p.id?'Посмотреть программу':'Посмотреть и начать'}}</button>
      <details><summary>Расписание и упражнения</summary><p class="help">{{p.progressionRules}}</p><div v-for="(t,index) in p.workoutTemplates" :key="t.id" class="preview-workout"><h3>{{p.fixedSchedule?['День 1','День 2','День 3','День 4','День 5'][index]+' · ':''}}{{t.name}}</h3><p class="meta">{{t.muscleGroups.join(' · ')}} · ≈ {{estimateWorkoutDuration(t)}} мин с отдыхом</p><div v-for="e in t.exercises" :key="e.exerciseId" class="preview-exercise"><span>{{exerciseById[e.exerciseId]!.name}}</span><strong>{{e.sets}} × {{e.minReps}}{{e.maxReps!==e.minReps?`–${e.maxReps}`:''}}{{e.durationSeconds?' сек.':''}}{{exerciseById[e.exerciseId]!.unilateral?' / сторона':''}}</strong></div></div></details>
    </article>
  </div>
  <p v-if="store.active" class="help">Для смены программы сначала сохраните текущую тренировку.</p>
  <div v-if="program" class="modal-backdrop" @click.self="selected='' "><section class="modal panel" role="dialog" aria-modal="true" aria-labelledby="program-dialog-title"><div class="section-heading"><h2 id="program-dialog-title">{{program.name}}</h2><button class="icon-button" aria-label="Закрыть" @click="selected='' "><X :size="22"/></button></div>
    <EquipmentForm v-if="!store.state.settings.configured" onboarding/>
    <div v-else class="stack"><p>{{program.fixedSchedule?'Тренировки с понедельника по пятницу. Суббота и воскресенье — выходные.':`Выберите ${program.workoutsPerWeek} тренировочных дня.`}}</p><label>Начало программы<input v-model="start" type="date" :min="dateKey()"/></label><div><span class="field-label">Тренировочные дни</span><div class="day-picker"><button v-for="d in [1,2,3,4,5,6,0]" :key="d" class="day-choice" :disabled="program.fixedSchedule" :class="{selected:days.includes(d)}" :aria-pressed="days.includes(d)" @click="toggleDay(d)">{{dayLabels[d]}}</button></div></div><p v-if="program.fixedSchedule" class="help">Около часа вместе с разминкой, отдыхом и сменой весов. Недели 1 и 5 короче: сокращено число подходов.</p><p v-if="store.enrollment?.status==='active'" class="alert">Текущая программа будет перемещена в архив. История занятий сохранится.</p><label v-if="store.enrollment?.status==='active'" class="check-label"><input v-model="confirmReplace" type="checkbox"/>Начать новую программу и архивировать текущую</label><button class="button primary" :disabled="store.busy||days.length!==program.workoutsPerWeek||start<dateKey()||(store.enrollment?.status==='active'&&!confirmReplace)" @click="enroll">Начать программу</button></div>
  </section></div>
</template>
