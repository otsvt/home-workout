<script setup lang="ts">
import { computed, ref } from 'vue'
import { ChartNoAxesCombined, Trophy } from '@lucide/vue'
import { useAppStore } from '../stores/app'
import { exercises, exerciseById } from '../data/exercises'
import { sessionStats, setVolume } from '../domain/session'
import { addDays, dateKey, formatDate, weekDates } from '../domain/calendar'
import { displayWeight, decimal, fromKg, toKg } from '../shared/format'
import LineChart from '../components/LineChart.vue'
const store=useAppStore(),exercise=ref(exercises[0]!.id),metric=ref('weight'),measurement=ref<number|undefined>(),measurementDate=ref(dateKey())
const sessions=computed(()=>store.state.sessions.filter(s=>s.status!=='active'))
const stats=computed(()=>({week:sessions.value.filter(s=>s.finishedAt!.slice(0,10)>=weekDates()[0]!).length,month:sessions.value.filter(s=>s.finishedAt!.slice(0,7)===dateKey().slice(0,7)).length,total:sessions.value.length,volume:sessions.value.reduce((n,s)=>n+sessionStats(s).volume,0),body:sessions.value.reduce((n,s)=>n+sessionStats(s).bodyweightReps,0)}))
const points=computed(()=>sessions.value.flatMap(s=>{
  const block=s.exerciseResults.find(r=>r.exerciseId===exercise.value),sets=block?.results.filter(r=>r.completed&&!r.isWarmup)
  if(!sets?.length)return []
  const kg=Math.max(...sets.map(r=>r.weight))
  return [{label:formatDate(s.startedAt.slice(0,10),{day:'numeric',month:'short'}),value:metric.value==='weight'?fromKg(kg,store.state.settings.weightUnit):metric.value==='reps'?Math.max(...sets.map(r=>Math.min(r.actualReps,r.actualRepsRight??r.actualReps))):fromKg(sets.reduce((n,r)=>n+setVolume(r,exercise.value),0),store.state.settings.weightUnit)}]
}))
const muscles=computed(()=>{
  const counts:Record<string,number>={}
  for(const s of sessions.value)for(const b of s.exerciseResults){const sets=b.results.filter(r=>r.completed&&!r.isWarmup).length;for(const m of exerciseById[b.exerciseId]!.primaryMuscles)counts[m]=(counts[m]??0)+sets}
  return Object.entries(counts).sort((a,b)=>b[1]-a[1])
})
const records=computed(()=>exercises.flatMap(e=>{
  const sets=sessions.value.flatMap(s=>s.exerciseResults.filter(b=>b.exerciseId===e.id).flatMap(b=>b.results.filter(r=>r.completed&&!r.isWarmup)))
  if(!sets.length)return []
  return [{exercise:e,best:Math.max(...sets.map(r=>e.equipment==='bodyweight'?r.actualReps:r.weight)),reps:Math.max(...sets.map(r=>Math.min(r.actualReps,r.actualRepsRight??r.actualReps)))}]
}))
const percent=computed(()=>Math.round((store.enrollment?.scheduledWorkouts.filter(w=>w.status==='completed').length??0)/(store.enrollment?.scheduledWorkouts.length??1)*100))
async function add(){if(measurement.value&&await store.addMeasurement(toKg(Number(measurement.value),store.state.settings.weightUnit),measurementDate.value))measurement.value=undefined}
</script>
<template>
  <div class="page-heading"><div><p class="eyebrow">РЕЗУЛЬТАТЫ В ЦИФРАХ</p><h1>Статистика</h1><p>Сравнивайте себя с собой. Учитываются сохранённые занятия, включая частичные.</p></div><span class="tag">{{percent}}% программы выполнено</span></div>
  <div class="four-col stat-cards"><div class="panel"><span>За неделю</span><strong>{{stats.week}}</strong><small>тренировок</small></div><div class="panel"><span>За месяц</span><strong>{{stats.month}}</strong><small>тренировок</small></div><div class="panel"><span>За всё время</span><strong>{{stats.total}}</strong><small>тренировок</small></div><div class="panel"><span>Объём нагрузки</span><strong>{{displayWeight(stats.volume,store.state.settings.weightUnit)}}</strong><small>только с отягощением</small></div></div>
  <div class="panel stack"><div class="section-heading"><h2>Прогресс упражнения</h2><ChartNoAxesCombined :size="21" class="muted"/></div><div class="two-col"><label>Упражнение<select v-model="exercise"><option v-for="e in exercises" :key="e.id" :value="e.id">{{e.name}}</option></select></label><label>Показатель<select v-model="metric"><option value="weight">Максимальный рабочий вес</option><option value="reps">Лучший подход: повторения / секунды</option><option value="volume">Объём с отягощением</option></select></label></div><LineChart v-if="points.length" :labels="points.map(p=>p.label)" :values="points.map(p=>p.value)" :label="metric==='reps'?'Повторения / секунды':store.state.settings.weightUnit==='kg'?'Килограммы':'Фунты'"/><div v-else class="chart-empty">После первого выполнения здесь появится график.</div><p class="help">Для гантелей рабочий вес указан на одну гантель. Для односторонних движений показатель повторений — меньший результат из двух сторон. Собственный вес: {{stats.body}} повторений за всё время, отдельно от тоннажа.</p></div>
  <div class="two-col top-align"><section class="panel"><h2>Нагрузка по мышцам</h2><p class="help">Количество рабочих подходов на основные мышцы.</p><div v-if="!muscles.length" class="empty small">Данные появятся после занятия.</div><div v-for="[name,count] in muscles" :key="name" class="muscle-row"><div class="inline spread"><span>{{name}}</span><strong>{{count}}</strong></div><div class="progress-track"><div :style="{width:`${count/(muscles[0]?.[1]??1)*100}%`}"></div></div></div></section>
  <section class="panel"><div class="section-heading"><h2>Личные рекорды</h2><Trophy :size="20" class="accent"/></div><div v-if="!records.length" class="empty small">Ваш первый подход станет точкой отсчёта.</div><div v-for="r in records" :key="r.exercise.id" class="record-row"><span>{{r.exercise.name}}</span><strong>{{r.exercise.equipment==='bodyweight'?`${r.best} ${r.exercise.measurementType==='seconds'?'сек.':'повт.'}`:displayWeight(r.best,store.state.settings.weightUnit)}}</strong></div></section></div>
  <section class="panel stack"><div><h2>Масса тела</h2><p>Необязательные замеры для наблюдения за динамикой.</p></div><form class="measurement-form" @submit.prevent="add"><label>Дата<input v-model="measurementDate" type="date" :max="dateKey()" required/></label><label>Масса, {{store.state.settings.weightUnit==='kg'?'кг':'фунт.'}}<input v-model.number="measurement" type="number" min="1" max="1100" step="0.1" required/></label><button class="button secondary" :disabled="store.busy">Сохранить замер</button></form><LineChart v-if="store.state.measurements.length" :labels="store.state.measurements.map(m=>formatDate(m.date))" :values="store.state.measurements.map(m=>fromKg(m.weight,store.state.settings.weightUnit))" label="Масса тела"/><div v-else class="chart-empty">Замеров пока нет.</div><details v-if="store.state.measurements.length"><summary>Все замеры</summary><div v-for="m in store.state.measurements" :key="m.id" class="record-row"><span>{{formatDate(m.date)}}</span><span>{{displayWeight(m.weight,store.state.settings.weightUnit)}}</span><button class="button text-button" :disabled="store.busy" @click="store.change(s=>{s.measurements=s.measurements.filter(x=>x.id!==m.id)})">Удалить</button></div></details></section>
</template>
