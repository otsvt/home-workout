<script setup lang="ts">
import { computed, onMounted, onBeforeUnmount, ref } from 'vue'
import { useRoute } from 'vue-router'
import { House, Dumbbell, CalendarDays, History, ChartNoAxesCombined, BookOpen, Settings, Download, WifiOff, Check, X, RefreshCw } from '@lucide/vue'
import { useRegisterSW } from 'virtual:pwa-register/vue'
import { useAppStore } from './stores/app'
import { signal } from './shared/audio'
import LanguageSwitcher from './components/LanguageSwitcher.vue'
import BodyReminder from './components/BodyReminder.vue'
const store=useAppStore(),route=useRoute(),online=ref(navigator.onLine)
const nav=[{path:'/',label:'Главная',icon:House},{path:'/programs',label:'Программы',icon:Dumbbell},{path:'/calendar',label:'Календарь',icon:CalendarDays},{path:'/history',label:'История',icon:History},{path:'/stats',label:'Статистика',icon:ChartNoAxesCombined},{path:'/exercises',label:'Упражнения',icon:BookOpen},{path:'/settings',label:'Настройки',icon:Settings}]
const title=computed(()=>nav.find(n=>n.path===route.path)?.label??'Тренировка')
const {offlineReady,needRefresh,updateServiceWorker}=useRegisterSW()
const installPrompt=ref<any>(null)
function captureInstall(e:Event){e.preventDefault();installPrompt.value=e}
async function install(){await installPrompt.value?.prompt();installPrompt.value=null}
function network(){online.value=navigator.onLine}
function reload(){location.reload()}
let interval:ReturnType<typeof setInterval>
onMounted(async()=>{
  window.addEventListener('online',network);window.addEventListener('offline',network);window.addEventListener('beforeinstallprompt',captureInstall)
  await store.init()
  interval=setInterval(async()=>{
    const phase=store.active?.activePhase,setTimer=store.active?.setEndsAt
    const advanced=await store.tick()
    if(advanced&&phase==='rest')signal(store.state.settings.sound,store.state.settings.voice)
    if(advanced&&phase==='warmup'&&store.active?.activePhase==='exercise')signal(store.state.settings.sound,store.state.settings.voice,'Разминка завершена. Первый подход.')
    if(advanced&&setTimer&&store.active?.setRemaining===0)signal(store.state.settings.sound,store.state.settings.voice,'Время удержания завершено. Отметьте подход.')
  },500)
})
onBeforeUnmount(()=>{clearInterval(interval);window.removeEventListener('online',network);window.removeEventListener('offline',network);window.removeEventListener('beforeinstallprompt',captureInstall)})
</script>
<template>
  <div class="app-shell" :class="{'workout-shell':route.path==='/workout'}">
    <aside class="sidebar">
      <LanguageSwitcher/>
      <nav :aria-label="$t(&quot;Главная навигация&quot;)"><RouterLink v-for="item in nav" :key="item.path" :to="item.path" :class="{active:route.path===item.path}"><component :is="item.icon" :size="20"/><span>{{ $t(item.label) }}</span></RouterLink></nav>
      <div v-if="installPrompt" class="sidebar-bottom"><button class="button secondary full" @click="install"><Download :size="16"/>{{ $t("Установить приложение") }}</button></div>
    </aside>
    <div class="main-shell">
      <header v-if="!online" class="topbar"><span>{{ $t(title) }}</span><span class="meta inline"><WifiOff :size="16"/>{{ $t("Без сети") }}</span></header>
      <main id="main-content">
        <div v-if="store.error" class="alert error" role="alert"><span>{{ $t(store.error) }}</span><button v-if="!store.fatal" class="icon-button" :aria-label="$t(&quot;Закрыть ошибку&quot;)" @click="store.error='' "><X :size="18"/></button><button v-else class="button secondary" @click="reload">{{ $t("Повторить") }}</button></div>
        <div v-if="needRefresh" class="alert"><span>{{ $t("Доступно обновление приложения. История останется на устройстве.") }}</span><button v-if="!store.active" class="button secondary" @click="updateServiceWorker(true)"><RefreshCw :size="16"/>{{ $t("Обновить") }}</button><span v-else class="meta">{{ $t("Обновите после завершения занятия.") }}</span></div>
        <div v-if="offlineReady" class="alert"><span>{{ $t("Приложение готово к работе без интернета.") }}</span><button class="icon-button" :aria-label="$t(&quot;Закрыть уведомление&quot;)" @click="offlineReady=false"><X :size="18"/></button></div>
        <div v-if="store.notice" class="toast" role="status"><Check :size="18"/><span>{{$t(store.notice)}}</span><button class="icon-button" :aria-label="$t(&quot;Закрыть уведомление&quot;)" @click="store.notice=''"><X :size="16"/></button></div>
        <BodyReminder v-if="store.ready&&!store.active"/>
        <RouterView v-if="store.ready"/>
        <div v-else-if="!store.fatal" class="empty panel">{{ $t("Загрузка…") }}</div>
      </main>
    </div>
  </div>
</template>
