<script setup lang="ts">
import { computed, ref } from 'vue'
import { Download, Upload, Trash2, ShieldCheck } from '@lucide/vue'
import { useAppStore } from '../stores/app'
import EquipmentForm from '../components/EquipmentForm.vue'
import { programById } from '../data/programs'
import { clone, parseImport } from '../storage/repository'
const store=useAppStore(),resetText=ref(''),importText=ref(''),importSummary=ref(''),importError=ref(''),showReset=ref(false),file=ref<HTMLInputElement>()
const days=ref([...store.state.settings.preferredDays]),labels=['Вс','Пн','Вт','Ср','Чт','Пт','Сб']
const needed=computed(()=>store.program?.workoutsPerWeek??3)
async function saveDays(){const settings=clone(store.state.settings);settings.preferredDays=[...days.value];await store.configure(settings)}
function download(){const blob=new Blob([store.exportData()],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`training-backup-${new Date().toISOString().slice(0,10)}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
async function readFile(event:Event){importError.value='';importText.value='';try{const f=(event.target as HTMLInputElement).files?.[0];if(!f)return;if(f.size>25_000_000)throw new Error('Максимальный размер резервной копии — 25 МБ.');const text=await f.text(),data=parseImport(text);importText.value=text;importSummary.value=`Программ: ${data.enrollments.length}. Тренировок: ${data.sessions.length}. Замеров: ${data.measurements.length}.` }catch(e){importError.value=e instanceof Error?e.message:'Не удалось прочитать файл.'}finally{if(file.value)file.value.value=''}}
async function importData(){try{if(await store.importData(importText.value)){importText.value='';location.reload()}}catch(e){importError.value=e instanceof Error?e.message:'Импорт не выполнен.'}}
async function reset(){if(resetText.value==='СБРОСИТЬ'&&await store.reset()){showReset.value=false;resetText.value=''}}
</script>
<template>
  <div class="page-heading"><div><h1>Настройки</h1></div></div>
  <div class="settings-layout"><section class="panel"><EquipmentForm/></section><div class="stack"><section class="panel stack"><h2>Тренировочные дни</h2><p>Для текущей программы выберите {{needed}} дня. Эти дни используются при переносе; готовый календарь сам не меняется.</p><div class="day-picker"><button v-for="d in [1,2,3,4,5,6,0]" :key="d" class="day-choice" :class="{selected:days.includes(d)}" :aria-pressed="days.includes(d)" @click="days=days.includes(d)?days.filter(x=>x!==d):[...days,d]">{{labels[d]}}</button></div><button class="button secondary" :disabled="store.busy||days.length!==needed" @click="saveDays">Сохранить дни</button></section>
    <section class="panel stack"><div class="section-heading"><h2>Резервная копия</h2><ShieldCheck :size="22" class="accent"/></div><p>Данные хранятся только в этом браузере. Экспортируйте их перед очисткой браузера или переходом на другое устройство.</p><button class="button secondary" @click="download"><Download :size="18"/>Экспортировать JSON</button><button class="button secondary" :disabled="store.busy" @click="file?.click()"><Upload :size="18"/>Выбрать файл для импорта</button><input ref="file" class="sr-only" type="file" accept="application/json,.json" @change="readFile"/><p v-if="importError" class="field-error" role="alert">{{importError}}</p><div v-if="importText" class="stack compact"><p>{{importSummary}}</p><p class="alert">Импорт полностью заменит текущие данные. Сначала сохраните резервную копию.</p><button class="button primary" :disabled="store.busy" @click="importData">Заменить данные из файла</button><button class="button text-button" @click="importText=''">Отмена</button></div></section>
    <section class="panel stack"><h2>Сброс прогресса</h2><p>Удаляет программы, тренировки и замеры. Инвентарь и настройки останутся.</p><button v-if="!showReset" class="button danger-outline" :disabled="store.busy" @click="showReset=true"><Trash2 :size="17"/>Сбросить прогресс</button><template v-else><label>Для подтверждения введите СБРОСИТЬ<input v-model="resetText" autocomplete="off"/></label><button class="button danger-outline" :disabled="resetText!=='СБРОСИТЬ'||store.busy" @click="reset">Удалить прогресс</button><button class="button text-button" @click="showReset=false;resetText=''">Отмена</button></template></section></div></div>
</template>
