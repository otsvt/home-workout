import { afterEach, describe, expect, it } from 'vitest'
import { localeCode, setLocale, t } from '../../src/i18n'
import { decimal, displayWeight, formatDate } from '../../src/shared/format'

afterEach(() => setLocale('ru'))

describe('RU/EN presentation', () => {
  it('translates a saved recommendation and nested exercise label at display time', () => {
    const saved = 'Следующий доступный вес 12.5 кг увеличивает нагрузку больше чем на 10%. Автоматическое повышение отключено.'
    setLocale('en')
    expect(t(saved)).toBe('The next available weight of 12.5 kg increases the load by more than 10%. Automatic increases are disabled.')
    expect(t('Демонстрация: Приседания с гантелью перед грудью')).toBe('Demonstration: Goblet squat')
    expect(t('Квадрицепсы · Ягодицы')).toBe('Quads · Glutes')
    expect(t('December 1: Предстоит')).toBe('December 1: Upcoming')
    expect(t('День 1 · ')).toBe('Day 1 · ')
    setLocale('ru')
    expect(t(saved)).toBe(saved)
  })
  it('switches date, number and unit formatting without changing canonical weights', () => {
    setLocale('en')
    expect(localeCode()).toBe('en-US')
    expect(decimal(12.5)).toBe('12.5')
    expect(displayWeight(12.5,'kg')).toBe('12.5 kg')
    expect(formatDate('2026-12-01',{month:'long'})).toBe('December')
    setLocale('ru')
    expect(decimal(12.5)).toBe('12,5')
    expect(displayWeight(12.5,'kg')).toBe('12,5 кг')
    expect(formatDate('2026-12-01',{month:'long'})).toBe('декабрь')
  })
})
