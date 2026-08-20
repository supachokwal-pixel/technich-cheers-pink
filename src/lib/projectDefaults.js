import { createBlankGrid, createId } from './gridUtils'

export const DEFAULT_PALETTE = [
  { id: 'plate-white', name: 'White', code: 'WH', hex: '#f8fafc', page: 1 },
  { id: 'plate-pink', name: 'Pink', code: 'PK', hex: '#ec4899', page: 2 },
  { id: 'plate-red', name: 'Red', code: 'RD', hex: '#ef4444', page: 3 },
  { id: 'plate-yellow', name: 'Yellow', code: 'YL', hex: '#facc15', page: 4 },
  { id: 'plate-green', name: 'Green', code: 'GN', hex: '#22c55e', page: 5 },
  { id: 'plate-blue', name: 'Blue', code: 'BL', hex: '#3b82f6', page: 6 },
  { id: 'plate-black', name: 'Black', code: 'BK', hex: '#111827', page: 7 },
]

export const createFrame = (rows, columns, index = 0, sourceGrid = null) => ({
  id: createId(),
  position: index,
  codeLabel: `Code ${index + 1}`,
  gridState: sourceGrid ? [...sourceGrid] : createBlankGrid(rows, columns),
  lyricCue: '',
  timePrompt: index === 0 ? '00:00' : '',
  durationBeats: 4,
  notes: '',
})

export const createDefaultProject = () => {
  const rows = 10
  const columns = 15
  return {
    id: null,
    ownerId: null,
    name: 'Pink Stunt 10×15',
    zoneLabel: 'A',
    rows,
    columns,
    bpm: 120,
    palette: DEFAULT_PALETTE.map((color) => ({ ...color })),
    gridLayout: { voidCells: [] },
    settings: { maxPageJump: 2, paperSize: 'a6' },
    frames: [createFrame(rows, columns, 0)],
    createdAt: null,
    updatedAt: null,
  }
}
