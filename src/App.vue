<script setup lang="ts">
import { computed, onMounted, onBeforeUnmount, ref } from 'vue'
import { useRoute } from 'vue-router'
import { House, Dumbbell, CalendarDays, History, ChartNoAxesCombined, BookOpen, Settings, Activity, Download, WifiOff, Check, X, RefreshCw } from '@lucide/vue'
import { useRegisterSW } from 'virtual:pwa-register/vue'
import { useAppStore } from './stores/app'
import { signal } from './shared/audio'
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
      <RouterLink to="/" class="brand" aria-label="Опора — главная"><span class="brand-mark"><Dumbbell :size="25" /></span><span>опора<span class="brand-dot">.</span></span></RouterLink>
      <p class="sidebar-caption">СИЛОВЫЕ ДОМА</p>
      <nav aria-label="Главная навигация"><RouterLink v-for="item in nav" :key="item.path" :to="item.path" :class="{active:route.path===item.path}"><component :is="item.icon" :size="20"/><span>{{ item.label }}</span><span v-if="item.path==='/programs'" class="nav-count" aria-hidden="true">2</span></RouterLink></nav>
      <div class="sidebar-bottom"><div class="local-label"><span class="local-mark"><Check :size="14"/></span>Данные на этом устройстве</div><p>Без аккаунта. В вашем темпе.</p><button v-if="installPrompt" class="button secondary full" @click="install"><Download :size="16"/>Установить приложение</button></div>
    </aside>
    <div class="main-shell">
      <header class="topbar"><span>{{ title }}</span><div><span v-if="!online" class="meta inline"><WifiOff :size="16"/>Без сети</span><span class="meta desktop-only">Штанга · Гантели · Собственный вес</span><span class="topbar-symbol"><Activity :size="18"/></span></div></header>
      <main id="main-content">
        <div v-if="store.error" class="alert error" role="alert"><span>{{ store.error }}</span><button v-if="!store.fatal" class="icon-button" aria-label="Закрыть ошибку" @click="store.error='' "><X :size="18"/></button><button v-else class="button secondary" @click="reload">Повторить</button></div>
        <div v-if="needRefresh" class="alert"><span>Доступно обновление приложения. История останется на устройстве.</span><button v-if="!store.active" class="button secondary" @click="updateServiceWorker(true)"><RefreshCw :size="16"/>Обновить</button><span v-else class="meta">Обновите после завершения занятия.</span></div>
        <div v-if="offlineReady" class="alert"><span>Приложение готово к работе без интернета.</span><button class="icon-button" aria-label="Закрыть уведомление" @click="offlineReady=false"><X :size="18"/></button></div>
        <div v-if="store.notice" class="toast" role="status"><Check :size="18"/><span>{{store.notice}}</span><button class="icon-button" aria-label="Закрыть уведомление" @click="store.notice=''"><X :size="16"/></button></div>
        <RouterView v-if="store.ready"/>
        <div v-else-if="!store.fatal" class="empty panel">Открываем ваши тренировки…</div>
      </main>
      <footer class="app-footer"><span>ОПОРА / ДОМАШНИЕ ТРЕНИРОВКИ</span><span>Постепенно — значит надолго.</span></footer>
    </div>
  </div>
</template>
