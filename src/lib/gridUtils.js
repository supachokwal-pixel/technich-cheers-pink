export const createId = () => {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID()
  return `local-${Date.now()}-${Math.random().toString(16).slice(2)}`
}

export const createBlankGrid = (rows, columns) => Array.from({ length: rows * columns }, () => null)

export const normalizeGrid = (grid, rows, columns) => {
  const size = rows * columns
  const source = Array.isArray(grid) ? grid : []
  return Array.from({ length: size }, (_, index) => source[index] ?? null)
}

export const resizeGrid = (grid, oldRows, oldColumns, newRows, newColumns) => {
  const resized = createBlankGrid(newRows, newColumns)
  const rowLimit = Math.min(oldRows, newRows)
  const columnLimit = Math.min(oldColumns, newColumns)

  for (let row = 0; row < rowLimit; row += 1) {
    for (let column = 0; column < columnLimit; column += 1) {
      resized[row * newColumns + column] = grid[row * oldColumns + column] ?? null
    }
  }

  return resized
}

export const resizeVoidCells = (voidCells, oldColumns, newRows, newColumns) => {
  const resized = []
  for (const index of voidCells ?? []) {
    const row = Math.floor(index / oldColumns)
    const column = index % oldColumns
    if (row < newRows && column < newColumns) resized.push(row * newColumns + column)
  }
  return resized
}

export const indexToCoordinate = (index, columns) => ({
  row: Math.floor(index / columns),
  column: index % columns,
})

export const seatLabel = (index, columns, zoneLabel = 'A') => {
  const { row, column } = indexToCoordinate(index, columns)
  return {
    zone: zoneLabel,
    row: String(row + 1).padStart(2, '0'),
    seat: String(column + 1).padStart(2, '0'),
    label: `${zoneLabel} · R${String(row + 1).padStart(2, '0')} · S${String(column + 1).padStart(2, '0')}`,
  }
}

export const floodFill = ({ grid, startIndex, replacement, rows, columns, voidCells = [] }) => {
  if (startIndex < 0 || startIndex >= grid.length) return grid
  const blocked = new Set(voidCells)
  if (blocked.has(startIndex)) return grid

  const target = grid[startIndex] ?? null
  if (target === replacement) return grid

  const next = [...grid]
  const queue = [startIndex]
  const visited = new Set()

  while (queue.length > 0) {
    const index = queue.shift()
    if (visited.has(index) || blocked.has(index) || (next[index] ?? null) !== target) continue
    visited.add(index)
    next[index] = replacement

    const row = Math.floor(index / columns)
    const column = index % columns
    if (row > 0) queue.push(index - columns)
    if (row < rows - 1) queue.push(index + columns)
    if (column > 0) queue.push(index - 1)
    if (column < columns - 1) queue.push(index + 1)
  }

  return next
}

export const hexToRgb = (hex) => {
  const normalized = hex.replace('#', '')
  const value = normalized.length === 3
    ? normalized.split('').map((character) => character + character).join('')
    : normalized.padEnd(6, '0').slice(0, 6)
  return {
    r: Number.parseInt(value.slice(0, 2), 16),
    g: Number.parseInt(value.slice(2, 4), 16),
    b: Number.parseInt(value.slice(4, 6), 16),
  }
}

export const getContrastColor = (hex) => {
  const { r, g, b } = hexToRgb(hex)
  const luminance = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255
  return luminance > 0.58 ? '#0f172a' : '#ffffff'
}

export const nearestPaletteId = (red, green, blue, palette) => {
  let bestId = palette[0]?.id ?? null
  let bestDistance = Number.POSITIVE_INFINITY

  for (const color of palette) {
    const rgb = hexToRgb(color.hex)
    const redDelta = red - rgb.r
    const greenDelta = green - rgb.g
    const blueDelta = blue - rgb.b
    const distance = redDelta ** 2 * 0.3 + greenDelta ** 2 * 0.59 + blueDelta ** 2 * 0.11
    if (distance < bestDistance) {
      bestDistance = distance
      bestId = color.id
    }
  }

  return bestId
}

export const imageDataToGrid = (imageData, palette, voidCells = []) => {
  const blocked = new Set(voidCells)
  const grid = []
  for (let index = 0; index < imageData.width * imageData.height; index += 1) {
    if (blocked.has(index)) {
      grid.push(null)
      continue
    }
    const offset = index * 4
    const alpha = imageData.data[offset + 3]
    if (alpha < 32) {
      grid.push(null)
      continue
    }
    grid.push(nearestPaletteId(
      imageData.data[offset],
      imageData.data[offset + 1],
      imageData.data[offset + 2],
      palette,
    ))
  }
  return grid
}

export const getTransitionFeasibility = (fromFrame, toFrame, palette, maxPageJump, columns, zoneLabel) => {
  if (!fromFrame || !toFrame) return { maxJump: 0, affectedSeats: [], hasWarning: false }
  const byId = new Map(palette.map((color) => [color.id, color]))
  const affectedSeats = []
  let maxJump = 0
  const size = Math.max(fromFrame.gridState.length, toFrame.gridState.length)

  for (let index = 0; index < size; index += 1) {
    const from = byId.get(fromFrame.gridState[index])
    const to = byId.get(toFrame.gridState[index])
    if (!from || !to || from.id === to.id) continue
    const jump = Math.abs(Number(to.page) - Number(from.page))
    maxJump = Math.max(maxJump, jump)
    if (jump > maxPageJump) {
      affectedSeats.push({
        index,
        jump,
        from,
        to,
        ...seatLabel(index, columns, zoneLabel),
      })
    }
  }

  return { maxJump, affectedSeats, hasWarning: affectedSeats.length > 0 }
}

export const getAllTransitions = (frames, palette, maxPageJump, columns, zoneLabel) => frames
  .slice(0, -1)
  .map((frame, index) => ({
    from: frame,
    to: frames[index + 1],
    ...getTransitionFeasibility(frame, frames[index + 1], palette, maxPageJump, columns, zoneLabel),
  }))

export const getSeatSequence = (project, index) => {
  const paletteById = new Map(project.palette.map((color) => [color.id, color]))
  return project.frames.map((frame, frameIndex) => ({
    frameId: frame.id,
    codeLabel: frame.codeLabel || `Code ${frameIndex + 1}`,
    cue: frame.lyricCue,
    timePrompt: frame.timePrompt,
    color: paletteById.get(frame.gridState[index]) ?? null,
  }))
}

export const getProjectStats = (project) => {
  const voidCount = project.gridLayout?.voidCells?.length ?? 0
  const seatCount = project.rows * project.columns - voidCount
  const assigned = project.frames.reduce(
    (total, frame) => total + frame.gridState.filter(Boolean).length,
    0,
  )
  return { voidCount, seatCount, assigned, frames: project.frames.length }
}
