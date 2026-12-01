<script setup lang="ts">
import { computed } from 'vue'
import { useAppStore } from '../stores/app'
import { bodyReminder } from '../domain/bodyMetrics'
import { useToday } from '../shared/useToday'
const store=useAppStore(),today=useToday()
const reminder=computed(()=>store.state.enrollments.length||store.state.settings.bodyProfile?bodyReminder(store.state.settings,store.state.measurements,today.value):null)
const messages={setup:'Укажите рост и возраст для расчёта ИМТ.',profile:'Проверьте рост и возраст: данные не обновлялись год.',weight:'Пора обновить вес.'}
</script>
<template>
  <aside v-if="reminder" class="alert body-reminder" :aria-label="$t('Напоминание о замерах')">
    <span>{{ $t(messages[reminder]) }}</span>
    <div class="inline body-reminder-actions">
      <RouterLink class="button secondary" to="/stats?weight=1">{{ $t(reminder==='weight'?'Записать вес':'Обновить данные') }}</RouterLink>
      <button class="button text-button" :disabled="store.busy" @click="store.snoozeBodyReminder()">{{ $t('Напомнить завтра') }}</button>
    </div>
  </aside>
</template>
