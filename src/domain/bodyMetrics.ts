import type { BodyMeasurement, BodyProfile, Settings } from './types'
import { addDays } from './calendar'

export const weightReminderOptions = [0, 1, 7, 14, 30] as const
export const bmiSource = 'https://www.cdc.gov/bmi/adult-calculator/bmi-categories.html'
export const bmiLabels = {
  underweight: 'Недостаточная масса по ИМТ',
  normal: 'Нормальный диапазон ИМТ',
  overweight: 'Избыточная масса по ИМТ',
  obesity1: 'ИМТ: ожирение I степени',
  obesity2: 'ИМТ: ожирение II степени',
  obesity3: 'ИМТ: ожирение III степени',
} as const
export type BmiCategory = keyof typeof bmiLabels

export function isBodyDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const parsed = new Date(`${value}T12:00:00Z`)
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
}

export function validateBodyProfile(value: unknown): asserts value is BodyProfile {
  const p = value as BodyProfile | undefined
  if (!p || typeof p.heightCm !== 'number' || !Number.isFinite(p.heightCm) || p.heightCm < 50 || p.heightCm > 300 || !Number.isInteger(p.age) || p.age < 2 || p.age > 120 || !isBodyDate(p.updatedOn)) {
    throw new Error('Укажите рост от 50 до 300 см и возраст от 2 до 120 полных лет.')
  }
}

export function bmiCategory(bmi: number): BmiCategory {
  if (bmi < 18.5) return 'underweight'
  if (bmi < 25) return 'normal'
  if (bmi < 30) return 'overweight'
  if (bmi < 35) return 'obesity1'
  if (bmi < 40) return 'obesity2'
  return 'obesity3'
}

export function bodyMetrics(profile: BodyProfile, weightKg: number) {
  validateBodyProfile(profile)
  validateBodyWeight(weightKg)
  const heightSquared = (profile.heightCm / 100) ** 2
  const bmi = weightKg / heightSquared
  const category = profile.age >= 20 ? bmiCategory(bmi) : null
  // Keep the displayed number on the same side of a clinical threshold.
  const rounded = Math.round(bmi * 10) / 10
  const displayBmi = bmiCategory(rounded) === bmiCategory(bmi) ? rounded : Math.floor(bmi * 10) / 10
  return { bmi, displayBmi, category, reference: category ? { min: 18.5 * heightSquared, maxExclusive: 25 * heightSquared } : null }
}

function validateBodyWeight(weight: number) {
  if (!Number.isFinite(weight) || weight <= 0 || weight > 500) throw new Error('Масса тела должна быть больше 0 и не больше 500 кг.')
}

export function upsertMeasurement(measurements: BodyMeasurement[], weight: number, date: string, id: string, today: string): BodyMeasurement[] {
  validateBodyWeight(weight)
  if (!isBodyDate(date) || date > today) throw new Error('Укажите существующую дату не позднее сегодняшней.')
  const existing = measurements.find(m => m.date === date)
  const next = measurements.filter(m => m.date !== date)
  next.push({ id: existing?.id ?? id, date, weight })
  return next.sort((a, b) => a.date.localeCompare(b.date))
}

export function latestMeasurement(measurements: BodyMeasurement[], today: string) {
  return measurements.filter(m => m.date <= today).sort((a, b) => b.date.localeCompare(a.date))[0]
}

export function bodyReminder(settings: Settings, measurements: BodyMeasurement[], today: string): 'setup' | 'profile' | 'weight' | null {
  if (settings.bodyReminderSnoozedUntil && settings.bodyReminderSnoozedUntil > today) return null
  if (!settings.bodyProfile) return 'setup'
  if (addDays(settings.bodyProfile.updatedOn, 365) <= today) return 'profile'
  const interval = settings.weightReminderDays ?? 7
  if (!interval) return null
  const latest = latestMeasurement(measurements, today)
  return !latest || addDays(latest.date, interval) <= today ? 'weight' : null
}
