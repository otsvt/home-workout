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
    <div><h2>Инвентарь</h2><p v-if="usingPreset" class="help">Набор WB 26703378 уже настроен. Значения ниже можно изменить.</p><p v-else class="help">Сохранены ваши значения инвентаря.</p></div>
    <div v-if="usingPreset" class="stack compact"><p class="help">Гантели — до 12,5 кг каждая, штанга — до 25 кг. Восемь дисков по 3 кг. Указаны номинальные веса из карточки продавца.</p><a :href="equipmentPreset.url" target="_blank" rel="noopener noreferrer" class="subtle-link">Карточка набора · WB 26703378</a></div>
    <label>Единицы измерения<select v-model="form.weightUnit" @change="changeUnit"><option value="kg">Килограммы</option><option value="lb">Фунты</option></select></label>
    <div class="two-col"><label>Вес грифа штанги без дисков, {{form.weightUnit==='kg'?'кг':'фунт.'}}<input v-model.number="bar" type="number" min="0.1" step="0.01" required @change="changed"/></label><label>Доступные веса одной гантели, {{form.weightUnit==='kg'?'кг':'фунт.'}}<input v-model="dumbbells" placeholder="0,5; 6,5; 12,5" required @change="changed"/><span class="help">Варианты с одинаковой нагрузкой с обеих сторон, через ;</span></label></div>
    <div><h3>Блины для штанги</h3><p class="help">Количество отдельных блинов. На гриф устанавливаются одинаковые пары.</p><div v-for="(plate,i) in plates" :key="i" class="plate-row"><label>Вес одного блина<input v-model.number="plate.weight" type="number" min="0.1" step="0.01" @change="changed"/></label><label>Количество<input v-model.number="plate.count" type="number" min="0" max="20" step="1" @change="changed"/></label><button type="button" class="button text-button" :disabled="store.busy" :aria-label="`Удалить блины ${plate.weight}`" @click="plates.splice(i,1);changed()">Удалить</button></div><button type="button" class="button secondary" :disabled="plates.length>=12||store.busy" @click="plates.push({weight:1,count:2});changed()">Добавить блины</button></div>
    <button v-if="!usingPreset" type="button" class="button secondary" :disabled="store.busy||!!store.active" @click="restorePreset">Использовать набор WB 26703378</button>
    <div class="divider"></div><h2>Приложение</h2><div class="two-col"><label>Тема<select v-model="form.theme" @change="changed"><option value="dark">Тёмная</option><option value="light">Светлая</option></select></label><div class="stack compact"><label class="check-label"><input v-model="form.sound" type="checkbox" @change="changed"/>Звуковой сигнал</label><label class="check-label"><input v-model="form.voice" type="checkbox" @change="changed"/>Голосовое сопровождение</label></div></div><p class="help">Голос зависит от доступности русского голоса в браузере. Звук активируется после нажатия кнопки занятия.</p>
    <p v-if="message" class="field-error" role="alert">{{message}}</p>
    <button class="button primary" type="submit" :disabled="store.busy">Сохранить настройки</button>
  </form>
</template>
