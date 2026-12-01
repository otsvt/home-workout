import { ref, type App } from 'vue'
import english from './en.json'

export type Language = 'ru' | 'en'
export const locale = ref<Language>('ru')
export const localeCode = () => locale.value === 'en' ? 'en-US' : 'ru-RU'
const messages: Record<string, string> = english
const escapePattern = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const patterns = Object.entries(messages).filter(([key]) => /\{\d+\}/.test(key)).map(([key, translation]) => ({
  expression: new RegExp('^' + key.split(/\{\d+\}/).map(escapePattern).join('(.+?)') + '$'),
  translation
}))

// Canonical data and stored recommendations stay unchanged. Translation happens
// at presentation time, including recommendations restored from old backups.
function englishText(value: string, depth = 0): string {
  if (depth > 5) return value
  const normalized = value.replace(/\s+/g, ' ')
  const text = normalized.trim()
  const leading = /^\s/.test(value) ? ' ' : '', trailing = /\s$/.test(value) ? ' ' : ''
  if (messages[text] !== undefined) return leading + messages[text] + trailing
  for (const { expression, translation } of patterns) {
    const match = expression.exec(text)
    if (match) return leading + translation.replace(/\{(\d+)\}/g, (_, index) => englishText(match[Number(index) + 1] ?? '', depth + 1)) + trailing
  }
  // Muscle lists and other compound labels use these explicit separators.
  for (const separator of [' · ', ', ', ': ']) {
    if (normalized.includes(separator)) return normalized.split(separator).map(part => englishText(part, depth + 1)).join(separator)
  }
  return value
}
export function t(value: unknown): string {
  const text = value === null || value === undefined ? '' : String(value)
  return locale.value === 'en' ? englishText(text) : text
}
export function setLocale(language: Language) {
  locale.value = language
  if (typeof document !== 'undefined') {
    document.documentElement.lang = language
    document.title = t('Тренировки')
  }
}
export function installI18n(app: App) {
  app.config.globalProperties.$t = t
  Object.defineProperty(app.config.globalProperties, '$locale', { get: () => locale.value })
}

declare module 'vue' {
  interface ComponentCustomProperties {
    $t: typeof t
    $locale: Language
  }
}
