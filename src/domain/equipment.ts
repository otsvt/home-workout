import type { Settings } from './types'
import { equipmentPreset, presetEquipment } from '../data/equipment'

function matchesEquipment(settings: Settings, bar: number, plates: { weight: number; count: number }[], dumbbells: number[]) {
  const actualPlates = [...settings.availablePlates].filter(p => p.count > 0).sort((a,b) => a.weight-b.weight)
  const actualWeights = [...settings.availableDumbbellWeights].sort((a,b) => a-b)
  return settings.barbellWeight === bar &&
    JSON.stringify(actualPlates) === JSON.stringify(plates) &&
    JSON.stringify(actualWeights) === JSON.stringify(dumbbells)
}

export function usesPresetEquipment(settings: Settings) {
  const preset = equipmentPreset.equipment
  return matchesEquipment(settings, preset.barbellWeight, preset.availablePlates, preset.availableDumbbellWeights)
}

export function withEquipmentPreset(settings: Settings): Settings {
  return {
    ...settings, ...presetEquipment(), weightUnit: settings.weightUnit,
    configured: true, equipmentPresetId: equipmentPreset.id, initialWeights: {}
  }
}

// Only replace the old factory inventory. A custom inventory is marked and kept.
// Active sessions retain their equipment until completion so their sets remain valid.
export function migrateEquipment(settings: Settings, hasActiveSession: boolean): Settings | null {
  if (settings.equipmentPresetId || hasActiveSession) return null
  const oldFactory = matchesEquipment(settings, 20,
    [{weight:1.25,count:2},{weight:2.5,count:2},{weight:5,count:2}], [2,4,6,8,10])
  if (!settings.configured || oldFactory) return withEquipmentPreset(settings)
  return { ...settings, equipmentPresetId: 'custom' }
}
