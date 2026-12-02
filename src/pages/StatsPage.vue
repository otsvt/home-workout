<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ChartNoAxesCombined, Trophy } from '@lucide/vue'
import { useAppStore } from '../stores/app'
import { exercises, exerciseById } from '../data/exercises'
import { sessionStats } from '../domain/session'
import { progressMetrics, progressValue, type ProgressMetric } from '../domain/exerciseProgress'
import { dateKey, weekDates } from '../domain/calendar'
import { formatDate, displayWeight, fromKg } from '../shared/format'
import LineChart from '../components/LineChart.vue'
import BodyMetrics from '../components/BodyMetrics.vue'
const store=useAppStore(),exercise=ref(exercises[0]!.id)
const selectedExercise=computed(()=>exerciseById[exercise.value]!)
const metricOptions=computed(()=>progressMetrics(selectedExercise.value))
const metric=ref<ProgressMetric>(metricOptions.value[0]!)
watch(exercise,()=>{metric.value=metricOptions.value[0]!},{flush:'sync'})
const metricLabels:Record<ProgressMetric,string>={weight:'Максимальный рабочий вес',reps:'Лучший подход: повторения',seconds:'Лучшее удержание: секунды',volume:'Объём с отягощением'}
const chartLabel=computed(()=>metric.value==='seconds'?'Секунды':metric.value==='reps'?(selectedExercise.value.unilateral?'Повторения на сторону':'Повторения'):store.state.settings.weightUnit==='kg'?'Килограммы':'Фунты')
const metricHelp=computed(()=>{
  const e=selectedExercise.value
  if(metric.value==='seconds')return 'Собственный вес. Показана длительность лучшего рабочего удержания в секундах.'
  if(metric.value==='reps')return e.unilateral?'Показан лучший рабочий подход по меньшему результату из двух сторон.':e.equipment==='bodyweight'?'Собственный вес. Показано максимальное число повторений за один рабочий подход.':'Показано максимальное число повторений за один рабочий подход.'
  if(metric.value==='volume')return 'Сумма веса × повторения за занятие. Для двух гантелей учитываются обе; для односторонних движений — обе стороны.'
  return e.equipment==='dumbbell'?'Показан максимальный рабочий вес одной гантели за занятие.':'Показан максимальный общий вес штанги с грифом за занятие.'
})
const sessions=computed(()=>store.state.sessions.filter(s=>s.status!=='active'))
const stats=computed(()=>({week:sessions.value.filter(s=>s.finishedAt!.slice(0,10)>=weekDates()[0]!).length,month:sessions.value.filter(s=>s.finishedAt!.slice(0,7)===dateKey().slice(0,7)).length,total:sessions.value.length,volume:sessions.value.reduce((n,s)=>n+sessionStats(s).volume,0)}))
const points=computed(()=>sessions.value.flatMap(s=>{
  const block=s.exerciseResults.find(r=>r.exerciseId===exercise.value)
  const value=progressValue(selectedExercise.value,metric.value,block?.results??[])
  if(value===null)return []
  return [{label:formatDate(s.startedAt.slice(0,10),{day:'numeric',month:'short'}),value:metric.value==='weight'||metric.value==='volume'?fromKg(value,store.state.settings.weightUnit):value}]
}))
const muscles=computed(()=>{
  const counts:Record<string,number>={}
  for(const s of sessions.value)for(const b of s.exerciseResults){const sets=b.results.filter(r=>r.completed&&!r.isWarmup).length;for(const m of exerciseById[b.exerciseId]!.primaryMuscles)counts[m]=(counts[m]??0)+sets}
  return Object.entries(counts).sort((a,b)=>b[1]-a[1])
})
const records=computed(()=>exercises.flatMap(e=>{
  const sets=sessions.value.flatMap(s=>s.exerciseResults.filter(b=>b.exerciseId===e.id).flatMap(b=>b.results.filter(r=>r.completed&&!r.isWarmup)))
  const best=progressValue(e,progressMetrics(e)[0]!,sets)
  return best===null?[]:[{exercise:e,best}]
}))
const percent=computed(()=>Math.round((store.enrollment?.scheduledWorkouts.filter(w=>w.status==='completed').length??0)/(store.enrollment?.scheduledWorkouts.length??1)*100))
</script>
<template>
  <div class="page-heading"><div><h1>{{ $t("Статистика") }}</h1></div><span class="tag">{{$t(percent)}}{{ $t("% программы выполнено") }}</span></div>
  <div class="four-col stat-cards"><div class="panel"><span>{{ $t("За неделю") }}</span><strong>{{$t(stats.week)}}</strong><small>{{ $t("тренировок") }}</small></div><div class="panel"><span>{{ $t("За месяц") }}</span><strong>{{$t(stats.month)}}</strong><small>{{ $t("тренировок") }}</small></div><div class="panel"><span>{{ $t("За всё время") }}</span><strong>{{$t(stats.total)}}</strong><small>{{ $t("тренировок") }}</small></div><div class="panel"><span>{{ $t("Объём нагрузки") }}</span><strong>{{$t(displayWeight(stats.volume,store.state.settings.weightUnit))}}</strong><small>{{ $t("только с отягощением") }}</small></div></div>
  <div class="panel stack"><div class="section-heading"><h2>{{ $t("Прогресс упражнения") }}</h2><ChartNoAxesCombined :size="21" class="muted"/></div><div class="two-col"><label>{{ $t("Упражнение") }}<select v-model="exercise"><option v-for="e in exercises" :key="e.id" :value="e.id">{{$t(e.name)}}</option></select></label><label>{{ $t("Показатель") }}<select v-model="metric"><option v-for="option in metricOptions" :key="option" :value="option">{{ $t(metricLabels[option]) }}</option></select></label></div><LineChart v-if="points.length" :labels="points.map(p=>p.label)" :values="points.map(p=>p.value)" :label="$t(chartLabel)"/><div v-else class="chart-empty">{{ $t("После первого выполнения здесь появится график.") }}</div><p class="help">{{ $t(metricHelp) }} {{ $t("Разминочные и пропущенные подходы не учитываются.") }}</p></div>
  <div class="two-col top-align"><section class="panel"><h2>{{ $t("Нагрузка по мышцам") }}</h2><p class="help">{{ $t("Количество рабочих подходов на основные мышцы.") }}</p><div v-if="!muscles.length" class="empty small">{{ $t("Данные появятся после занятия.") }}</div><div v-for="[name,count] in muscles" :key="name" class="muscle-row"><div class="inline spread"><span>{{$t(name)}}</span><strong>{{$t(count)}}</strong></div><div class="progress-track"><div :style="{width:`${count/(muscles[0]?.[1]??1)*100}%`}"></div></div></div></section>
  <section class="panel"><div class="section-heading"><h2>{{ $t("Личные рекорды") }}</h2><Trophy :size="20" class="accent"/></div><div v-if="!records.length" class="empty small">{{ $t("Данных пока нет.") }}</div><div v-for="r in records" :key="r.exercise.id" class="record-row"><span>{{$t(r.exercise.name)}}</span><strong><template v-if="r.exercise.equipment==='bodyweight'">{{$t(r.best)}} {{$t(r.exercise.measurementType==='seconds'?'сек.':r.exercise.unilateral?'на сторону':'повт.')}}</template><template v-else>{{displayWeight(r.best,store.state.settings.weightUnit)}}</template></strong></div></section></div>
  <BodyMetrics/>
</template>
