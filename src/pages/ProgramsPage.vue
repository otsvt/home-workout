<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { Dumbbell, Clock3, CalendarDays, X } from '@lucide/vue'
import { programs } from '../data/programs'
import { exerciseById } from '../data/exercises'
import { useAppStore } from '../stores/app'
import { dateKey } from '../domain/calendar'
import { estimateWorkoutDuration } from '../domain/duration'
import { fromKg, toKg } from '../shared/format'
import { useToday } from '../shared/useToday'
import ProgramWeekOverview from '../components/ProgramWeekOverview.vue'
import { trainingReferences } from '../data/trainingReferences'
const store=useAppStore(),router=useRouter(),selected=ref(''),days=ref<number[]>([]),start=ref(dateKey()),confirmReplace=ref(false)
const program=computed(()=>programs.find(p=>p.id===selected.value))
const dayLabels=['Вс','Пн','Вт','Ср','Чт','Пт','Сб']
const today=useToday()
const height=ref<number>(),age=ref<number>(),weight=ref<number>()
watch(today,(value,previous)=>{weight.value=undefined;if(start.value===previous)start.value=value})
function select(id:string){
  selected.value=id;days.value=[...programs.find(p=>p.id===id)!.schedule];confirmReplace.value=false
  height.value=store.state.settings.bodyProfile?.heightCm;age.value=store.state.settings.bodyProfile?.age
  const measuredToday=store.state.measurements.find(m=>m.date===dateKey())
  weight.value=measuredToday?fromKg(measuredToday.weight,store.state.settings.weightUnit):undefined
}
async function enroll(){
  if(!program.value||store.busy||days.value.length!==program.value.workoutsPerWeek||start.value<dateKey()||(store.enrollment?.status==='active'&&!confirmReplace.value))return
  const unit=store.state.settings.weightUnit,measuredToday=store.state.measurements.find(m=>m.date===dateKey())
  const weightKg=measuredToday&&weight.value===fromKg(measuredToday.weight,unit)?measuredToday.weight:toKg(Number(weight.value),unit)
  if(await store.enroll(program.value.id,days.value,start.value,{heightCm:Number(height.value),age:Number(age.value),weightKg})){selected.value='';await router.push('/')}
}
function toggleDay(day:number){if(program.value?.fixedSchedule)return;days.value=days.value.includes(day)?days.value.filter(d=>d!==day):[...days.value,day]}
function durationLabel(id:string){const p=programs.find(p=>p.id===id)!,values=p.workoutTemplates.map(t=>estimateWorkoutDuration(t));const min=Math.min(...values),max=Math.max(...values);return min===max?`≈ ${min} мин с отдыхом`:`${min}–${max} мин с отдыхом`}
</script>
<template>
  <div class="page-heading"><div><h1>{{ $t("Программы") }}</h1><p>{{ $t("3, 4 или 5 занятий в неделю.") }}</p></div></div>
  <div class="program-grid">
    <article v-for="(p,i) in programs" :key="p.id" class="panel program-card">
      <div class="program-card-top"><span class="tag" :class="{'green':i===0}">{{$t(p.difficulty)}} {{ $t("уровень") }}</span><Dumbbell :size="28" class="muted"/></div>
      <p class="program-frequency">{{$t(p.workoutsPerWeek)}}<span>{{$t(p.workoutsPerWeek===5?'занятий':'занятия')}} {{ $t("в неделю") }}</span></p><h2>{{$t(p.name)}}</h2><p>{{$t(p.description)}}</p>
      <div class="program-facts"><span><CalendarDays :size="17"/>{{$t(p.durationWeeks)}} {{ $t("недель ·") }} {{$t(p.durationWeeks*p.workoutsPerWeek)}} {{$t(p.workoutsPerWeek===4?'занятия':'занятий')}}</span><span><Clock3 :size="17"/>{{$t(durationLabel(p.id))}}</span></div>
      <div class="tag-row"><span class="small-tag">{{ $t("Всё тело") }}</span><span class="small-tag">{{ $t("Штанга") }}</span><span class="small-tag">{{ $t("Гантели") }}</span><span class="small-tag">{{ $t("Собственный вес") }}</span></div>
      <ProgramWeekOverview :program="p"/>
      <button class="button primary full" :disabled="!!store.active" @click="select(p.id)">{{$t(store.enrollment?.programId===p.id?'Посмотреть программу':'Посмотреть и начать')}}</button>
      <details><summary>{{ $t("Расписание и упражнения") }}</summary><p class="help">{{$t(p.progressionRules)}}</p><div v-for="(t,index) in p.workoutTemplates" :key="t.id" class="preview-workout"><h3>{{$t(p.fixedSchedule?['День 1','День 2','День 3','День 4','День 5'][index]+' · ':'')}}{{$t(t.name)}}</h3><p class="meta">{{$t(t.muscleGroups.join(' · '))}} · ≈ {{$t(estimateWorkoutDuration(t))}} {{ $t("мин с отдыхом") }}</p><div v-for="e in t.exercises" :key="e.exerciseId" class="preview-exercise"><span>{{$t(exerciseById[e.exerciseId]!.name)}}</span><strong>{{$t(e.sets)}} × {{$t(e.minReps)}}{{$t(e.maxReps!==e.minReps?`–${e.maxReps}`:'')}}{{$t(e.durationSeconds?' сек.':'')}}{{$t(exerciseById[e.exerciseId]!.unilateral?' / сторона':'')}}</strong></div></div></details>
    </article>
  </div>
  <section class="panel stack training-references"><h2>{{ $t('Материалы по технике и нагрузке') }}</h2><a v-for="source in trainingReferences" :key="source.url" :href="source.url" target="_blank" rel="noopener noreferrer" class="subtle-link">{{ $t(source.title) }}</a></section>
  <p v-if="store.active" class="help">{{ $t("Для смены программы сначала сохраните текущую тренировку.") }}</p>
  <div v-if="program" class="modal-backdrop" @click.self="selected='' "><section class="modal panel" role="dialog" aria-modal="true" aria-labelledby="program-dialog-title"><div class="section-heading"><h2 id="program-dialog-title">{{$t(program.name)}}</h2><button class="icon-button" :aria-label="$t(&quot;Закрыть&quot;)" @click="selected='' "><X :size="22"/></button></div>
    <form class="stack" @submit.prevent="enroll">
      <p>{{$t(program.fixedSchedule?'Тренировки с понедельника по пятницу. Суббота и воскресенье — выходные.':`Выберите ${program.workoutsPerWeek} тренировочных дня.`)}}</p>
      <label>{{ $t("Начало программы") }}<input v-model="start" type="date" :min="today" required/></label>
      <div><span class="field-label">{{ $t("Тренировочные дни") }}</span><div class="day-picker"><button v-for="d in [1,2,3,4,5,6,0]" :key="d" type="button" class="day-choice" :disabled="program.fixedSchedule" :class="{selected:days.includes(d)}" :aria-pressed="days.includes(d)" @click="toggleDay(d)">{{$t(dayLabels[d])}}</button></div></div>
      <fieldset class="body-setup stack"><legend>{{ $t('Данные для ИМТ') }}</legend>
        <div class="two-col"><label>{{ $t('Рост, см') }}<input v-model.number="height" type="number" min="50" max="300" step="0.1" required/></label><label>{{ $t('Возраст, полных лет') }}<input v-model.number="age" type="number" min="2" max="120" step="1" required/></label></div>
        <label>{{ $t('Текущий вес') }}, {{ $t(store.state.settings.weightUnit==='kg'?'кг':'фунт.') }}<input v-model.number="weight" type="number" min="0.1" :max="fromKg(500,store.state.settings.weightUnit)" step="any" required/></label>
        <p class="help">{{ $t('Введите вес сегодняшнего взвешивания. Рост и возраст можно обновлять в статистике. Данные сохраняются на этом устройстве.') }}</p>
        <p v-if="age && age<20" class="help">{{ $t('До 20 лет взрослая шкала ИМТ не применяется. Можно отслеживать вес без оценки нормы.') }}</p>
      </fieldset>
      <p v-if="program.fixedSchedule" class="help">{{ $t("Около часа вместе с разминкой, отдыхом и сменой весов. Недели 1 и 5 короче: сокращено число подходов.") }}</p>
      <p v-if="store.enrollment?.status==='active'" class="alert">{{ $t("Текущая программа будет перемещена в архив. История занятий сохранится.") }}</p><label v-if="store.enrollment?.status==='active'" class="check-label"><input v-model="confirmReplace" type="checkbox"/>{{ $t("Начать новую программу и архивировать текущую") }}</label>
      <button class="button primary" :disabled="store.busy||days.length!==program.workoutsPerWeek||start<dateKey()||(store.enrollment?.status==='active'&&!confirmReplace)">{{ $t("Начать программу") }}</button>
    </form>
  </section></div>
</template>
<style scoped>
.training-references{margin-top:24px}.program-card :deep(.program-week-overview){margin-bottom:24px}.program-card :deep(.program-week-list>li){grid-template-columns:34px minmax(0,1fr)}
</style>
