<script setup lang="ts">
import { useAppStore } from '../stores/app'
const store = useAppStore()
const languages = ['ru','en'] as const
</script>

<template>
  <div class="language-switcher" role="group" :aria-label="$t('Язык интерфейса')">
    <button v-for="language in languages" :key="language" type="button" :lang="language"
      :aria-label="language==='ru'?'Русский':'English'" :aria-pressed="(store.state.settings.language??'ru')===language"
      :class="{selected:(store.state.settings.language??'ru')===language}" :disabled="store.busy||!store.ready"
      @click="store.setLanguage(language)">{{language.toUpperCase()}}</button>
  </div>
</template>

<style scoped>
.language-switcher{display:inline-flex;align-self:flex-start;gap:3px;padding:3px;margin:20px 14px 0;border:1px solid var(--border);border-radius:8px}
.language-switcher button{min-width:42px;min-height:34px;padding:6px 9px;background:transparent;border-radius:5px;color:var(--muted);font-size:.8125rem}
.language-switcher .selected{background:var(--elevated);color:var(--text)}
@media(max-width:760px){.language-switcher{align-self:flex-end;margin:8px 0 10px}.language-switcher button{min-height:30px}}
</style>
