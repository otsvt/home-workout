<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { Play, Clock3 } from '@lucide/vue'
import { quickWorkouts } from '../data/quickWorkouts'
import { templateById } from '../data/programs'
import { exerciseById } from '../data/exercises'
import { useAppStore } from '../stores/app'
import { unlockAudio } from '../shared/audio'

const store=useAppStore(),router=useRouter(),selectedId=ref(quickWorkouts[0]!.id)
const selected=computed(()=>quickWorkouts.find(t=>t.id===selectedId.value)!)
const canStart=computed(()=>!store.active||store.active.activePhase==='summary')
async function launch(){unlockAudio();if(await store.startQuick(selectedId.value))await router.push('/workout')}
</script>
<template>
  <section class="panel quick-workouts" aria-labelledby="quick-workouts-title">
    <header class="section-heading"><div><h2 id="quick-workouts-title">{{ $t('Короткая тренировка') }}</h2><p>{{ $t('Выберите группу мышц. Комплекс сохранится в истории отдельно от программы.') }}</p></div><Clock3 :size="26" class="accent"/></header>
    <div class="quick-groups" role="group" :aria-label="$t('Группа мышц')"><button v-for="workout in quickWorkouts" :key="workout.id" class="button secondary" :class="{chosen:selectedId===workout.id}" :aria-pressed="selectedId===workout.id" @click="selectedId=workout.id">{{ $t(workout.name) }}</button></div>
    <div class="quick-preview"><div class="quick-recipe"><div class="inline spread"><h3>{{ $t(selected.name) }}</h3><span class="meta">≈ {{ selected.estimatedDuration }} {{ $t('мин с разминкой и отдыхом') }}</span></div><ul><li v-for="plan in selected.exercises" :key="plan.exerciseId"><span>{{ $t(exerciseById[plan.exerciseId]!.name) }}</span><strong>{{ plan.sets }} × {{ plan.minReps }} {{ $t(exerciseById[plan.exerciseId]!.measurementType==='seconds'?'сек.':exerciseById[plan.exerciseId]!.unilateral?'на сторону':'повт.') }}</strong></li></ul></div>
      <div class="quick-action"><p>{{ $t('Без оценки сложности и изменения нагрузки основной программы. Время включает разминку и отдых.') }}</p><button class="button primary" :disabled="store.busy||!canStart" @click="launch"><Play :size="22"/>{{ $t(store.active?.activePhase==='summary'?'Сохранить и начать комплекс':'Начать комплекс') }}</button><template v-if="!canStart"><p>{{ $t('Сначала завершите или продолжите начатую тренировку.') }} {{ $t(templateById[store.active!.workoutTemplateId]!.name) }}</p><RouterLink class="button secondary" to="/workout">{{ $t('Продолжить тренировку') }}</RouterLink></template></div>
    </div>
  </section>
</template>
<style scoped>
.quick-workouts{margin-top:28px}.quick-workouts .section-heading{align-items:start}.quick-workouts h2{font-size:1.5rem}.quick-workouts .section-heading p{margin-top:10px;font-size:1rem;max-width:780px}.quick-groups{display:flex;flex-wrap:wrap;gap:10px;margin:24px 0}.quick-groups .button{min-height:52px;font-size:1.111rem;padding:10px 20px}.quick-groups .chosen{border-color:var(--accent);color:var(--accent);background:var(--accent-dark)}.quick-preview{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(260px,1fr);gap:28px;border-top:1px solid var(--border);padding-top:24px}.quick-recipe h3{font-size:1.333rem}.quick-recipe .inline{align-items:start;flex-wrap:wrap}.quick-recipe ul{list-style:none;padding:0;margin:14px 0 0}.quick-recipe li{display:flex;justify-content:space-between;gap:20px;padding:14px 0;border-bottom:1px solid var(--border);margin:0;font-size:1rem;color:var(--text)}.quick-recipe li strong{white-space:nowrap;font-weight:500;color:var(--accent)}.quick-action{border-left:1px solid var(--border);padding-left:28px;display:flex;flex-direction:column;gap:18px;align-items:stretch}.quick-action p{font-size:1rem}.quick-action .primary{font-size:1.111rem;min-height:60px}
@media(max-width:900px){.quick-preview{grid-template-columns:1fr;gap:22px}.quick-action{border-left:0;padding-left:0}}@media(max-width:520px){.quick-groups .button{flex:1 0 28%;padding:10px 12px}.quick-recipe li{flex-direction:column;gap:6px}.quick-recipe li strong{white-space:normal}}
</style>
