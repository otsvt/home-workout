<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import { History, Trophy, Check } from '@lucide/vue'
import { useAppStore } from '../stores/app'
import { exercises, exerciseById } from '../data/exercises'
import { programById, templateById } from '../data/programs'
import { formatDate } from '../domain/calendar'
import { sessionStats } from '../domain/session'
import { displayWeight, time } from '../shared/format'
const store=useAppStore(),route=useRoute(),from=ref(''),to=ref(''),exercise=ref('')
const sessions=computed(()=>[...store.state.sessions].filter(s=>s.status!=='active'&&(!from.value||s.startedAt.slice(0,10)>=from.value)&&(!to.value||s.startedAt.slice(0,10)<=to.value)&&(!exercise.value||s.exerciseResults.some(r=>r.exerciseId===exercise.value))).reverse())
const open=ref(String(route.query.session??''))
const effortLabels={easy:'Легко',normal:'Нормально',hard:'Тяжело',failed:'Не выполнено',pain:'Боль'}
const highlighted=computed(()=>store.state.sessions.find(s=>s.id===route.query.session))
</script>
<template>
  <div class="page-heading"><div><h1>История тренировок</h1></div><span class="tag">{{sessions.length}} занятий</span></div>
  <div v-if="highlighted" class="panel saved-result"><Check :size="25" class="accent"/><div><h2>Тренировка сохранена</h2><p v-if="store.next">Следующее занятие: {{templateById[store.next.workoutTemplateId]!.name}} · {{formatDate(store.next.date)}}</p><p v-else>Цикл программы завершён. Можно выбрать следующий.</p></div></div>
  <div class="filter-bar panel"><label>С даты<input v-model="from" type="date"/></label><label>По дату<input v-model="to" type="date" :min="from"/></label><label>Упражнение<select v-model="exercise"><option value="">Все упражнения</option><option v-for="e in exercises" :key="e.id" :value="e.id">{{e.name}}</option></select></label><button class="button text-button" @click="from='';to='';exercise=''">Сбросить фильтры</button></div>
  <div v-if="!sessions.length" class="panel empty"><History :size="36"/><h2>Тренировок пока нет</h2><p>{{from||to||exercise?'За выбранный период ничего не найдено. Измените фильтры.':'Здесь отображаются сохранённые занятия.'}}</p><RouterLink v-if="!from&&!to&&!exercise" to="/" class="button secondary">К ближайшей тренировке</RouterLink></div>
  <div v-else class="stack"><article v-for="s in sessions" :key="s.id" class="panel history-card"><button class="history-heading" :aria-expanded="open===s.id" @click="open=open===s.id?'':s.id"><div><span class="eyebrow">{{formatDate(s.startedAt.slice(0,10),{day:'numeric',month:'long',year:'numeric'})}}</span><h2>{{templateById[s.workoutTemplateId]!.name}}</h2><p class="meta">{{programById[store.state.enrollments.find(e=>e.id===s.enrollmentId)!.programId]!.name}}</p></div><div class="history-right"><span class="tag" :class="{green:s.status==='completed'}">{{s.status==='completed'?'Выполнена':'Частично'}}</span><span class="meta">{{time(s.duration)}} · {{sessionStats(s).sets}} подходов</span></div></button><div class="history-metrics"><span>{{sessionStats(s).exercises}} упражнений</span><span>{{sessionStats(s).reps}} повторений</span><span>{{displayWeight(sessionStats(s).volume,store.state.settings.weightUnit)}} с отягощением</span></div><div v-if="open===s.id" class="history-detail"><p class="help">Собственный вес отдельно: {{sessionStats(s).bodyweightReps}} повторений · {{sessionStats(s).bodyweightSeconds}} секунд. Тоннаж двух гантелей учитывает их суммарный вес.</p><section v-for="b in s.exerciseResults" :key="b.exerciseId" class="history-exercise"><div class="section-heading"><h3>{{exerciseById[b.exerciseId]!.name}}</h3><span class="meta">{{b.effort?effortLabels[b.effort]:'Без оценки'}}</span></div><div class="table-scroll"><table><thead><tr><th>Подход</th><th>Цель</th><th>Результат{{exerciseById[b.exerciseId]!.unilateral?' Л / П':''}}</th><th>{{exerciseById[b.exerciseId]!.equipment==='dumbbell'?'Одна гантель':'Вес'}}</th><th>Статус</th></tr></thead><tbody><tr v-for="r in b.results" :key="r.id"><td>{{r.isWarmup?'Разминка':r.setNumber}}</td><td>{{r.targetReps}}{{exerciseById[b.exerciseId]!.measurementType==='seconds'?' сек.':''}}</td><td>{{r.actualReps}}{{r.actualRepsRight!==undefined?` / ${r.actualRepsRight}`:''}}</td><td>{{displayWeight(r.weight,store.state.settings.weightUnit)}}</td><td>{{r.skipped?'Пропущен':'Выполнен'}}</td></tr><tr v-if="!b.results.length"><td colspan="5">Упражнение не начато</td></tr></tbody></table></div></section></div></article></div>
</template>
