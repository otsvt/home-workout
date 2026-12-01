<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useAppStore } from '../stores/app'
import { addDays } from '../domain/calendar'
import { bmiLabels, bmiSource, bodyMetrics, latestMeasurement, weightReminderOptions } from '../domain/bodyMetrics'
import { decimal, displayWeight, formatDate, fromKg, toKg } from '../shared/format'
import LineChart from './LineChart.vue'
import { useToday } from '../shared/useToday'

const store=useAppStore(),route=useRoute(),root=ref<HTMLElement>(),today=useToday()
const measurement=ref<number>(),measurementDate=ref(today.value),height=ref<number>(),age=ref<number>()
const reminderDays=ref(store.state.settings.weightReminderDays??7)
const profileOpen=ref(!store.state.settings.bodyProfile||addDays(store.state.settings.bodyProfile.updatedOn,365)<=today.value)
const unit=computed(()=>store.state.settings.weightUnit)
const sorted=computed(()=>[...store.state.measurements].sort((a,b)=>a.date.localeCompare(b.date)))
const latest=computed(()=>latestMeasurement(sorted.value,today.value))
const first=computed(()=>sorted.value.find(m=>m.date<=today.value))
const metrics=computed(()=>store.state.settings.bodyProfile&&latest.value?bodyMetrics(store.state.settings.bodyProfile,latest.value.weight):null)
const reminderLabels:Record<number,string>={0:'Не напоминать',1:'Каждый день',7:'Раз в неделю',14:'Раз в две недели',30:'Раз в 30 дней'}
watch(()=>{const p=store.state.settings.bodyProfile;return p?`${p.heightCm}|${p.age}|${p.updatedOn}`:''},()=>{
  height.value=store.state.settings.bodyProfile?.heightCm;age.value=store.state.settings.bodyProfile?.age
},{immediate:true})
watch(()=>store.state.settings.weightReminderDays,value=>{reminderDays.value=value??7})
watch(unit,(value,previous)=>{if(typeof measurement.value==='number')measurement.value=fromKg(toKg(measurement.value,previous),value)})
watch(today,(value,previous)=>{if(measurementDate.value===previous)measurementDate.value=value})
watch(()=>route.query.weight,async value=>{if(value==='1'){
  await nextTick();root.value?.scrollIntoView({block:'start'})
  const p=store.state.settings.bodyProfile
  if(!p||addDays(p.updatedOn,365)<=today.value)profileOpen.value=true
}},{immediate:true})
async function add(){if(await store.addMeasurement(toKg(Number(measurement.value),unit.value),measurementDate.value))measurement.value=undefined}
async function saveProfile(){if(await store.saveBodyProfile(Number(height.value),Number(age.value)))profileOpen.value=false}
</script>
<template>
  <section ref="root" class="panel stack body-metrics" aria-labelledby="body-metrics-title">
    <div><h2 id="body-metrics-title">{{ $t('Масса тела и ИМТ') }}</h2><p>{{ $t('Для наблюдения достаточно весов, роста и возраста.') }}</p></div>
    <div v-if="latest" class="body-summary">
      <div><span>{{ $t('Последний вес') }}</span><strong>{{ displayWeight(latest.weight,unit) }}</strong><small>{{ formatDate(latest.date,{day:'numeric',month:'long',year:'numeric'}) }}</small></div>
      <div v-if="first && first.id!==latest.id"><span>{{ $t('Изменение с первого замера') }}</span><strong>{{ latest.weight>first.weight?'+':'' }}{{ displayWeight(latest.weight-first.weight,unit) }}</strong><small>{{ formatDate(first.date,{day:'numeric',month:'long',year:'numeric'}) }}</small></div>
      <div v-if="metrics"><span>{{ $t('Индекс массы тела') }}</span><strong>{{ decimal(metrics.displayBmi) }}</strong><small>{{ $t(metrics.category?bmiLabels[metrics.category]:'Без взрослой оценки нормы') }}</small></div>
    </div>
    <div v-if="metrics" class="body-interpretation">
      <p v-if="metrics.reference">{{ $t('Ориентир массы по взрослой шкале ИМТ') }}: ≈ {{ displayWeight(metrics.reference.min,unit) }} – {{ displayWeight(metrics.reference.maxExclusive,unit) }}.</p>
      <p v-if="metrics.reference" class="help">{{ $t('Диапазон 18,5 ≤ ИМТ < 25. Это справочный диапазон, а не индивидуальная цель веса.') }}</p>
      <p v-else class="help">{{ $t('До 20 лет взрослая шкала ИМТ не применяется. Для оценки нужны возрастные кривые с учётом пола; здесь отображается только число ИМТ.') }}</p>
      <p class="help">{{ $t('ИМТ не различает жир и мышцы и не является диагнозом. По одним взвешиваниям нельзя оценить процент жира или прирост мышц.') }}</p>
      <a :href="bmiSource" target="_blank" rel="noopener noreferrer" class="subtle-link">{{ $t('Источник: CDC, категории ИМТ с 20 лет') }}</a>
    </div>
    <p v-else-if="!store.state.settings.bodyProfile" class="help">{{ $t('Сохраните рост и возраст ниже, чтобы рассчитывать ИМТ по весу.') }}</p>
    <form class="measurement-form" @submit.prevent="add">
      <label>{{ $t('Дата') }}<input v-model="measurementDate" type="date" :max="today" required/></label>
      <label>{{ $t('Масса,') }} {{ $t(unit==='kg'?'кг':'фунт.') }}<input v-model.number="measurement" type="number" min="0.1" :max="fromKg(500,unit)" step="any" required/></label>
      <button class="button secondary" :disabled="store.busy">{{ $t('Сохранить замер') }}</button>
    </form>
    <p class="help">{{ $t('Взвешивайтесь в похожих условиях, например утром. Повторная запись за ту же дату заменит её вес.') }}</p>
    <LineChart v-if="sorted.length" :labels="sorted.map(m=>formatDate(m.date))" :values="sorted.map(m=>fromKg(m.weight,unit))" :label="$t('Масса тела')"/>
    <div v-else class="chart-empty">{{ $t('Замеров пока нет.') }}</div>
    <details :open="profileOpen" @toggle="profileOpen=($event.target as HTMLDetailsElement).open">
      <summary>{{ $t('Рост и возраст') }}</summary>
      <form class="stack body-profile-form" @submit.prevent="saveProfile">
        <div class="two-col"><label>{{ $t('Рост, см') }}<input v-model.number="height" type="number" min="50" max="300" step="0.1" required/></label><label>{{ $t('Возраст, полных лет') }}<input v-model.number="age" type="number" min="2" max="120" step="1" required/></label></div>
        <p v-if="store.state.settings.bodyProfile" class="help">{{ $t('Последнее подтверждение данных') }}: {{ formatDate(store.state.settings.bodyProfile.updatedOn,{day:'numeric',month:'long',year:'numeric'}) }}.</p>
        <p class="help">{{ $t('Возраст указывается в полных годах. Раз в год приложение напомнит проверить рост и возраст.') }}</p>
        <button class="button secondary" :disabled="store.busy">{{ $t('Сохранить рост и возраст') }}</button>
      </form>
    </details>
    <form class="measurement-form" @submit.prevent="store.setWeightReminder(Number(reminderDays))">
      <label>{{ $t('Напоминать о взвешивании') }}<select v-model.number="reminderDays"><option v-for="days in weightReminderOptions" :key="days" :value="days">{{ $t(reminderLabels[days]) }}</option></select></label>
      <button class="button secondary" :disabled="store.busy">{{ $t('Сохранить напоминания') }}</button>
    </form>
    <p class="help">{{ $t('Напоминания появляются внутри открытого приложения. По умолчанию — раз в неделю после последнего взвешивания.') }}</p>
    <details v-if="sorted.length"><summary>{{ $t('Все замеры') }}</summary><div v-for="m in [...sorted].reverse()" :key="m.id" class="record-row"><span>{{ formatDate(m.date,{day:'numeric',month:'long',year:'numeric'}) }}</span><span>{{ displayWeight(m.weight,unit) }}</span><button class="button text-button" :disabled="store.busy" @click="store.change(s=>{s.measurements=s.measurements.filter(x=>x.id!==m.id)})">{{ $t('Удалить') }}</button></div></details>
  </section>
</template>
<style scoped>
.body-summary{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:24px;padding:20px 0;border-bottom:1px solid var(--border)}
.body-summary>div{display:flex;flex-direction:column;gap:10px;min-width:0}.body-summary span,.body-summary small{color:var(--muted);font-size:.875rem;line-height:1.5}.body-summary strong{font-size:2rem;font-variant-numeric:tabular-nums;line-height:1.2}
.body-interpretation{display:flex;flex-direction:column;gap:10px}.body-profile-form{margin-top:20px}.body-profile-form>.button{align-self:start}.body-metrics{scroll-margin-top:24px}.body-metrics .record-row{flex-wrap:wrap}
</style>
