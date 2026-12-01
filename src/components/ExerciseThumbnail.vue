<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Play, Dumbbell } from '@lucide/vue'
import { exerciseVideoById } from '../data/exerciseVideos'

const props = defineProps<{ exerciseId: string }>()
const failed = ref(false)
const video = computed(() => exerciseVideoById[props.exerciseId])
watch(() => props.exerciseId, () => { failed.value = false })
</script>

<template>
  <span class="exercise-thumbnail" aria-hidden="true">
    <img v-if="video && !failed" :src="video.posterUrl" alt="" width="480" height="360"
      loading="lazy" decoding="async" referrerpolicy="strict-origin-when-cross-origin" @error="failed = true"/>
    <Dumbbell v-else :size="32" class="thumbnail-fallback"/>
    <span v-if="video" class="thumbnail-play"><Play :size="20"/></span>
  </span>
</template>

<style scoped>
.exercise-thumbnail{position:relative;flex:0 0 auto;display:grid;place-items:center;min-width:0;width:100%;aspect-ratio:16/9;margin:18px 0;overflow:hidden;border-radius:8px;background:#101415;color:#fff}
.exercise-thumbnail img{position:absolute;inset:0;display:block;width:100%;height:100%;object-fit:contain}
.thumbnail-fallback{color:var(--muted)}
.thumbnail-play{position:absolute;display:grid;place-items:center;width:42px;height:42px;border-radius:50%;background:#111b;pointer-events:none}
</style>
