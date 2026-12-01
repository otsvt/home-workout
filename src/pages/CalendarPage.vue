<script setup lang="ts">
import { computed, ref } from 'vue'
import { ChevronLeft, ChevronRight, CalendarDays } from '@lucide/vue'
import { useAppStore } from '../stores/app'
import { addDays, dateKey, formatDate, monthDates, parseDate, weekDates } from '../domain/calendar'
import { templateById } from '../data/programs'
import { estimateWorkoutDuration } from '../domain/duration'
const store=useAppStore(),selected=ref(dateKey()),month=ref(dateKey().slice(0,7)),mode=ref('month'),moveDate=ref(dateKey())
const dates=computed(()=>mode.value==='week'?weekDates(selected.value):monthDates(month.value))
const item=computed(()=>store.enrollment?.scheduledWorkouts.find(w=>w.date===selected.value))
const template=computed(()=>item.value?templateById[item.value.workoutTemplateId]:undefined)
function entry(date:string){return store.enrollment?.scheduledWorkouts.find(w=>w.date===date)}
function status(date:string){const e=entry(date);return !e?'rest':e.status==='upcoming'&&e.date<dateKey()?'missed':e.status}
const labels:Record<string,string>={rest:'День отдыха',upcoming:'Предстоит',completed:'Выполнено',partial:'Частично',missed:'Пропущено'}
function navigate(direction:number){if(mode.value==='week'){selected.value=addDays(selected.value,direction*7);month.value=selected.value.slice(0,7)}else{const d=parseDate(`${month.value}-01`);d.setMonth(d.getMonth()+direction);month.value=dateKey(d).slice(0,7)}}
function select(date:string){selected.value=date;moveDate.value=date<dateKey()?dateKey():date}
async function move(){if(item.value&&await store.move(item.value.id,moveDate.value))select(moveDate.value)}
</script>
<template>
  <div class="page-heading"><div><h1>Календарь</h1></div><div class="segmented"><button :class="{selected:mode==='month'}" @click="mode='month'">Месяц</button><button :class="{selected:mode==='week'}" @click="mode='week'">Неделя</button></div></div>
  <div v-if="!store.enrollment" class="panel empty"><CalendarDays :size="36"/><h2>Сначала выберите программу</h2><p>После выбора здесь появится расписание на все 8 недель.</p><RouterLink to="/programs" class="button primary">Выбрать программу</RouterLink></div>
  <div v-else class="calendar-layout"><section class="panel"><div class="section-heading"><h2>{{formatDate(`${month}-01`,{month:'long',year:'numeric'})}}</h2><div class="inline"><button class="icon-button" aria-label="Предыдущий период" @click="navigate(-1)"><ChevronLeft :size="20"/></button><button class="button text-button" @click="month=dateKey().slice(0,7);select(dateKey())">Сегодня</button><button class="icon-button" aria-label="Следующий период" @click="navigate(1)"><ChevronRight :size="20"/></button></div></div><div class="calendar-grid"><span v-for="d in ['ПН','ВТ','СР','ЧТ','ПТ','СБ','ВС']" :key="d" class="calendar-weekday">{{d}}</span><button v-for="date in dates" :key="date" class="calendar-cell" :class="[status(date),{outside:date.slice(0,7)!==month,selected:date===selected,today:date===dateKey()}]" :aria-label="`${formatDate(date)}: ${labels[status(date)]}`" :aria-pressed="date===selected" @click="select(date)"><span>{{Number(date.slice(-2))}}</span><small v-if="entry(date)">{{templateById[entry(date)!.workoutTemplateId]!.name.split(' · ')[0]}}</small><i v-if="entry(date)"/></button></div><div class="legend"><span v-for="statusName in ['upcoming','completed','partial','missed','rest']" :key="statusName"><i :class="statusName"/>{{labels[statusName]}}</span></div></section>
  <aside class="panel calendar-detail stack"><span class="eyebrow">{{formatDate(selected,{weekday:'long'})}}</span><h2>{{formatDate(selected)}}</h2><span class="tag" :class="{'green':status(selected)==='completed'}">{{labels[status(selected)]}}</span><template v-if="template&&item"><h3>{{template.name}}</h3><p>{{template.muscleGroups.join(' · ')}}</p><p class="meta">Неделя {{item.week}} · Занятие {{item.sequence}} · ≈ {{estimateWorkoutDuration(template,item.week)}} мин</p><RouterLink v-if="item.sessionId" :to="item.status==='upcoming'?'/workout':`/history?session=${item.sessionId}`" class="button secondary">{{item.status==='upcoming'?'Продолжить тренировку':'Посмотреть результаты'}}</RouterLink><template v-if="item.status==='upcoming'&&!item.sessionId"><div class="divider"></div><h3>Перенести занятие</h3><p class="help">Последующие занятия сдвинутся по выбранным тренировочным дням. Порядок сохраняется, двух тренировок в один день не будет.</p><label>Новая дата<input v-model="moveDate" type="date" :min="dateKey()"/></label><button class="button secondary" :disabled="store.busy||!moveDate" @click="move">Перенести</button></template></template><template v-else><p>На эту дату занятие не запланировано.</p></template></aside></div>
</template>
