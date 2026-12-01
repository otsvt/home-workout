import type { EquipmentSettings } from '../domain/types'

export const equipmentPreset = {
  id: 'wb-26703378' as const,
  name: 'Блин-да-Гриф, 25 кг',
  article: '26703378',
  url: 'https://www.wildberries.am/catalog/26703378/detail.aspx?size=61474882',
  dumbbellHandleWeight: 0.5,
  maxDumbbellWeight: 12.5,
  maxBarbellWeight: 25,
  // Nominal masses from the listing and seller answers. See EQUIPMENT.md.
  // Eight 3 kg discs = 24 kg of plates; the assembled bar is declared as 1 kg.
  equipment: {
    barbellWeight: 1,
    availablePlates: [{ weight: 3, count: 8 }],
    // Symmetric loading: a bare handle, one or two discs on each side.
    // The same weights can be assembled simultaneously on both dumbbells.
    availableDumbbellWeights: [0.5, 6.5, 12.5],
    weightUnit: 'kg'
  } satisfies EquipmentSettings
}

export function presetEquipment(): EquipmentSettings {
  return {
    ...equipmentPreset.equipment,
    availablePlates: equipmentPreset.equipment.availablePlates.map(plate => ({ ...plate })),
    availableDumbbellWeights: [...equipmentPreset.equipment.availableDumbbellWeights]
  }
}
