import { onBeforeUnmount, onMounted, ref } from 'vue'
import { dateKey } from '../domain/calendar'

export function useToday() {
  const today=ref(dateKey())
  let interval:ReturnType<typeof setInterval>
  const refresh=()=>{today.value=dateKey()}
  onMounted(()=>{interval=setInterval(refresh,60_000);document.addEventListener('visibilitychange',refresh)})
  onBeforeUnmount(()=>{clearInterval(interval);document.removeEventListener('visibilitychange',refresh)})
  return today
}
