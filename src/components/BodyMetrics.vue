<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useAppStore } from '../stores/app'
import { addDays } from '../domain/calendar'
import { bmiSource, bodyMetrics, latestMeasurement, weightReminderOptions } from '../domain/bodyMetrics'
import { displayWeight, formatDate, fromKg, toKg } from '../shared/format'
import LineChart from './LineChart.vue'
import BmiGauge from './BmiGauge.vue'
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
  <section ref="root" class="panel body-metrics" aria-labelledby="body-metrics-title">
    <header class="body-heading"><h2 id="body-metrics-title">{{ $t('Масса тела и ИМТ') }}</h2></header>
    <div class="body-overview">
      <div class="bmi-panel">
        <BmiGauge v-if="metrics" :bmi="metrics.bmi" :display-bmi="metrics.displayBmi" :category="metrics.category"/>
        <div v-else class="bmi-empty"><span>{{ $t('Индекс массы тела') }}</span><strong>—</strong><p>{{ $t('Сохраните рост и возраст и добавьте вес для расчёта ИМТ.') }}</p></div>
        <div v-if="metrics?.reference" class="bmi-reference"><span>{{ $t('Масса при нормальном ИМТ') }}</span><strong>≈ {{ displayWeight(metrics.reference.min,unit) }} – {{ displayWeight(metrics.reference.maxExclusive,unit) }}</strong></div>
      </div>
      <div class="weight-panel">
        <div class="weight-heading">
          <div class="weight-current"><span>{{ $t('Последний вес') }}</span><strong class="weight-value">{{ latest?displayWeight(latest.weight,unit):'—' }}</strong><small v-if="latest">{{ formatDate(latest.date,{day:'numeric',month:'long',year:'numeric'}) }}</small></div>
          <div v-if="first && latest && first.id!==latest.id" class="weight-change"><strong>{{ latest.weight>first.weight?'+':'' }}{{ displayWeight(latest.weight-first.weight,unit) }}</strong><span>{{ $t('С первого замера') }}</span></div>
        </div>
        <div class="weight-history">
          <div class="weight-chart-heading"><h3>{{ $t('Динамика веса') }}</h3><span v-if="sorted.length">{{ $t('Замеров') }}: {{ sorted.length }}</span></div>
          <LineChart v-if="sorted.length>1" :labels="sorted.map(m=>formatDate(m.date,{day:'numeric',month:'short'}))" :values="sorted.map(m=>fromKg(m.weight,unit))" :label="$t('Масса тела')+', '+$t(unit==='kg'?'кг':'фунт.')" :begin-at-zero="false" :height="190"/>
          <div v-else-if="latest" class="weight-first"><span class="first-measurement-dot" aria-hidden="true"></span><strong>{{ $t('Первый замер сохранён') }}</strong><p>{{ $t('График появится после второго взвешивания.') }}</p></div>
          <div v-else class="weight-first"><p>{{ $t('Добавьте первое взвешивание ниже.') }}</p></div>
        </div>
      </div>
    </div>
    <form class="measurement-form body-entry" @submit.prevent="add">
      <label>{{ $t('Дата') }}<input v-model="measurementDate" type="date" :max="today" required/></label>
      <label>{{ $t('Масса,') }} {{ $t(unit==='kg'?'кг':'фунт.') }}<input v-model.number="measurement" type="number" min="0.1" :max="fromKg(500,unit)" step="any" required/></label>
      <button class="button primary" :disabled="store.busy">{{ $t('Сохранить замер') }}</button>
    </form>
    <div class="body-tools">
      <details :open="profileOpen" @toggle="profileOpen=($event.target as HTMLDetailsElement).open">
        <summary>{{ $t('Рост и возраст') }}</summary>
        <form class="stack body-profile-form" @submit.prevent="saveProfile">
          <div class="two-col"><label>{{ $t('Рост, см') }}<input v-model.number="height" type="number" min="50" max="300" step="0.1" required/></label><label>{{ $t('Возраст, полных лет') }}<input v-model.number="age" type="number" min="2" max="120" step="1" required/></label></div>
          <p v-if="store.state.settings.bodyProfile" class="help">{{ $t('Последнее подтверждение данных') }}: {{ formatDate(store.state.settings.bodyProfile.updatedOn,{day:'numeric',month:'long',year:'numeric'}) }}.</p>
          <p class="help">{{ $t('Возраст указывается в полных годах. Раз в год приложение напомнит проверить рост и возраст.') }}</p>
          <button class="button secondary" :disabled="store.busy">{{ $t('Сохранить рост и возраст') }}</button>
        </form>
      </details>
      <details><summary>{{ $t('Напоминания о весе') }}</summary>
        <form class="stack body-profile-form" @submit.prevent="store.setWeightReminder(Number(reminderDays))">
          <label>{{ $t('Напоминать о взвешивании') }}<select v-model.number="reminderDays"><option v-for="days in weightReminderOptions" :key="days" :value="days">{{ $t(reminderLabels[days]) }}</option></select></label>
          <button class="button secondary" :disabled="store.busy">{{ $t('Сохранить напоминания') }}</button>
          <p class="help">{{ $t('Напоминания появляются внутри открытого приложения. По умолчанию — раз в неделю после последнего взвешивания.') }}</p>
        </form>
      </details>
    </div>
    <details class="body-explanation"><summary>{{ $t('Как читать показатели') }}</summary><div class="body-explanation-content">
      <p v-if="metrics?.reference">{{ $t('Диапазон 18,5 ≤ ИМТ < 25. Это справочный диапазон, а не индивидуальная цель веса.') }}</p>
      <p v-else-if="metrics">{{ $t('До 20 лет взрослая шкала ИМТ не применяется. Для оценки нужны возрастные кривые с учётом пола; здесь отображается только число ИМТ.') }}</p>
      <p>{{ $t('ИМТ не различает жир и мышцы и не является диагнозом. По одним взвешиваниям нельзя оценить процент жира или прирост мышц.') }}</p>
      <p>{{ $t('Взвешивайтесь в похожих условиях, например утром. Повторная запись за ту же дату заменит её вес.') }}</p>
      <a :href="bmiSource" target="_blank" rel="noopener noreferrer" class="subtle-link">{{ $t('Источник: CDC, категории ИМТ с 20 лет') }}</a>
    </div></details>
    <details v-if="sorted.length" class="body-measurements"><summary>{{ $t('Все замеры') }}</summary><div v-for="m in [...sorted].reverse()" :key="m.id" class="record-row"><span>{{ formatDate(m.date,{day:'numeric',month:'long',year:'numeric'}) }}</span><span>{{ displayWeight(m.weight,unit) }}</span><button class="button text-button" :disabled="store.busy" @click="store.change(s=>{s.measurements=s.measurements.filter(x=>x.id!==m.id)})">{{ $t('Удалить') }}</button></div></details>
  </section>
