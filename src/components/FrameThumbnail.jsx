import { useEffect, useMemo, useRef } from 'react'
import { LockKeyhole } from 'lucide-react'

export default function FrameThumbnail({ frame, rows, columns, palette, voidCells, blindMode }) {
  const canvasRef = useRef(null)
  const paletteById = useMemo(() => new Map(palette.map((color) => [color.id, color.hex])), [palette])

  useEffect(() => {
    if (blindMode) return
    const canvas = canvasRef.current
    if (!canvas) return
    const width = 120
    const height = 70
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    canvas.width = width * dpr
    canvas.height = height * dpr
    canvas.style.width = `${width}px`
    canvas.style.height = `${height}px`
    const context = canvas.getContext('2d')
    context.setTransform(dpr, 0, 0, dpr, 0, 0)
    context.clearRect(0, 0, width, height)
    context.fillStyle = '#0f172a'
    context.fillRect(0, 0, width, height)
    const gap = 1
    const cellWidth = (width - gap * (columns + 1)) / columns
    const cellHeight = (height - gap * (rows + 1)) / rows
    const blocked = new Set(voidCells)

    for (let row = 0; row < rows; row += 1) {
      for (let column = 0; column < columns; column += 1) {
        const index = row * columns + column
        context.fillStyle = blocked.has(index)
          ? '#334155'
          : paletteById.get(frame.gridState[index]) ?? '#1e293b'
        context.fillRect(
          gap + column * (cellWidth + gap),
          gap + row * (cellHeight + gap),
          Math.max(0.5, cellWidth),
          Math.max(0.5, cellHeight),
        )
      }
    }
  }, [blindMode, columns, frame.gridState, paletteById, rows, voidCells])

  if (blindMode) {
    return (
      <div className="flex h-[70px] w-[120px] items-center justify-center rounded-xl bg-slate-950 text-slate-500 dark:bg-black/30">
        <LockKeyhole size={22} aria-label="ภาพถูกซ่อนใน Blind Mode" />
      </div>
    )
  }

  return <canvas ref={canvasRef} className="rounded-xl" aria-label={`ภาพย่อ ${frame.codeLabel}`} />
}
