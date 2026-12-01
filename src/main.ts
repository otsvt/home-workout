import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { createRouter, createWebHistory } from 'vue-router'
import App from './App.vue'
import HomePage from './pages/HomePage.vue'
import ProgramsPage from './pages/ProgramsPage.vue'
import CalendarPage from './pages/CalendarPage.vue'
import WorkoutPage from './pages/WorkoutPage.vue'
import HistoryPage from './pages/HistoryPage.vue'
import StatsPage from './pages/StatsPage.vue'
import ExercisesPage from './pages/ExercisesPage.vue'
import SettingsPage from './pages/SettingsPage.vue'
import './style.css'
import { installI18n } from './i18n'
// Keep existing bookmarks working while switching to clean paths.
if (window.location.hash.startsWith('#/')) {
  const legacyUrl = new URL(window.location.hash.slice(1), window.location.origin)
  if (legacyUrl.origin === window.location.origin) {
    window.history.replaceState(window.history.state, '', legacyUrl.pathname + legacyUrl.search + legacyUrl.hash)
  }
}
const router=createRouter({history:createWebHistory(import.meta.env.BASE_URL),routes:[
  {path:'/',component:HomePage},{path:'/programs',component:ProgramsPage},
  {path:'/calendar',component:CalendarPage},{path:'/workout',component:WorkoutPage},
  {path:'/history',component:HistoryPage},{path:'/stats',component:StatsPage},
  {path:'/exercises',component:ExercisesPage},{path:'/settings',component:SettingsPage},
  {path:'/:pathMatch(.*)*',redirect:'/'}
],scrollBehavior:()=>({top:0})})
createApp(App).use(createPinia()).use(router).use(installI18n).mount('#app')
