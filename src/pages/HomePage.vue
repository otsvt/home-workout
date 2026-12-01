<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { Play, CalendarDays, Clock3, Dumbbell, Check, Activity, BookOpen } from '@lucide/vue'
import { useAppStore } from '../stores/app'
import { exerciseById } from '../data/exercises'
import { templateById } from '../data/programs'
import { dateKey, formatDate, weekDates } from '../domain/calendar'
import { periodSets } from '../domain/progression'
import { unlockAudio } from '../shared/audio'
const store=useAppStore(),router=useRouter()
const workout=computed(()=>store.next?templateById[store.next.workoutTemplateId]:undefined)
const completed=computed(()=>store.enrollment?.scheduledWorkouts.filter(w=>w.status==='completed').length??0)
const percentage=computed(()=>Math.round(completed.value/(store.enrollment?.scheduledWorkouts.length??1)*100))
const dates=computed(()=>weekDates())
const trainedToday=computed(()=>store.state.sessions.some(s=>s.status!=='active'&&s.enrollmentId===store.enrollment?.id&&s.finishedAt&&dateKey(new Date(s.finishedAt))===dateKey()))
function entry(date:string){return store.enrollment?.scheduledWorkouts.find(w=>w.date===date)}
async function launch(){unlockAudio();if(store.active||await store.start())await router.push('/workout')}
</script>
<template>
  <div class="page-heading"><div><p class="eyebrow">{{formatDate(dateKey(),{weekday:'long',day:'numeric',month:'long'})}}</p><h1>Сила в регулярности<span class="accent">.</span></h1><p>{{store.program?'Ваш план на сегодня. Один подход за другим.':'Готовые силовые программы для занятий дома.'}}</p></div><RouterLink to="/calendar" class="button secondary"><CalendarDays :size="17"/>Календарь</RouterLink></div>
  <template v-if="store.program&&store.enrollment">
    <div class="dashboard-grid"><div class="stack">
      <section v-if="workout&&store.next" class="panel next-workout"><div class="section-heading"><span class="eyebrow accent">{{store.active?'ТРЕНИРОВКА НАЧАТА':store.next.date===dateKey()?'СЕГОДНЯ':store.next.date<dateKey()?'ОЖИДАЕТ ВЫПОЛНЕНИЯ':'БЛИЖАЙШАЯ ТРЕНИРОВКА'}}</span><span class="tag">Неделя {{store.next.week}} / 8</span></div>
        <p class="meta">{{store.program.name}} · Занятие {{store.next.sequence}} из {{store.enrollment.scheduledWorkouts.length}}</p><h2 class="workout-title">{{workout.name}}</h2><p>{{workout.muscleGroups.join(' · ')}}</p>
        <div class="workout-facts"><span><Clock3 :size="18"/>≈ {{workout.estimatedDuration}} мин</span><span><Dumbbell :size="18"/>{{workout.exercises.length}} упражнений</span><span><CalendarDays :size="18"/>{{formatDate(store.next.date)}}</span></div>
        <div v-if="store.next.date!==dateKey()&&!store.active" class="rest-note">{{trainedToday?'Сегодня занятие уже сохранено. Следующее — '+formatDate(store.next.date)+'.':store.next.date>dateKey()?'Сегодня по расписанию день отдыха. Следующее занятие — '+formatDate(store.next.date)+'. При желании можно начать раньше.':'Пропущенное занятие ждёт вас. Начните его сейчас или перенесите в календаре.'}}</div>
        <button class="button primary start-button" :disabled="store.busy||(trainedToday&&!store.active)" @click="launch"><Play :size="19" fill="currentColor"/>{{store.active?'Продолжить тренировку':'Начать тренировку'}}</button><p class="help">{{store.next.week===1?'Адаптация: на один рабочий подход меньше.':store.next.week===5?'Восстановительная неделя: сокращённый объём, без увеличения веса.':'Вес и повторения определяются по вашим предыдущим результатам.'}}</p>
      </section>
      <section v-else class="panel empty"><Check :size="40" class="accent"/><h2>Восемь недель позади</h2><p>Выполнено полностью {{completed}} из {{store.enrollment.scheduledWorkouts.length}} занятий. Результаты доступны в истории.</p><RouterLink to="/programs" class="button primary">Выбрать следующую программу</RouterLink></section>
      <section v-if="workout" class="panel exercise-preview"><div class="section-heading"><h2>В этой тренировке</h2><span class="meta">Сначала 6 минут разминки</span></div><div v-for="(item,i) in workout.exercises" :key="item.exerciseId" class="exercise-row"><span class="exercise-number">{{String(i+1).padStart(2,'0')}}</span><div class="exercise-row-main"><h3>{{exerciseById[item.exerciseId]!.name}}</h3><span class="meta">{{exerciseById[item.exerciseId]!.primaryMuscles.join(' · ')}}</span></div><span class="set-label">{{periodSets(item.sets,store.next!.week)}} × {{item.minReps}}{{item.maxReps!==item.minReps?`–${item.maxReps}`:''}}<small>{{item.durationSeconds?'секунд':exerciseById[item.exerciseId]!.unilateral?'на сторону':'повторений'}}</small></span></div></section>
    </div><aside class="stack"><section class="panel progress-panel"><span class="eyebrow">ВАША ПРОГРАММА</span><h2>{{store.program.name}}</h2><div class="progress-ring" :style="{'--progress':`${percentage}%`}"><div><strong>{{percentage}}<small>%</small></strong><span>выполнено</span></div></div><div class="progress-count"><strong>{{completed}} <span>/ {{store.enrollment.scheduledWorkouts.length}}</span></strong><span class="meta">полных тренировок</span></div><div class="divider"></div><div class="inline spread"><span class="meta">Текущая неделя</span><strong>{{store.enrollment.currentWeek}} из 8</strong></div></section>
      <section class="panel week-panel"><div class="section-heading"><h2>Эта неделя</h2><CalendarDays :size="18" class="muted"/></div><div class="week-strip"><RouterLink v-for="d in dates" :key="d" to="/calendar" :class="{today:d===dateKey(),done:entry(d)?.status==='completed',planned:!!entry(d)}"><span>{{formatDate(d,{weekday:'short'})}}</span><strong><Check v-if="entry(d)?.status==='completed'" :size="16"/><template v-else>{{Number(d.slice(-2))}}</template></strong><i v-if="entry(d)&&entry(d)?.status!=='completed'"/></RouterLink></div><p class="help">{{store.program.workoutsPerWeek}} занятия в неделю. Отдых — часть плана.</p></section>
      <section class="quiet-note"><Activity :size="21"/><h3>Техника прежде веса</h3><p>Оставляйте запас 2–3 повторения. При боли остановите упражнение.</p></section>
    </aside></div>
  </template>
  <template v-else><section class="panel welcome-panel"><div><span class="tag green">Штанга + гантели + собственный вес</span><h2>Меньше планирования.<br/>Больше подходов.</h2><p>Выберите готовую программу на 8 недель. Опора проведёт вас от разминки до последнего подхода и сохранит каждый результат.</p><RouterLink to="/programs" class="button primary"><Dumbbell :size="19"/>Выбрать программу</RouterLink></div><div class="welcome-plan"><div><span class="meta">ВАШ ТРЕНИРОВОЧНЫЙ ЦИКЛ</span><h3>Всё уже на своих местах</h3></div><div><CalendarDays :size="24"/><span>Готовое расписание<strong>3 или 4 занятия в неделю</strong></span></div><div><Play :size="24"/><span>Пошаговое занятие<strong>Разминка, подходы, отдых</strong></span></div><div><Activity :size="24"/><span>Постепенная прогрессия<strong>По вашим результатам</strong></span></div></div></section><div class="three-col intro-facts"><div class="panel"><strong>8 недель</strong><p>Полный цикл с адаптацией и восстановлением</p></div><div class="panel"><strong>Без регистрации</strong><p>История и прогресс сохраняются в этом браузере</p></div><div class="panel"><strong>В вашем темпе</strong><p>Состояние занятия сохраняется после каждого действия</p></div></div><RouterLink class="subtle-link inline" to="/exercises"><BookOpen :size="18"/>Посмотреть библиотеку упражнений</RouterLink></template>
</template>
