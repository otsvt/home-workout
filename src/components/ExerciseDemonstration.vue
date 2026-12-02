<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { BookOpen, Play, ExternalLink } from '@lucide/vue'
import type { Exercise } from '../domain/types'
import { exerciseVideoById, type ExerciseVideo } from '../data/exerciseVideos'
import { locale } from '../i18n'

const props = withDefaults(defineProps<{ exercise: Pick<Exercise,'id'|'name'>; video?: ExerciseVideo; autoplay?: boolean }>(),{autoplay:false})
const iframe = ref<HTMLIFrameElement>()
const started = ref(props.autoplay && !document.hidden), failed = ref(false), posterFailed = ref(false)
const online = ref(navigator.onLine)
const video = computed(() => props.video ?? exerciseVideoById[props.exercise.id])
const embedUrl = computed(() => {
  if (!video.value) return ''
  const params = new URLSearchParams({
    autoplay: '1', mute: '1', loop: '1', playlist: video.value.youtubeId,
    rel: '0', playsinline: '1', hl: locale.value, enablejsapi: '1', origin: window.location.origin
  })
  return `https://www.youtube-nocookie.com/embed/${video.value.youtubeId}?${params}`
})
function networkChanged() {
  online.value = navigator.onLine
  if (!online.value) started.value = false
  else if (props.autoplay && !document.hidden) play()
}
function sendPlayerCommand(func:'pauseVideo'|'playVideo') {
  iframe.value?.contentWindow?.postMessage(
    JSON.stringify({ event: 'command', func, args: [] }),
    'https://www.youtube-nocookie.com'
  )
}
function visibilityChanged() {
  if(document.hidden)sendPlayerCommand('pauseVideo')
  else if(props.autoplay){if(started.value)sendPlayerCommand('playVideo');else play()}
}
function play() { if (online.value) { failed.value = false; started.value = true } }
watch(() => props.exercise.id, () => {
  started.value = props.autoplay && online.value && !document.hidden
  failed.value = false
  posterFailed.value = false
})
onMounted(() => {
  window.addEventListener('online', networkChanged)
  window.addEventListener('offline', networkChanged)
  document.addEventListener('visibilitychange', visibilityChanged)
})
onBeforeUnmount(() => {
  window.removeEventListener('online', networkChanged)
  window.removeEventListener('offline', networkChanged)
  document.removeEventListener('visibilitychange', visibilityChanged)
})
</script>

<template>
  <figure v-if="video" class="exercise-demonstration" :aria-label="$t(`Видеодемонстрация: ${exercise.name}`)">
    <div class="demonstration-stage">
      <iframe v-if="started && online && !failed" :key="exercise.id" ref="iframe" :src="embedUrl"
        :title="$t(`Демонстрация: ${exercise.name}`)" allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
        referrerpolicy="strict-origin-when-cross-origin" allowfullscreen @error="failed = true"/>
      <button v-else type="button" class="demonstration-preview" :disabled="!online"
        :aria-label="$t(`Воспроизвести демонстрацию: ${exercise.name}`)" @click="play">
        <img v-if="!posterFailed" :src="video.posterUrl" alt="" width="480" height="360"
          referrerpolicy="strict-origin-when-cross-origin" @error="posterFailed = true"/>
        <span class="demonstration-play"><Play :size="28"/></span>
        <span class="demonstration-action">{{$t(online ? 'Смотреть демонстрацию' : 'Для видео нужен интернет')}}</span>
      </button>
    </div>
    <figcaption class="demonstration-caption">
      <span>{{ $t("Видео:") }} {{$t(video.author)}}</span>
      <a :href="video.sourceUrl" target="_blank" rel="noopener noreferrer" class="subtle-link"> {{ $t("Открыть на YouTube") }} <ExternalLink :size="13"/>
      </a>
      <span v-if="failed" class="demonstration-error" role="status">{{ $t("Плеер недоступен. Откройте видео на YouTube.") }}</span>
    </figcaption>
  </figure>
  <div v-else class="media-unavailable"><BookOpen :size="26"/><span>{{ $t("Демонстрация отсутствует. Используйте текстовую инструкцию ниже.") }}</span></div>
</template>

<style scoped>
.exercise-demonstration{flex:0 0 auto;min-width:0;width:100%;margin:18px 0;overflow:hidden;border:1px solid var(--border);border-radius:10px;background:#101415}
.demonstration-stage{position:relative;width:100%;aspect-ratio:16/9;min-height:200px}
.demonstration-stage iframe{position:absolute;inset:0;display:block;width:100%;height:100%;border:0}
.demonstration-preview{position:absolute;inset:0;display:grid;place-items:center;width:100%;height:100%;padding:0;background:#101415;color:#fff;overflow:hidden}
.demonstration-preview:disabled{opacity:1;cursor:default}
.demonstration-preview img{position:absolute;inset:0;display:block;width:100%;height:100%;object-fit:contain}
.demonstration-play{z-index:1;display:grid;place-items:center;width:64px;height:64px;border-radius:50%;background:#111c;border:1px solid #fff5}
.demonstration-preview:disabled .demonstration-play{display:none}
.demonstration-action{position:absolute;bottom:12px;left:12px;right:12px;justify-self:center;padding:6px 10px;border-radius:6px;background:#111d;font-size:1rem;line-height:1.4}
.demonstration-caption{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px 12px;padding:12px;background:var(--input);color:var(--muted);font-size:1rem;line-height:1.5}
.demonstration-caption a{display:inline-flex;align-items:center;gap:5px}
.demonstration-error{flex-basis:100%}
</style>
