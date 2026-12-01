<script setup lang="ts">
import { computed, ref } from 'vue'
import { useAppStore } from '../stores/app'
import { clone, validateSettings } from '../storage/repository'
import { fromKg, toKg } from '../shared/format'
import { equipmentPreset } from '../data/equipment'
import { usesPresetEquipment } from '../domain/equipment'
const store=useAppStore()
const form=ref(clone(store.state.settings)),message=ref('')
const usingPreset=computed(()=>usesPresetEquipment(store.state.settings))
const bar=ref(fromKg(form.value.barbellWeight,form.value.weightUnit))
const dumbbells=ref(form.value.availableDumbbellWeights.map(w=>fromKg(w,form.value.weightUnit)).join('; '))
const plates=ref(form.value.availablePlates.map(p=>({weight:fromKg(p.weight,form.value.weightUnit),count:p.count})))
async function save(){
  message.value=''
  try{
    const unit=form.value.weightUnit
    form.value.barbellWeight=toKg(Number(bar.value),unit)
    form.value.availableDumbbellWeights=[...new Set(dumbbells.value.split(';').map(s=>toKg(Number(s.trim().replace(',','.')),unit)))].sort((a,b)=>a-b)
    form.value.availablePlates=plates.value.map(p=>({weight:toKg(Number(p.weight),unit),count:Number(p.count)}))
    form.value.configured=true
    form.value.equipmentPresetId=usesPresetEquipment(form.value)?equipmentPreset.id:'custom'
    validateSettings(form.value)
    form.value.preferredDays=[...store.state.settings.preferredDays]
    form.value.initialWeights={...store.state.settings.initialWeights}
    form.value.language=store.state.settings.language??'ru'
    form.value.bodyProfile=store.state.settings.bodyProfile
    form.value.weightReminderDays=store.state.settings.weightReminderDays
    form.value.bodyReminderSnoozedUntil=store.state.settings.bodyReminderSnoozedUntil
    await store.configure(form.value)
  }catch{message.value='Проверьте веса: только положительные числа, количество блинов — целое от 0 до 20. Веса гантелей разделяйте точкой с запятой.'}
}
function changeUnit(){
  // Values stay in canonical kilograms; re-render the editable fields in the new unit.
  bar.value=fromKg(store.state.settings.barbellWeight,form.value.weightUnit)
  dumbbells.value=store.state.settings.availableDumbbellWeights.map(w=>fromKg(w,form.value.weightUnit)).join('; ')
  plates.value=store.state.settings.availablePlates.map(p=>({weight:fromKg(p.weight,form.value.weightUnit),count:p.count}))
  void save()
}
function changed(){void save()}
async function restorePreset(){
  if(!await store.restoreEquipmentPreset())return
  form.value=clone(store.state.settings)
  bar.value=fromKg(form.value.barbellWeight,form.value.weightUnit)
  dumbbells.value=form.value.availableDumbbellWeights.map(w=>fromKg(w,form.value.weightUnit)).join('; ')
  plates.value=form.value.availablePlates.map(p=>({weight:fromKg(p.weight,form.value.weightUnit),count:p.count}))
  message.value=''
}
</script>
<template>
  <form class="stack" @submit.prevent="save">
    <h2>{{ $t("Инвентарь") }}</h2>
    <label>{{ $t("Единицы измерения") }}<select v-model="form.weightUnit" @change="changeUnit"><option value="kg">{{ $t("Килограммы") }}</option><option value="lb">{{ $t("Фунты") }}</option></select></label>
    <div class="two-col"><label>{{ $t("Вес грифа штанги без дисков,") }} {{$t(form.weightUnit==='kg'?'кг':'фунт.')}}<input v-model.number="bar" type="number" min="0.1" step="0.01" required @change="changed"/></label><label>{{ $t("Доступные веса одной гантели,") }} {{$t(form.weightUnit==='kg'?'кг':'фунт.')}}<input v-model="dumbbells" :placeholder="$locale==='en'?'0.5; 6.5; 12.5':'0,5; 6,5; 12,5'" required @change="changed"/><span class="help">{{ $t("Варианты с одинаковой нагрузкой с обеих сторон, через ;") }}</span></label></div>
    <div><h3>{{ $t("Блины для штанги") }}</h3><p class="help">{{ $t("Количество отдельных блинов. На гриф устанавливаются одинаковые пары.") }}</p><div v-for="(plate,i) in plates" :key="i" class="plate-row"><label>{{ $t("Вес одного блина") }}<input v-model.number="plate.weight" type="number" min="0.1" step="0.01" @change="changed"/></label><label>{{ $t("Количество") }}<input v-model.number="plate.count" type="number" min="0" max="20" step="1" @change="changed"/></label><button type="button" class="button text-button" :disabled="store.busy" :aria-label="$t(`Удалить блины ${plate.weight}`)" @click="plates.splice(i,1);changed()">{{ $t("Удалить") }}</button></div><button type="button" class="button secondary" :disabled="plates.length>=12||store.busy" @click="plates.push({weight:1,count:2});changed()">{{ $t("Добавить блины") }}</button></div>
    <button v-if="!usingPreset" type="button" class="button secondary" :disabled="store.busy||!!store.active" @click="restorePreset">{{ $t("Восстановить исходные веса") }}</button>
    <div class="divider"></div><h2>{{ $t("Приложение") }}</h2><div class="two-col"><label>{{ $t("Тема") }}<select v-model="form.theme" @change="changed"><option value="dark">{{ $t("Тёмная") }}</option><option value="light">{{ $t("Светлая") }}</option></select></label><div class="stack compact"><label class="check-label"><input v-model="form.sound" type="checkbox" @change="changed"/>{{ $t("Звуковой сигнал") }}</label><label class="check-label"><input v-model="form.voice" type="checkbox" @change="changed"/>{{ $t("Голосовое сопровождение") }}</label></div></div><p class="help">{{ $t("Голос зависит от доступности голоса выбранного языка в браузере. Звук активируется после нажатия кнопки занятия.") }}</p>
    <p v-if="message" class="field-error" role="alert">{{$t(message)}}</p>
    <button class="button primary" type="submit" :disabled="store.busy">{{ $t("Сохранить настройки") }}</button>
  </form>
</template>
