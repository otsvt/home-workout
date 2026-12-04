<script setup lang="ts">
import { formatDate } from '../shared/format'
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { Play, CalendarDays, Clock3, Dumbbell, Check } from '@lucide/vue'
import { useAppStore } from '../stores/app'
import { exerciseById } from '../data/exercises'
import { templateById } from '../data/programs'
import { dateKey, weekDates } from '../domain/calendar'
import { periodSets } from '../domain/progression'
import { estimateWorkoutDuration } from '../domain/duration'
import { unlockAudio } from '../shared/audio'
import QuickWorkouts from '../components/QuickWorkouts.vue'
import ProgramWeekOverview from '../components/ProgramWeekOverview.vue'
const store=useAppStore(),router=useRouter()
const workout=computed(()=>store.next?templateById[store.next.workoutTemplateId]:undefined)
const completed=computed(()=>store.enrollment?.scheduledWorkouts.filter(w=>w.status==='completed').length??0)
const percentage=computed(()=>Math.round(completed.value/(store.enrollment?.scheduledWorkouts.length??1)*100))
const dates=computed(()=>weekDates())
const trainedToday=computed(()=>store.state.sessions.some(s=>s.status!=='active'&&s.kind!=='quick'&&s.enrollmentId===store.enrollment?.id&&s.finishedAt&&dateKey(new Date(s.finishedAt))===dateKey()))
const weekendRest=computed(()=>!!store.program?.fixedSchedule&&!store.program.schedule.includes(new Date().getDay()))
function entry(date:string){return store.enrollment?.scheduledWorkouts.find(w=>w.date===date)}
async function launch(){unlockAudio();if(store.active||await store.start())await router.push('/workout')}
</script>
<template>
  <div class="page-heading"><div><h1>{{ $t("Тренировки") }}</h1><p>{{$t(formatDate(dateKey(),{weekday:'long',day:'numeric',month:'long'}))}}</p></div><RouterLink to="/calendar" class="button secondary"><CalendarDays :size="17"/>{{ $t("Календарь") }}</RouterLink></div>
  <template v-if="store.program&&store.enrollment">
    <div class="dashboard-grid"><div class="stack">
      <section v-if="workout&&store.next" class="panel next-workout"><div class="section-heading"><span class="eyebrow accent">{{$t(store.active?.kind!=='quick'&&store.active?'ТРЕНИРОВКА НАЧАТА':store.next.date===dateKey()?'СЕГОДНЯ':store.next.date<dateKey()?'ОЖИДАЕТ ВЫПОЛНЕНИЯ':'БЛИЖАЙШАЯ ТРЕНИРОВКА')}}</span><span class="tag">{{ $t("Неделя") }} {{$t(store.next.week)}} / 8</span></div>
        <p class="meta">{{$t(store.program.name)}} {{ $t("· Занятие") }} {{$t(store.next.sequence)}} {{ $t("из") }} {{$t(store.enrollment.scheduledWorkouts.length)}}</p><h2 class="workout-title">{{$t(workout.name)}}</h2><p>{{$t(workout.muscleGroups.join(' · '))}}</p>
        <div class="workout-facts"><span><Clock3 :size="18"/>≈ {{$t(estimateWorkoutDuration(workout,store.next.week))}} {{ $t("мин с отдыхом") }}</span><span><Dumbbell :size="18"/>{{$t(workout.exercises.length)}} {{ $t("упражнений") }}</span><span><CalendarDays :size="18"/>{{$t(formatDate(store.next.date))}}</span></div>
        <div v-if="!store.active&&(store.next.date!==dateKey()||weekendRest)" class="rest-note">{{$t(weekendRest?'Сегодня выходной. Тренировки — с понедельника по пятницу.':trainedToday?'Сегодня занятие уже сохранено. Следующее — '+formatDate(store.next.date)+'.':store.next.date>dateKey()?'Следующее занятие — '+formatDate(store.next.date)+'.':'Занятие пропущено. Можно выполнить его сегодня или перенести в календаре.')}}</div>
        <button class="button primary start-button" :disabled="store.busy||store.active?.kind==='quick'||((trainedToday||weekendRest)&&!store.active)" @click="launch"><Play :size="19" fill="currentColor"/>{{$t(store.active&&store.active.kind!=='quick'?'Продолжить тренировку':'Начать тренировку')}}</button><p class="help">{{$t(store.next.week===1?'Адаптация: на один рабочий подход меньше.':store.next.week===5?'Восстановительная неделя: сокращённый объём, без увеличения веса.':'Вес и повторения определяются по предыдущим результатам.')}}</p>
      </section>
      <section v-else class="panel empty"><Check :size="40" class="accent"/><h2>{{ $t("Программа завершена") }}</h2><p>{{ $t("Полностью выполнено") }} {{$t(completed)}} {{ $t("из") }} {{$t(store.enrollment.scheduledWorkouts.length)}} {{ $t("занятий.") }}</p><RouterLink to="/programs" class="button primary">{{ $t("Выбрать программу") }}</RouterLink></section>
      <section class="panel"><ProgramWeekOverview :program="store.program" :enrollment="store.enrollment" :week="store.next?.week??store.enrollment.currentWeek" :next-id="store.next?.id"/></section>
      <section v-if="workout" class="panel exercise-preview"><div class="section-heading"><h2>{{ $t("В этой тренировке") }}</h2><span class="meta">{{ $t("Сначала 6 минут разминки") }}</span></div><div v-for="(item,i) in workout.exercises" :key="item.exerciseId" class="exercise-row"><span class="exercise-number">{{$t(String(i+1).padStart(2,'0'))}}</span><div class="exercise-row-main"><h3>{{$t(exerciseById[item.exerciseId]!.name)}}</h3><span class="meta">{{$t(exerciseById[item.exerciseId]!.primaryMuscles.join(' · '))}}</span></div><span class="set-label">{{$t(periodSets(item.sets,store.next!.week))}} × {{$t(item.minReps)}}{{$t(item.maxReps!==item.minReps?`–${item.maxReps}`:'')}}<small>{{$t(item.durationSeconds?'секунд':exerciseById[item.exerciseId]!.unilateral?'на сторону':'повторений')}}</small></span></div></section>
    </div><aside class="stack"><section class="panel progress-panel"><span class="eyebrow">{{ $t("ВАША ПРОГРАММА") }}</span><h2>{{$t(store.program.name)}}</h2><div class="progress-ring" :style="{'--progress':`${percentage}%`}"><div><strong>{{$t(percentage)}}<small>%</small></strong><span>{{ $t("выполнено") }}</span></div></div><div class="progress-count"><strong>{{$t(completed)}} <span>/ {{$t(store.enrollment.scheduledWorkouts.length)}}</span></strong><span class="meta">{{ $t("полных тренировок") }}</span></div><div class="divider"></div><div class="inline spread"><span class="meta">{{ $t("Текущая неделя") }}</span><strong>{{$t(store.enrollment.currentWeek)}} {{ $t("из 8") }}</strong></div></section>
      <section class="panel week-panel"><div class="section-heading"><h2>{{ $t("Эта неделя") }}</h2><CalendarDays :size="18" class="muted"/></div><div class="week-strip"><RouterLink v-for="d in dates" :key="d" to="/calendar" :class="{today:d===dateKey(),done:entry(d)?.status==='completed',planned:!!entry(d)}"><span>{{$t(formatDate(d,{weekday:'short'}))}}</span><strong><Check v-if="entry(d)?.status==='completed'" :size="16"/><template v-else>{{$t(Number(d.slice(-2)))}}</template></strong><i v-if="entry(d)&&entry(d)?.status!=='completed'"/></RouterLink></div></section>
    </aside></div>
  </template>
  <section v-else class="panel empty"><h2>{{ $t("Программа не выбрана") }}</h2><p>{{ $t("Доступны программы на 3, 4 и 5 занятий в неделю.") }}</p><RouterLink to="/programs" class="button primary">{{ $t("Выбрать программу") }}</RouterLink></section>
  <QuickWorkouts/>
</template>
