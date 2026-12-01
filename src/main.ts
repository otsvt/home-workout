import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { createRouter, createWebHashHistory } from 'vue-router'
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
const router=createRouter({history:createWebHashHistory(),routes:[
  {path:'/',component:HomePage},{path:'/programs',component:ProgramsPage},
  {path:'/calendar',component:CalendarPage},{path:'/workout',component:WorkoutPage},
  {path:'/history',component:HistoryPage},{path:'/stats',component:StatsPage},
  {path:'/exercises',component:ExercisesPage},{path:'/settings',component:SettingsPage},
  {path:'/:pathMatch(.*)*',redirect:'/'}
],scrollBehavior:()=>({top:0})})
createApp(App).use(createPinia()).use(router).mount('#app')
