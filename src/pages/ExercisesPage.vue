<script setup lang="ts">
import { computed, ref } from 'vue'
import { X } from '@lucide/vue'
import { exercises, equipmentLabels } from '../data/exercises'
import { useAppStore } from '../stores/app'
import { formatDate } from '../domain/calendar'
import { displayWeight } from '../shared/format'
import ExerciseDemonstration from '../components/ExerciseDemonstration.vue'
import ExerciseThumbnail from '../components/ExerciseThumbnail.vue'
const store=useAppStore(),search=ref(''),equipment=ref(''),selected=ref('')
const filtered=computed(()=>exercises.filter(e=>(!equipment.value||e.equipment===equipment.value)&&`${e.name} ${e.englishName} ${e.primaryMuscles.join(' ')}`.toLowerCase().includes(search.value.toLowerCase())))
const exercise=computed(()=>exercises.find(e=>e.id===selected.value))
const history=computed(()=>store.state.sessions.filter(s=>s.status!=='active'&&s.exerciseResults.some(r=>r.exerciseId===selected.value&&r.results.some(x=>x.completed&&!x.isWarmup))).reverse())
</script>
<template>
  <div class="page-heading"><div><h1>Упражнения</h1></div><span class="tag">{{exercises.length}}</span></div>
  <div class="filter-bar panel"><label class="grow">Найти упражнение<input v-model="search" type="search" placeholder="Название, мышца или английское название"/></label><label>Оборудование<select v-model="equipment"><option value="">Всё оборудование</option><option v-for="(name,id) in equipmentLabels" :key="id" :value="id">{{name}}</option></select></label></div>
  <div class="exercise-library"><button v-for="e in filtered" :key="e.id" class="panel library-card" @click="selected=e.id"><span class="small-tag">{{equipmentLabels[e.equipment]}}</span><ExerciseThumbnail :exercise-id="e.id"/><h2>{{e.name}}</h2><span class="meta">{{e.englishName}}</span><p>{{e.primaryMuscles.join(' · ')}}</p><span class="subtle-link">Техника и история</span></button></div><p v-if="!filtered.length" class="empty panel">Ничего не найдено. Попробуйте другое название.</p>
  <div v-if="exercise" class="modal-backdrop" @click.self="selected='' "><section class="modal wide panel stack" role="dialog" aria-modal="true" aria-labelledby="exercise-title"><div class="section-heading"><span class="tag">{{equipmentLabels[exercise.equipment]}}</span><button class="icon-button" aria-label="Закрыть" @click="selected='' "><X :size="22"/></button></div><div><h2 id="exercise-title">{{exercise.name}}</h2><p>{{exercise.englishName}}</p></div><ExerciseDemonstration :exercise="exercise"/><div><h3>Техника выполнения</h3><ol><li v-for="text in exercise.instructions" :key="text">{{text}}</li></ol></div><div class="two-col"><div><h3>Основные мышцы</h3><p>{{exercise.primaryMuscles.join(', ')}}</p><h3>Вспомогательные мышцы</h3><p>{{exercise.secondaryMuscles.join(', ')||'—'}}</p></div><div><h3>Частые ошибки</h3><ul><li v-for="text in exercise.commonMistakes" :key="text">{{text}}</li></ul></div></div><p class="help">{{exercise.unilateral?'Выполняйте подход обеими сторонами. Повторения записываются отдельно.':''}} {{exercise.weightMode==='two-dumbbells'?'Вес вводится для одной гантели; в тоннаже учитываются обе.':exercise.weightMode==='one-dumbbell'?'Вес вводится для одной гантели.':''}}</p><div><h3>Ваша история</h3><p v-if="!history.length">Вы ещё не выполняли это упражнение.</p><RouterLink v-for="s in history" :key="s.id" :to="`/history?session=${s.id}`" class="record-row" @click="selected='' "><span>{{formatDate(s.startedAt.slice(0,10))}}</span><span>{{displayWeight(s.exerciseResults.find(r=>r.exerciseId===selected)!.workingWeight,store.state.settings.weightUnit)}}</span></RouterLink></div></section></div>
</template>
