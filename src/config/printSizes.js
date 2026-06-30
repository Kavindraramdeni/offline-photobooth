/**
 * PRINT SIZES — two options only.
 * Both print on the Epson L18050.
 *
 * 4×6  → full portrait canvas (1200×1800 px @ 300 DPI)
 * 3.5×2.5 → landscape, centred on 6×4" paper with white border
 */

export const PRINT_SIZES = [
  {
    id:          '4x6',
    label:       '4 × 6"',
    shortLabel:  '4×6',
    badge:       'Standard',
    description: 'Full portrait photo',
    cropW:       4,
    cropH:       6,
    paperW:      4,
    paperH:      6,
  },
  {
    id:          '3.5x2.5',
    label:       '3.5 × 2.5"',
    shortLabel:  '3.5×2.5',
    badge:       'Small',
    description: 'Centred on 6×4" paper',
    cropW:       3.5,
    cropH:       2.5,
    paperW:      4,
    paperH:      6,
  },
]

export const DEFAULT_SIZE_ID = '4x6'

export function getSizeById(id) {
  return PRINT_SIZES.find(s => s.id === id) || PRINT_SIZES[0]
}
