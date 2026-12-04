<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { Pause, Play, Check, X, Timer, Plus, Minus, Flag } from '@lucide/vue'
import { useAppStore } from '../stores/app'
import { exerciseById } from '../data/exercises'
import { templateById, warmup } from '../data/programs'
import { currentResult, isWarmupSet, completeSet, remainingSeconds, elapsedSeconds, hasPendingSets } from '../domain/session'
import type { Effort } from '../domain/types'
import { time, displayWeight } from '../shared/format'
import { availableWeights, nextLoad } from '../domain/progression'
import { signal, unlockAudio } from '../shared/audio'
import ExerciseDemonstration from '../components/ExerciseDemonstration.vue'
import WorkoutSummary from '../components/WorkoutSummary.vue'
import QuickWorkouts from '../components/QuickWorkouts.vue'
import { warmupVideoById } from '../data/warmupVideos'
import { exerciseVideoById } from '../data/exerciseVideos'
const store=useAppStore(),router=useRouter(),now=ref(Date.now()),finishConfirm=ref(false),reps=ref(0),right=ref(0),weight=ref(0)
const s=computed(()=>store.active),b=computed(()=>s.value?currentResult(s.value):undefined),e=computed(()=>b.value?exerciseById[b.value.exerciseId]:undefined)
const additionalSet=computed(()=>!!b.value&&b.value.plannedSets!==undefined&&s.value!.currentSetIndex>=b.value.plannedSets)
const remainingExercises=computed(()=>s.value?.exerciseResults.slice(s.value.currentExerciseIndex+1).filter(hasPendingSets).length??0)
const warming=computed(()=>b.value?isWarmupSet(b.value):false)
const warmupStage=computed(()=>s.value?warmup[s.value.warmupIndex]:undefined)
const firstExercise=computed(()=>s.value?.exerciseResults[0]?exerciseById[s.value.exerciseResults[0].exerciseId]:undefined)
const warmupDemonstration=computed(()=>{
  const stage=warmupStage.value
  if(!stage)return null
  if(stage.videoId)return {exercise:{id:stage.videoId,name:stage.name},video:warmupVideoById[stage.videoId]}
  const first=firstExercise.value
  return first?{exercise:{id:`warmup-rehearsal-${first.id}`,name:first.name},video:exerciseVideoById[first.id]}:null
})
const weightChoices=computed(()=>e.value?availableWeights(e.value,store.state.settings):[])
const progress=computed(()=>{if(!s.value)return 0;const all=s.value.exerciseResults.reduce((n,r)=>n+r.sets,0);const done=s.value.exerciseResults.reduce((n,r)=>n+r.results.filter(x=>!x.isWarmup).length,0);return Math.round(done/all*100)})
const previous=computed(()=>s.value?[...store.state.sessions].reverse().find(x=>x.status!=='active'&&x.workoutTemplateId===s.value!.workoutTemplateId):undefined)
const records=computed(()=>s.value?.exerciseResults.filter(block=>{
  const past=store.state.sessions.filter(x=>x.status!=='active').flatMap(x=>x.exerciseResults.filter(r=>r.exerciseId===block.exerciseId).flatMap(r=>r.results.filter(z=>z.completed&&!z.isWarmup).map(z=>exerciseById[block.exerciseId]!.equipment==='bodyweight'?z.actualReps:z.weight)))
  const best=Math.max(0,...past)
  return past.length>0&&block.results.some(z=>z.completed&&!z.isWarmup&&(exerciseById[block.exerciseId]!.equipment==='bodyweight'?z.actualReps:z.weight)>best)
})??[])
const recommendations=computed(()=>(s.value?.kind==='quick'?[]:s.value?.exerciseResults.map(block=>{
  const enrollment=store.state.enrollments.find(en=>en.id===s.value!.enrollmentId)!
  const current=enrollment.scheduledWorkouts.find(w=>w.id===s.value!.scheduledId)!
  const scheduled=enrollment.scheduledWorkouts.find(w=>w.sequence>current.sequence&&templateById[w.workoutTemplateId]!.exercises.some(x=>x.exerciseId===block.exerciseId))
  const plan=templateById[scheduled?.workoutTemplateId??s.value!.workoutTemplateId]!.exercises.find(x=>x.exerciseId===block.exerciseId)!
  const next=nextLoad(exerciseById[block.exerciseId]!,plan,block,store.state.settings,scheduled?.week===5||current.week===5)
  return {exerciseId:block.exerciseId,name:exerciseById[block.exerciseId]!.name,...next}
}))??[])
watch(()=>[s.value?.id,s.value?.currentExerciseIndex,s.value?.currentSetIndex,s.value?.activePhase],()=>{
  reps.value=s.value?.draftReps??0;right.value=s.value?.draftRight??0;weight.value=s.value?.draftWeight??0
},{immediate:true})
async function saveDraft(){await store.sessionAction(session=>{session.draftReps=Number(reps.value);session.draftRight=Number(right.value);session.draftWeight=Number(weight.value)})}
async function complete(skipped=false){unlockAudio();await store.sessionAction((session,state)=>{session.draftReps=Number(reps.value);session.draftRight=Number(right.value);session.draftWeight=Number(weight.value);completeSet(session,state,skipped)})}
async function warmupNext(){await store.sessionAction(session=>{session.warmupIndex++;if(session.warmupIndex>=warmup.length){session.activePhase='exercise';session.phaseEndsAt=null}else session.phaseEndsAt=Date.now()+60000})}
async function adjustRest(seconds:number){await store.sessionAction(session=>{if(session.restRemaining!==null)session.restRemaining=Math.max(0,session.restRemaining+seconds);else session.restEndsAt=Math.max(Date.now(),session.restEndsAt!+seconds*1000)})}
async function restPause(){await store.sessionAction(session=>{if(session.restRemaining!==null){session.restEndsAt=Date.now()+session.restRemaining*1000;session.restRemaining=null}else{session.restRemaining=remainingSeconds(session.restEndsAt);session.restEndsAt=null}})}
async function skipRest(){unlockAudio();await store.sessionAction(session=>{session.activePhase='exercise';session.restEndsAt=null;session.restRemaining=null})}
async function finish(){if(await store.finish()){finishConfirm.value=false;await router.push(`/history?session=${store.state.sessions.at(-1)!.id}`)}}
function assessment(effort:Effort){if(effort==='pain')store.notice=(additionalSet.value||s.value?.kind==='quick')?'Прекратите это упражнение. Не продолжайте через боль.':'Прекратите это упражнение. Не продолжайте через боль. Повышение нагрузки отключено.';void store.assess(effort)}
async function pause(){await store.pause()}
async function startSetTimer(){unlockAudio();await store.sessionAction(session=>{session.setEndsAt=Date.now()+Number(reps.value)*1000;session.setRemaining=null})}
function keydown(event:KeyboardEvent){if(['INPUT','SELECT','TEXTAREA','BUTTON','A'].includes((event.target as HTMLElement)?.tagName)||finishConfirm.value||store.busy||s.value?.activePhase==='summary')return;if(event.code==='Space'){event.preventDefault();if(s.value?.activePhase==='exercise'&&!s.value.paused)void complete();else if(s.value?.activePhase==='rest')void skipRest()}else if(event.code==='KeyP'){event.preventDefault();void pause()}}
let interval:ReturnType<typeof setInterval>
onMounted(()=>{unlockAudio();document.addEventListener('keydown',keydown);interval=setInterval(()=>{now.value=Date.now()},250)})
onBeforeUnmount(()=>{clearInterval(interval);document.removeEventListener('keydown',keydown)})
</script>
<template>
  <section v-if="!s" class="panel empty"><Flag :size="36"/><h1>{{ $t("Нет начатой тренировки") }}</h1><p>{{ $t("Откройте ближайшее занятие на главной странице.") }}</p><RouterLink to="/" class="button primary">{{ $t("На главную") }}</RouterLink></section>
  <template v-else>
    <div class="workout-header"><div><p class="eyebrow">{{$t(s.kind==='quick'?'Короткая дополнительная тренировка':store.program?.name)}}</p><h1>{{$t(templateById[s.workoutTemplateId]!.name)}}</h1></div><div class="inline"><span v-if="s.activePhase!=='summary'" class="elapsed"><Timer :size="18"/>{{$t(time(elapsedSeconds(s,now)))}}</span><button v-if="s.activePhase!=='summary'" class="button secondary" :disabled="store.busy" @click="pause"><Play v-if="s.paused" :size="17"/><Pause v-else :size="17"/>{{$t(s.paused?'Продолжить':'Пауза')}}</button><button v-if="s.activePhase!=='summary'" class="icon-button" :aria-label="$t(&quot;Завершить тренировку досрочно&quot;)" @click="finishConfirm=true"><X :size="22"/></button></div></div>
    <div v-show="s.activePhase!=='summary'" class="workout-progress" :data-phase="s.activePhase" :data-step="`${s.activePhase}:${s.currentExerciseIndex}:${s.currentSetIndex}`"><div class="inline spread"><span>{{$t(s.activePhase==='warmup'?'Разминка':additionalSet?'Дополнительные подходы':`Упражнение ${s.currentExerciseIndex+1} из ${s.exerciseResults.length}`)}}</span><span>{{$t(progress)}}{{ $t("% · осталось") }} {{$t(remainingExercises)}} {{ $t("упражнений") }}</span></div><div class="progress-track"><div :style="{width:`${progress}%`}"></div></div></div>
    <div v-if="s.paused" class="panel empty"><Pause :size="44" class="accent"/><h2>{{ $t("Тренировка на паузе") }}</h2><p>{{ $t("Таймеры остановлены. Состояние сохранено.") }}</p><button class="button primary" :disabled="store.busy" @click="pause">{{ $t("Продолжить тренировку") }}</button></div>
    <section v-else-if="s.activePhase==='warmup'" class="panel training-focus warmup-focus">
      <header class="warmup-heading"><span class="tag green">{{ $t('РАЗМИНКА ·') }} {{ s.warmupIndex+1 }} / {{ warmup.length }}</span><h2>{{ $t(warmupStage!.name) }}</h2><p>{{ $t(warmupStage!.instruction) }}</p></header>
      <div class="warmup-media"><template v-if="!warmupStage!.videoId"><span class="tag green">{{ $t('Без отягощения') }}</span><h3>{{ $t(firstExercise?.name) }}</h3></template><ExerciseDemonstration v-if="warmupDemonstration" :key="warmupDemonstration.exercise.id" :exercise="warmupDemonstration.exercise" :video="warmupDemonstration.video" autoplay/></div>
      <div class="warmup-controls"><div class="timer-number" role="timer" :aria-label="$t('Оставшееся время разминки')">{{ time(remainingSeconds(s.phaseEndsAt,now)) }}</div><button class="button primary" :disabled="store.busy" @click="warmupNext">{{ $t('Этап выполнен') }}</button><p class="warmup-auto">{{ $t('Следующий этап начнётся автоматически.') }}</p></div>
    </section>
    <WorkoutSummary v-else-if="s.activePhase==='summary'" :session="s" :previous="previous" :weight-unit="store.state.settings.weightUnit" :busy="store.busy" :records="records.map(block=>exerciseById[block.exerciseId]!.name)" :recommendations="recommendations" @finish="finish" @continue="store.continueWorkout($event)"/>
    <div v-else-if="b&&e" class="active-workout-grid workout-stage-layout">
      <section class="panel exercise-stage" aria-labelledby="exercise-stage-title">
        <header class="exercise-stage-heading"><h2 id="exercise-stage-title">{{ $t(e.name) }}</h2><p>{{ $t(e.primaryMuscles.join(' · ')) }}</p></header>
        <ExerciseDemonstration :key="e.id" :exercise="e" autoplay/>
        <div class="workout-coaching">
          <section class="coaching-card coaching-correct"><h3><Check :size="24" aria-hidden="true"/>{{ $t('Техника выполнения') }}</h3><ul><li v-for="instruction in e.instructions" :key="instruction">{{ $t(instruction) }}</li></ul></section>
          <section class="coaching-card coaching-mistakes"><h3><X :size="24" aria-hidden="true"/>{{ $t('Частые ошибки') }}</h3><ul><li v-for="mistake in e.commonMistakes" :key="mistake">{{ $t(mistake) }}</li></ul></section>
        </div>
        <p class="load-guidance stage-load-guidance">{{ $t(warming?'Лёгкий пробный подход. Используйте минимальный доступный вес и оцените технику.':additionalSet?'Дополнительный подход. Вес можно изменить в боковой панели; оставляйте запас 2–3 повторения.':b.recommendation) }}</p>
      </section>
      <aside class="panel exercise-focus workout-controls" :aria-label="$t('Управление тренировкой')">
        <span class="tag" :class="{'green':s.activePhase==='exercise'&&!warming}">{{ $t(s.activePhase==='rest'?'ВОССТАНОВЛЕНИЕ':s.activePhase==='assessment'?e.name:warming?'РАЗМИНОЧНЫЙ ПОДХОД':additionalSet?'ДОПОЛНИТЕЛЬНЫЙ ПОДХОД':`ПОДХОД ${s.currentSetIndex+1} ИЗ ${b.sets}`) }}</span>
        <section v-if="s.activePhase==='rest'" class="workout-rest-controls">
          <h2>{{ $t('Время отдохнуть') }}</h2>
          <div class="timer-number accent" role="timer" :aria-label="$t('Оставшееся время отдыха')">{{ time(s.restRemaining??remainingSeconds(s.restEndsAt,now)) }}</div>
          <div class="rest-adjustments"><button class="button secondary" :disabled="store.busy" @click="adjustRest(-15)"><Minus :size="18"/>{{ $t('15 сек.') }}</button><button class="button secondary" :disabled="store.busy" @click="adjustRest(15)"><Plus :size="18"/>{{ $t('15 сек.') }}</button></div>
          <button class="button secondary full" :disabled="store.busy" @click="restPause"><Play v-if="s.restRemaining!==null" :size="20"/><Pause v-else :size="20"/>{{ $t(s.restRemaining!==null?'Продолжить таймер':'Пауза таймера') }}</button>
          <p class="next-set-note">{{ $t(warming?'Разминочный подход':`Подход ${s.currentSetIndex+1} из ${b.sets}`) }} · {{ warming?6:b.targetReps }} {{ $t(e.measurementType==='seconds'?'сек.':'повт.') }}{{ $t(e.unilateral?' на сторону':'') }}<template v-if="e.equipment!=='bodyweight'"> · {{ displayWeight(s.draftWeight,store.state.settings.weightUnit) }}</template></p>
          <button class="button primary full" :disabled="store.busy" @click="skipRest">{{ $t('Пропустить отдых') }}</button>
        </section>
        <section v-else-if="s.activePhase==='assessment'" class="workout-assessment-controls">
          <h2>{{ $t('Как далось упражнение?') }}</h2><p>{{ $t('Оценка определяет нагрузку в следующий раз.') }}</p>
          <div class="effort-grid"><button class="button secondary" :disabled="store.busy" @click="assessment('easy')">{{ $t('Легко') }}<span>{{ $t('Запас 3+ повторения') }}</span></button><button class="button primary" :disabled="store.busy" @click="assessment('normal')">{{ $t('Нормально') }}<span>{{ $t('Запас 2 повторения') }}</span></button><button class="button secondary" :disabled="store.busy" @click="assessment('hard')">{{ $t('Тяжело') }}<span>{{ $t('Запас меньше 2') }}</span></button><button class="button secondary" :disabled="store.busy" @click="assessment('failed')">{{ $t('Не смог выполнить') }}<span>{{ $t('Цель не достигнута') }}</span></button><button class="button danger-outline" :disabled="store.busy" @click="assessment('pain')">{{ $t('Возникла боль') }}<span>{{ $t('Прекратить упражнение') }}</span></button></div>
        </section>
        <section v-else class="workout-set-controls">
          <div class="target-display" :class="{'bodyweight-target':e.equipment==='bodyweight'}"><div><strong>{{ warming?6:b.targetReps }}</strong><span>{{ $t(e.measurementType==='seconds'?'секунд':e.unilateral?'повторений на сторону':'повторений') }}</span></div><div v-if="e.equipment!=='bodyweight'"><strong>{{ displayWeight(s.draftWeight,store.state.settings.weightUnit) }}</strong><span>{{ $t(e.weightMode==='two-dumbbells'?'каждая гантель':e.weightMode==='one-dumbbell'?'одна гантель':'общий вес штанги') }}</span></div></div>
          <div v-if="e.measurementType==='seconds'&&!warming" class="set-timer"><button class="button secondary full" :disabled="!!s.setEndsAt||store.busy" @click="startSetTimer">{{ $t('Запустить таймер удержания') }}</button><strong v-if="s.setEndsAt" role="timer">{{ time(remainingSeconds(s.setEndsAt,now)) }}</strong><span v-if="s.setRemaining===0" class="accent">{{ $t('Время вышло') }}</span><p>{{ $t('После сигнала отметьте результат вручную.') }}</p></div>
          <form @submit.prevent="complete()"><div class="actual-inputs"><label>{{ $t(e.measurementType==='seconds'?'Фактически, секунд':e.unilateral?'Повторения слева':'Фактические повторения') }}<input v-model.number="reps" type="number" min="0" max="1000" step="1" :disabled="store.busy" @change="saveDraft"/></label><label v-if="e.unilateral">{{ $t('Повторения справа') }}<input v-model.number="right" type="number" min="0" max="1000" step="1" :disabled="store.busy" @change="saveDraft"/></label><label v-if="e.equipment!=='bodyweight'">{{ $t(e.equipment==='dumbbell'?'Вес одной гантели':'Общий вес штанги') }}<select v-model.number="weight" :disabled="store.busy" @change="saveDraft"><option v-for="w in weightChoices" :key="w" :value="w">{{ displayWeight(w,store.state.settings.weightUnit) }}</option></select></label></div><button class="button primary complete-button" :disabled="store.busy" type="submit"><Check :size="24"/>{{ $t('Подход выполнен') }}</button></form>
          <div class="workout-skip-actions"><button class="button text-button" :disabled="store.busy" @click="complete(true)">{{ $t('Пропустить подход') }}</button><button class="button text-button" :disabled="store.busy" @click="assessment('failed')">{{ $t('Пропустить упражнение') }}</button><button class="button text-button danger-text" :disabled="store.busy" @click="assessment('pain')">{{ $t('Возникла боль') }}</button></div>
          <p class="previous-load">{{ $t('Предыдущий рабочий вес:') }} {{ $t(b.previousWeight===null?'первое выполнение':displayWeight(b.previousWeight,store.state.settings.weightUnit)) }}{{ $t(e.weightMode==='two-dumbbells'?' на одну гантель':'') }}</p>
        </section>
        <section v-if="s.activePhase!=='assessment'" class="workout-sets"><h3>{{ $t('Подходы') }}</h3><div class="set-dots"><span v-for="n in b.sets" :key="n" :class="{done:b.results.some(r=>!r.isWarmup&&r.setNumber===n&&r.completed),skipped:b.results.some(r=>!r.isWarmup&&r.setNumber===n&&r.skipped),current:n===s.currentSetIndex+1,extra:n>(b.plannedSets??b.sets)}">{{ n }}</span></div><p>{{ $t('Отдых между подходами:') }} {{ b.restSeconds }} {{ $t('сек.') }}</p></section>
      </aside>
    </div>
    <QuickWorkouts v-if="s.activePhase==='summary'"/>
    <div v-if="finishConfirm" class="modal-backdrop"><section class="modal panel stack" role="dialog" aria-modal="true" aria-labelledby="finish-title"><h2 id="finish-title">{{ $t("Завершить тренировку?") }}</h2><p>{{ $t("Выполненные подходы сохранятся. Незаконченная тренировка будет отмечена как частичная.") }}</p><button class="button primary" :disabled="store.busy" @click="finish">{{ $t("Сохранить и завершить") }}</button><button class="button secondary" @click="finishConfirm=false">{{ $t("Вернуться к тренировке") }}</button></section></div>
  </template>
