import { describe, expect, it } from 'vitest'
import {
  createBlankGrid,
  floodFill,
  getTransitionFeasibility,
  imageDataToGrid,
  resizeGrid,
} from './gridUtils'

describe('grid utilities', () => {
  it('resizes a grid while preserving the top-left cells', () => {
    const resized = resizeGrid(['red', 'blue', null, 'white'], 2, 2, 3, 3)
    expect(resized).toEqual(['red', 'blue', null, null, 'white', null, null, null, null])
  })

  it('fills only the connected region and skips void cells', () => {
    const grid = createBlankGrid(2, 3)
    grid[2] = 'blue'
    const filled = floodFill({
      grid,
      startIndex: 0,
      replacement: 'pink',
      rows: 2,
      columns: 3,
      voidCells: [1],
    })
    expect(filled).toEqual(['pink', null, 'blue', 'pink', 'pink', 'pink'])
  })

  it('maps image pixels to the locked palette', () => {
    const imageData = {
      width: 2,
      height: 1,
      data: new Uint8ClampedArray([255, 0, 0, 255, 0, 0, 255, 255]),
    }
    const palette = [
      { id: 'red', hex: '#ff0000' },
      { id: 'blue', hex: '#0000ff' },
    ]
    expect(imageDataToGrid(imageData, palette)).toEqual(['red', 'blue'])
  })

  it('reports page jumps above the project limit', () => {
    const palette = [
      { id: 'white', page: 1 },
      { id: 'blue', page: 6 },
    ]
    const result = getTransitionFeasibility(
      { gridState: ['white'] },
      { gridState: ['blue'] },
      palette,
      2,
      1,
      'A',
    )
    expect(result.hasWarning).toBe(true)
    expect(result.maxJump).toBe(5)
    expect(result.affectedSeats[0].label).toBe('A · R01 · S01')
  })
})
