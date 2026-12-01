<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { Dumbbell, Clock3, CalendarDays, Check, X } from '@lucide/vue'
import { programs } from '../data/programs'
import { exerciseById } from '../data/exercises'
import { useAppStore } from '../stores/app'
import { dateKey } from '../domain/calendar'
import EquipmentForm from '../components/EquipmentForm.vue'
const store=useAppStore(),router=useRouter(),selected=ref(''),days=ref<number[]>([]),start=ref(dateKey()),confirmReplace=ref(false)
const program=computed(()=>programs.find(p=>p.id===selected.value))
const dayLabels=['Вс','Пн','Вт','Ср','Чт','Пт','Сб']
function select(id:string){selected.value=id;days.value=[...programs.find(p=>p.id===id)!.schedule];confirmReplace.value=false}
async function enroll(){if(!program.value)return;if(await store.enroll(program.value.id,days.value,start.value)){selected.value='';await router.push('/')}}
function toggleDay(day:number){days.value=days.value.includes(day)?days.value.filter(d=>d!==day):[...days.value,day]}
</script>
<template>
  <div class="page-heading"><div><p class="eyebrow">ГОТОВЫЙ ПЛАН · 8 НЕДЕЛЬ</p><h1>Программы тренировок</h1><p>Выберите ритм. Упражнения, подходы и прогрессия уже продуманы.</p></div><span class="tag">2 полные программы</span></div>
  <div class="program-grid">
    <article v-for="(p,i) in programs" :key="p.id" class="panel program-card">
      <div class="program-card-top"><span class="tag" :class="{'green':i===0}">{{p.difficulty}} уровень</span><Dumbbell :size="28" class="muted"/></div>
      <p class="program-frequency">{{p.workoutsPerWeek}}<span>занятия в неделю</span></p><h2>{{p.name}}</h2><p>{{p.description}}</p>
      <div class="program-facts"><span><CalendarDays :size="17"/>{{p.durationWeeks}} недель · {{p.durationWeeks*p.workoutsPerWeek}} занятия</span><span><Clock3 :size="17"/>{{Math.min(...p.workoutTemplates.map(t=>t.estimatedDuration))}}–{{Math.max(...p.workoutTemplates.map(t=>t.estimatedDuration))}} мин</span></div>
      <div class="tag-row"><span class="small-tag">Всё тело</span><span class="small-tag">Штанга</span><span class="small-tag">Гантели</span><span class="small-tag">Собственный вес</span></div>
      <button class="button primary full" :disabled="!!store.active" @click="select(p.id)">{{store.enrollment?.programId===p.id?'Посмотреть программу':'Посмотреть и начать'}}</button>
      <details><summary>Тренировочные дни и упражнения</summary><div v-for="t in p.workoutTemplates" :key="t.id" class="preview-workout"><h3>{{t.name}}</h3><p class="meta">{{t.muscleGroups.join(' · ')}}</p><div v-for="e in t.exercises" :key="e.exerciseId" class="preview-exercise"><span>{{exerciseById[e.exerciseId]!.name}}</span><strong>{{e.sets}} × {{e.minReps}}{{e.maxReps!==e.minReps?`–${e.maxReps}`:''}}{{e.durationSeconds?' сек.':''}}{{exerciseById[e.exerciseId]!.unilateral?' / сторона':''}}</strong></div></div></details>
    </article>
  </div>
  <p v-if="store.active" class="help">Для смены программы сначала сохраните текущую тренировку.</p>
  <div class="panel note-panel"><Check :size="21"/><div><h3>План уже готов</h3><p>Первая неделя — адаптация. Пятая — восстановление. Веса растут только после выполнения цели с запасом от двух повторений.</p></div></div>
  <div v-if="program" class="modal-backdrop" @click.self="selected='' "><section class="modal panel" role="dialog" aria-modal="true" aria-labelledby="program-dialog-title"><div class="section-heading"><h2 id="program-dialog-title">{{program.name}}</h2><button class="icon-button" aria-label="Закрыть" @click="selected='' "><X :size="22"/></button></div>
    <EquipmentForm v-if="!store.state.settings.configured" onboarding/>
    <div v-else class="stack"><p>Укажите дату начала и {{program.workoutsPerWeek}} тренировочных дня. Все {{program.durationWeeks*program.workoutsPerWeek}} занятия появятся в календаре.</p><label>Начало программы<input v-model="start" type="date" :min="dateKey()"/></label><div><span class="field-label">Тренировочные дни</span><div class="day-picker"><button v-for="d in [1,2,3,4,5,6,0]" :key="d" class="day-choice" :class="{selected:days.includes(d)}" :aria-pressed="days.includes(d)" @click="toggleDay(d)">{{dayLabels[d]}}</button></div></div><p v-if="store.enrollment?.status==='active'" class="alert">Текущая программа будет перемещена в архив. История занятий сохранится.</p><label v-if="store.enrollment?.status==='active'" class="check-label"><input v-model="confirmReplace" type="checkbox"/>Начать новую программу и архивировать текущую</label><button class="button primary" :disabled="store.busy||days.length!==program.workoutsPerWeek||start<dateKey()||(store.enrollment?.status==='active'&&!confirmReplace)" @click="enroll">Начать программу</button></div>
  </section></div>
</template>