</template>
<style scoped>
.training-focus.warmup-focus{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(240px,.8fr);max-width:1200px;padding:32px;gap:24px 32px;text-align:left;align-items:center}.warmup-heading{grid-column:1/-1;display:flex;flex-direction:column;align-items:start;gap:14px}.warmup-heading h2{margin:0}.warmup-heading p{max-width:1000px}.warmup-media{min-width:0;width:100%;align-self:start}.warmup-media>h3{margin:12px 0;font-size:1.333rem;line-height:1.4}.warmup-media :deep(.exercise-demonstration){margin:0}.warmup-media :deep(.demonstration-stage){min-height:220px}.warmup-media>.tag{margin-bottom:6px}.warmup-controls{display:flex;flex-direction:column;align-items:stretch;gap:24px;text-align:center;width:100%;min-width:0}.warmup-controls .timer-number{font-size:clamp(4.5rem,8vw,7rem);white-space:nowrap}.warmup-controls .button.primary{min-width:0;width:100%}.warmup-controls .warmup-auto{font-size:1.111rem;color:var(--muted);line-height:1.5}
@media(max-width:1100px){.training-focus.warmup-focus{grid-template-columns:minmax(0,1fr);padding:26px;gap:24px}.warmup-controls{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);align-items:center;gap:14px 18px}.warmup-controls .timer-number{font-size:clamp(2.5rem,10vw,4rem)}.warmup-controls .button.primary{font-size:1.111rem;padding:12px;min-height:62px}.warmup-controls .warmup-auto{grid-column:1/-1;font-size:1rem}.warmup-heading p{font-size:1.222rem}}
@media(max-width:480px){.training-focus.warmup-focus{padding:22px 18px}.warmup-heading h2{font-size:1.8rem}.warmup-media :deep(.demonstration-stage){min-height:180px}}

