<script setup lang="ts">
import { computed, ref } from 'vue'
import { X } from '@lucide/vue'
import { exercises, equipmentLabels } from '../data/exercises'
import { useAppStore } from '../stores/app'

import { formatDate, displayWeight } from '../shared/format'
import ExerciseDemonstration from '../components/ExerciseDemonstration.vue'
import ExerciseThumbnail from '../components/ExerciseThumbnail.vue'
import { t } from '../i18n'
const store=useAppStore(),search=ref(''),equipment=ref(''),selected=ref('')
const filtered=computed(()=>exercises.filter(e=>(!equipment.value||e.equipment===equipment.value)&&`${e.name} ${e.englishName} ${e.primaryMuscles.join(' ')} ${t(e.name)} ${e.primaryMuscles.map(t).join(' ')}`.toLowerCase().includes(search.value.toLowerCase())))
const exercise=computed(()=>exercises.find(e=>e.id===selected.value))
const history=computed(()=>store.state.sessions.filter(s=>s.status!=='active'&&s.exerciseResults.some(r=>r.exerciseId===selected.value&&r.results.some(x=>x.completed&&!x.isWarmup))).reverse())
</script>
<template>
  <div class="page-heading"><div><h1>{{ $t("Упражнения") }}</h1></div><span class="tag">{{$t(exercises.length)}}</span></div>
  <div class="filter-bar panel"><label class="grow">{{ $t("Найти упражнение") }}<input v-model="search" type="search" :placeholder="$t(&quot;Название, мышца или английское название&quot;)"/></label><label>{{ $t("Оборудование") }}<select v-model="equipment"><option value="">{{ $t("Всё оборудование") }}</option><option v-for="(name,id) in equipmentLabels" :key="id" :value="id">{{$t(name)}}</option></select></label></div>
  <div class="exercise-library"><button v-for="e in filtered" :key="e.id" class="panel library-card" @click="selected=e.id"><span class="small-tag">{{$t(equipmentLabels[e.equipment])}}</span><ExerciseThumbnail :exercise-id="e.id"/><h2>{{$t(e.name)}}</h2><span v-if="$locale==='ru'" class="meta">{{$t(e.englishName)}}</span><p>{{$t(e.primaryMuscles.join(' · '))}}</p><span class="subtle-link">{{ $t("Техника и история") }}</span></button></div><p v-if="!filtered.length" class="empty panel">{{ $t("Ничего не найдено. Попробуйте другое название.") }}</p>
  <div v-if="exercise" class="modal-backdrop" @click.self="selected='' "><section class="modal wide panel stack" role="dialog" aria-modal="true" aria-labelledby="exercise-title"><div class="section-heading"><span class="tag">{{$t(equipmentLabels[exercise.equipment])}}</span><button class="icon-button" :aria-label="$t(&quot;Закрыть&quot;)" @click="selected='' "><X :size="22"/></button></div><div><h2 id="exercise-title">{{$t(exercise.name)}}</h2><p v-if="$locale==='ru'">{{$t(exercise.englishName)}}</p></div><ExerciseDemonstration :exercise="exercise"/><div><h3>{{ $t("Техника выполнения") }}</h3><ol><li v-for="text in exercise.instructions" :key="text">{{$t(text)}}</li></ol></div><div class="two-col"><div><h3>{{ $t("Основные мышцы") }}</h3><p>{{$t(exercise.primaryMuscles.join(', '))}}</p><h3>{{ $t("Вспомогательные мышцы") }}</h3><p>{{$t(exercise.secondaryMuscles.join(', ')||'—')}}</p></div><div><h3>{{ $t("Частые ошибки") }}</h3><ul><li v-for="text in exercise.commonMistakes" :key="text">{{$t(text)}}</li></ul></div></div><p class="help">{{$t(exercise.unilateral?'Выполняйте подход обеими сторонами. Повторения записываются отдельно.':'')}} {{$t(exercise.weightMode==='two-dumbbells'?'Вес вводится для одной гантели; в тоннаже учитываются обе.':exercise.weightMode==='one-dumbbell'?'Вес вводится для одной гантели.':'')}}</p><div><h3>{{ $t("Ваша история") }}</h3><p v-if="!history.length">{{ $t("Вы ещё не выполняли это упражнение.") }}</p><RouterLink v-for="s in history" :key="s.id" :to="`/history?session=${s.id}`" class="record-row" @click="selected='' "><span>{{$t(formatDate(s.startedAt.slice(0,10)))}}</span><span>{{$t(displayWeight(s.exerciseResults.find(r=>r.exerciseId===selected)!.workingWeight,store.state.settings.weightUnit))}}</span></RouterLink></div></section></div>
</template>