</template>
<style scoped>
.body-metrics{container-type:inline-size;scroll-margin-top:24px}.body-heading{margin-bottom:24px}.body-heading h2{margin:0}
.body-overview{display:grid;grid-template-columns:minmax(260px,.8fr) minmax(0,1.4fr);gap:24px;align-items:stretch}.bmi-panel{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:22px;padding:26px 18px 22px;background:var(--input);border:1px solid var(--border);border-radius:14px;min-width:0}.bmi-panel :deep(.bmi-gauge){width:100%}
.bmi-reference{display:flex;flex-direction:column;gap:7px;text-align:center}.bmi-reference span{font-size:.8125rem;color:var(--muted);line-height:1.5}.bmi-reference strong{font-size:.9375rem;font-weight:500;font-variant-numeric:tabular-nums}
.bmi-empty{min-height:200px;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;gap:10px;color:var(--muted)}.bmi-empty strong{font-size:3.5rem;font-weight:400}.bmi-empty span,.bmi-empty p{font-size:.875rem;max-width:260px}
.weight-panel{min-width:0;display:flex;flex-direction:column;justify-content:space-between;padding:8px 0}.weight-heading{display:flex;align-items:center;justify-content:space-between;gap:20px;padding:0 8px 24px}.weight-current{display:flex;flex-direction:column;gap:8px}.weight-current>span,.weight-current>small{font-size:.875rem;color:var(--muted)}.weight-value{font-size:clamp(2.1rem,4vw,3rem);line-height:1.15;font-weight:600;letter-spacing:-.045em;font-variant-numeric:tabular-nums}.weight-change{display:flex;flex-direction:column;align-items:end;gap:7px;text-align:right}.weight-change strong{font-size:1.125rem;font-weight:500;font-variant-numeric:tabular-nums}.weight-change span{font-size:.8125rem;color:var(--muted)}
.weight-history{border-top:1px solid var(--border);padding-top:18px}.weight-chart-heading{display:flex;justify-content:space-between;align-items:baseline;gap:10px;padding:0 8px 8px}.weight-chart-heading h3{font-size:.875rem;font-weight:500}.weight-chart-heading>span{font-size:.8125rem;color:var(--muted)}.weight-first{min-height:164px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;text-align:center;padding:20px}.weight-first strong{font-size:.875rem;font-weight:500}.weight-first p{font-size:.875rem;color:var(--muted);max-width:310px}.first-measurement-dot{width:10px;height:10px;background:var(--accent);border-radius:50%;box-shadow:0 0 0 7px var(--accent-dark);margin-bottom:10px}
.body-entry{border-top:1px solid var(--border);padding-top:24px;margin-top:24px}.body-entry label{min-width:0}.body-entry>.button{flex-shrink:0}.body-tools{display:grid;grid-template-columns:1fr 1fr;gap:24px;margin-top:4px}.body-tools details{min-width:0}.body-profile-form{margin-top:20px}.body-profile-form>.button{align-self:start}.body-profile-form .two-col{gap:14px}.body-explanation-content{display:flex;flex-direction:column;gap:10px;margin-top:16px}.body-explanation-content p{font-size:.875rem}.body-metrics .record-row{flex-wrap:wrap}.body-tools summary,.body-explanation summary,.body-measurements summary{padding:2px 0}
@container(max-width:650px){.body-overview{grid-template-columns:1fr}.bmi-panel{padding-top:24px}.bmi-panel :deep(.bmi-gauge){max-width:320px}.weight-panel{padding-top:0}.weight-heading{padding-top:4px}.body-tools{grid-template-columns:1fr;gap:0}.body-entry{flex-wrap:wrap}.body-entry label{flex:1 1 120px}.body-entry>.button{width:100%}.body-profile-form .two-col{grid-template-columns:1fr 1fr}}
@container(max-width:360px){.weight-heading{align-items:start;gap:12px}.weight-change{padding-top:4px}.weight-change strong{font-size:1rem}.body-profile-form .two-col{grid-template-columns:1fr}}
</style>