.workout-stage-layout{grid-template-columns:minmax(0,1fr) minmax(310px,350px);align-items:start;gap:24px}.exercise-stage{min-width:0;padding:26px}.exercise-stage-heading h2{font-size:clamp(1.7rem,2.4vw,2.3rem);line-height:1.3;margin:0 0 12px}.exercise-stage-heading p{font-size:1.111rem;color:var(--muted)}.exercise-stage :deep(.exercise-demonstration){margin:24px 0}.exercise-stage :deep(.demonstration-stage){min-height:0;aspect-ratio:16/9}.workout-coaching{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr);gap:20px}.coaching-card{padding:18px 20px;background:var(--input);border-radius:8px;border-left:3px solid var(--accent);min-width:0}.coaching-card h3{display:flex;align-items:center;gap:10px;font-size:1.111rem;margin:0 0 16px}.coaching-card h3 svg{flex-shrink:0;color:var(--accent)}.coaching-card ul{padding-left:20px;margin:0;display:flex;flex-direction:column;gap:14px}.coaching-card li{font-size:1.111rem;line-height:1.6}.coaching-mistakes{border-left-color:var(--danger)}.coaching-mistakes h3 svg{color:var(--danger)}.stage-load-guidance{font-size:1.111rem;line-height:1.6;margin:22px 0 0;padding:18px 20px}
.workout-controls{position:sticky;top:24px;padding:24px;min-width:0}.workout-controls>.tag{margin-bottom:20px;max-width:100%}.workout-controls h2{font-size:1.333rem;line-height:1.4;margin:0 0 16px}.workout-controls .target-display{gap:16px;margin:0 0 22px}.workout-controls .target-display strong{font-size:1.7rem;line-height:1.3;letter-spacing:-.025em;overflow-wrap:anywhere}.workout-controls .target-display span{font-size:1rem;line-height:1.5}.workout-controls .bodyweight-target{grid-template-columns:1fr}.workout-controls .actual-inputs{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;align-items:end;margin-bottom:18px}.workout-controls .actual-inputs label{min-width:0;font-size:1rem}.workout-controls .actual-inputs input,.workout-controls .actual-inputs select{font-size:1.111rem;min-height:54px}.workout-controls .actual-inputs label:last-child:nth-child(3){grid-column:1/-1}.workout-controls .complete-button{font-size:1.111rem;min-height:60px;line-height:1.4}.workout-controls .workout-skip-actions{display:flex;flex-direction:column;align-items:stretch;gap:0;margin-top:14px}.workout-controls .workout-skip-actions .button{font-size:1rem;justify-content:start;min-height:42px;padding:9px 0}.previous-load{font-size:1rem;color:var(--muted);line-height:1.6;margin-top:14px}.workout-sets{margin-top:20px;padding-top:20px;border-top:1px solid var(--border)}.workout-sets h3{font-size:1rem}.workout-sets .set-dots{gap:8px;flex-wrap:wrap;margin:14px 0}.workout-sets .set-dots .extra{border-color:var(--accent);border-style:dashed}.workout-sets p{font-size:1rem;color:var(--muted)}.workout-rest-controls{display:flex;flex-direction:column;gap:16px}.workout-rest-controls h2{margin:0}.workout-rest-controls .timer-number{font-size:clamp(3rem,5vw,4.2rem);text-align:center;white-space:nowrap}.rest-adjustments{display:grid;grid-template-columns:1fr 1fr;gap:12px}.workout-controls .button{font-size:1rem}.workout-controls .button.primary{font-size:1.111rem;min-height:60px}.workout-controls .next-set-note{font-size:1rem;line-height:1.6;margin:0;padding:14px;background:var(--input);border-radius:8px}.workout-assessment-controls>p{font-size:1rem;line-height:1.6}.workout-assessment-controls .effort-grid{grid-template-columns:1fr;gap:10px;margin-top:18px}.workout-assessment-controls .effort-grid .button{font-size:1.111rem;min-height:68px;padding:12px}.workout-assessment-controls .effort-grid .button span{font-size:1rem}.workout-controls .set-timer{display:flex;flex-direction:column;align-items:start;gap:12px;margin:18px 0}.workout-controls .set-timer strong{font-size:2rem;font-variant-numeric:tabular-nums}.workout-controls .set-timer p{font-size:1rem;line-height:1.5}
@media(max-width:1200px){.workout-coaching{grid-template-columns:1fr}.workout-stage-layout{grid-template-columns:minmax(0,1fr) 310px;gap:18px}.exercise-stage,.workout-controls{padding:22px}}
@media(max-width:1050px){.workout-stage-layout{grid-template-columns:minmax(0,1fr)}.workout-controls{position:static}.workout-coaching{grid-template-columns:repeat(2,minmax(0,1fr))}.workout-controls .workout-skip-actions{flex-direction:row;flex-wrap:wrap;gap:4px 20px}}
@media(max-width:620px){.exercise-stage,.workout-controls{padding:20px}.workout-coaching{grid-template-columns:1fr}.coaching-card{padding:18px 16px}.exercise-stage-heading h2{font-size:1.7rem}.coaching-card li{font-size:1.111rem}.workout-controls .actual-inputs{gap:12px}}
</style>

