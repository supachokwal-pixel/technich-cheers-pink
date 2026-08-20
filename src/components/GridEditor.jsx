import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Ban,
  Eraser,
  ImagePlus,
  LoaderCircle,
  LockKeyhole,
  PaintBucket,
  Pencil,
  RotateCcw,
  ScanLine,
  Trash2,
  ZoomIn,
} from 'lucide-react'
import { useProject } from '../context/projectContext'
import { floodFill, getContrastColor, imageDataToGrid } from '../lib/gridUtils'
import SeatInspector from './SeatInspector'

const toolOptions = [
  { id: 'pencil', label: 'Pencil', icon: Pencil, help: 'วาดสี' },
  { id: 'fill', label: 'Fill', icon: PaintBucket, help: 'เทสีพื้นที่ต่อเนื่อง' },
  { id: 'eraser', label: 'Erase', icon: Eraser, help: 'ลบสี' },
  { id: 'void', label: 'Void', icon: Ban, help: 'กำหนดทางเดิน/ที่นั่งว่าง' },
]

export default function GridEditor({ blindMode, theme }) {
  const {
    project,
    activeFrame,
    canEdit,
    selectedCell,
    setSelectedCell,
    replaceActiveGrid,
    paintCells,
    toggleVoidCell,
  } = useProject()
  const [tool, setTool] = useState('pencil')
  const [selectedColor, setSelectedColor] = useState(project.palette[0]?.id ?? null)
  const [cellSize, setCellSize] = useState(26)
  const [converting, setConverting] = useState(false)
  const [imageError, setImageError] = useState('')
  const canvasRef = useRef(null)
  const fileInputRef = useRef(null)
  const drawingRef = useRef({ active: false, visited: new Set() })

  const voidSet = useMemo(() => new Set(project.gridLayout.voidCells), [project.gridLayout.voidCells])
  const paletteById = useMemo(() => new Map(project.palette.map((color) => [color.id, color])), [project.palette])
  const gutter = 34
  const logicalWidth = gutter + project.columns * cellSize + 1
  const logicalHeight = gutter + project.rows * cellSize + 1

  const activeColorId = project.palette.some((color) => color.id === selectedColor)
    ? selectedColor
    : project.palette[0]?.id ?? null

  useEffect(() => {
    if (!activeFrame || blindMode) return
    const canvas = canvasRef.current
    if (!canvas) return
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    canvas.width = Math.floor(logicalWidth * dpr)
    canvas.height = Math.floor(logicalHeight * dpr)
    canvas.style.width = `${logicalWidth}px`
    canvas.style.height = `${logicalHeight}px`
    const context = canvas.getContext('2d')
    context.setTransform(dpr, 0, 0, dpr, 0, 0)
    context.clearRect(0, 0, logicalWidth, logicalHeight)

    const dark = theme === 'dark'
    context.fillStyle = dark ? '#0b1220' : '#f8fafc'
    context.fillRect(0, 0, logicalWidth, logicalHeight)
    context.font = '600 9px ui-sans-serif, system-ui, sans-serif'
    context.textAlign = 'center'
    context.textBaseline = 'middle'
    context.fillStyle = dark ? '#64748b' : '#94a3b8'

    for (let column = 0; column < project.columns; column += 1) {
      context.fillText(String(column + 1), gutter + column * cellSize + cellSize / 2, gutter / 2)
    }
    for (let row = 0; row < project.rows; row += 1) {
      context.fillText(String(row + 1), gutter / 2, gutter + row * cellSize + cellSize / 2)
    }

    for (let row = 0; row < project.rows; row += 1) {
      for (let column = 0; column < project.columns; column += 1) {
        const index = row * project.columns + column
        const x = gutter + column * cellSize
        const y = gutter + row * cellSize
        const color = paletteById.get(activeFrame.gridState[index])
        context.fillStyle = color?.hex ?? (dark ? '#111c2e' : '#ffffff')
        context.fillRect(x + 1, y + 1, cellSize - 2, cellSize - 2)

        if (voidSet.has(index)) {
          context.fillStyle = dark ? '#1e293b' : '#e2e8f0'
          context.fillRect(x + 1, y + 1, cellSize - 2, cellSize - 2)
          context.strokeStyle = dark ? '#475569' : '#94a3b8'
          context.lineWidth = 1
          for (let offset = -cellSize; offset < cellSize * 2; offset += 6) {
            context.beginPath()
            context.moveTo(x + offset, y + cellSize)
            context.lineTo(x + offset + cellSize, y)
            context.stroke()
          }
        } else if (color && cellSize >= 22) {
          context.fillStyle = getContrastColor(color.hex)
          context.font = '700 8px ui-sans-serif, system-ui, sans-serif'
          context.fillText(color.code, x + cellSize / 2, y + cellSize / 2)
        }

        context.strokeStyle = dark ? '#26344a' : '#dbe3ee'
        context.lineWidth = 1
        context.strokeRect(x + 0.5, y + 0.5, cellSize, cellSize)

        if (index === selectedCell) {
          context.strokeStyle = '#fb7185'
          context.lineWidth = 2.5
          context.strokeRect(x + 1.5, y + 1.5, cellSize - 2, cellSize - 2)
        }
      }
    }
  }, [
    activeFrame,
    blindMode,
    cellSize,
    logicalHeight,
    logicalWidth,
    paletteById,
    project.columns,
    project.rows,
    selectedCell,
    theme,
    voidSet,
  ])

  const canvasIndexFromEvent = (event) => {
    const canvas = canvasRef.current
    if (!canvas) return -1
    const rect = canvas.getBoundingClientRect()
    const x = ((event.clientX - rect.left) / rect.width) * logicalWidth - gutter
    const y = ((event.clientY - rect.top) / rect.height) * logicalHeight - gutter
    const column = Math.floor(x / cellSize)
    const row = Math.floor(y / cellSize)
    if (row < 0 || column < 0 || row >= project.rows || column >= project.columns) return -1
    return row * project.columns + column
  }

  const applyTool = (index, isDrag = false) => {
    if (index < 0) return
    setSelectedCell(index)
    if (!canEdit) return

    if (tool === 'fill' && !isDrag) {
      replaceActiveGrid(floodFill({
        grid: activeFrame.gridState,
        startIndex: index,
        replacement: activeColorId,
        rows: project.rows,
        columns: project.columns,
        voidCells: project.gridLayout.voidCells,
      }))
      return
    }

    if (drawingRef.current.visited.has(index)) return
    drawingRef.current.visited.add(index)
    if (tool === 'void') {
      toggleVoidCell(index)
    } else if (!voidSet.has(index) && (tool === 'pencil' || tool === 'eraser')) {
      paintCells([{ index, value: tool === 'eraser' ? null : activeColorId }])
    }
  }

  const handlePointerDown = (event) => {
    if (event.button !== 0) return
    event.currentTarget.setPointerCapture(event.pointerId)
    drawingRef.current = { active: true, visited: new Set() }
    applyTool(canvasIndexFromEvent(event))
  }

  const handlePointerMove = (event) => {
    if (!drawingRef.current.active || tool === 'fill') return
    applyTool(canvasIndexFromEvent(event), true)
  }

  const stopDrawing = () => {
    drawingRef.current.active = false
    drawingRef.current.visited.clear()
  }

  const handleKeyboard = (event) => {
    const row = Math.floor(selectedCell / project.columns)
    const column = selectedCell % project.columns
    const moves = {
      ArrowLeft: [row, column - 1],
      ArrowRight: [row, column + 1],
      ArrowUp: [row - 1, column],
      ArrowDown: [row + 1, column],
    }
    if (moves[event.key]) {
      event.preventDefault()
      const [nextRow, nextColumn] = moves[event.key]
      if (nextRow >= 0 && nextColumn >= 0 && nextRow < project.rows && nextColumn < project.columns) {
        setSelectedCell(nextRow * project.columns + nextColumn)
      }
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      drawingRef.current.visited = new Set()
      applyTool(selectedCell)
    }
  }

  const clearGrid = () => {
    if (!canEdit || !window.confirm('ล้างสีทั้งหมดในเฟรมนี้ โดยยังคงทางเดินไว้หรือไม่?')) return
    replaceActiveGrid(activeFrame.gridState.map(() => null))
  }

  const convertImage = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setImageError('')
    if (!file.type.startsWith('image/')) {
      setImageError('รองรับเฉพาะไฟล์รูปภาพ')
      return
    }
    if (file.size > 10 * 1024 * 1024) {
      setImageError('รูปภาพต้องมีขนาดไม่เกิน 10 MB')
      return
    }

    setConverting(true)
    const objectUrl = URL.createObjectURL(file)
    try {
      const image = new Image()
      image.src = objectUrl
      await image.decode()
      const offscreen = document.createElement('canvas')
      offscreen.width = project.columns
      offscreen.height = project.rows
      const context = offscreen.getContext('2d', { willReadFrequently: true })
      context.clearRect(0, 0, project.columns, project.rows)
      const scale = Math.min(project.columns / image.naturalWidth, project.rows / image.naturalHeight)
      const width = image.naturalWidth * scale
      const height = image.naturalHeight * scale
      context.drawImage(image, (project.columns - width) / 2, (project.rows - height) / 2, width, height)
      replaceActiveGrid(imageDataToGrid(
        context.getImageData(0, 0, project.columns, project.rows),
        project.palette,
        project.gridLayout.voidCells,
      ))
    } catch (error) {
      console.error(error)
      setImageError('ไม่สามารถประมวลผลรูปนี้ได้ กรุณาลองไฟล์ PNG หรือ JPG')
    } finally {
      URL.revokeObjectURL(objectUrl)
      setConverting(false)
    }
  }

  if (blindMode) {
    return (
      <section className="panel overflow-hidden">
        <div className="panel-header bg-slate-950 text-white dark:bg-black/30">
          <div>
            <p className="eyebrow text-rose-300">Blind data mode</p>
            <h2 className="mt-1 text-base font-semibold">Graphic render protected</h2>
          </div>
          <LockKeyhole className="text-rose-300" />
        </div>
        <div className="p-5">
          <div className="notice-info mb-5">
            แสดงเฉพาะข้อมูลแถว ที่นั่ง รหัสสี และหมายเลขหน้า โดยไม่แสดงภาพรวมของแบบ
          </div>
          <SeatInspector compact />
        </div>
      </section>
    )
  }

  return (
    <section className="panel overflow-hidden">
      <div className="panel-header flex-wrap gap-4">
        <div>
          <p className="eyebrow">Stadium grid editor</p>
          <div className="mt-1 flex items-center gap-2">
            <h2 className="panel-title">{activeFrame?.codeLabel}</h2>
            <span className="status-pill"><ScanLine size={13} /> {project.rows} × {project.columns}</span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {toolOptions.map(({ id, label, icon: Icon, help }) => (
            <button
              key={id}
              type="button"
              className={tool === id ? 'tool-button tool-button-active' : 'tool-button'}
              onClick={() => setTool(id)}
              disabled={!canEdit}
              title={help}
              aria-pressed={tool === id}
            >
              <Icon size={15} /> <span className="hidden sm:inline">{label}</span>
            </button>
          ))}
          <span className="mx-1 hidden h-7 w-px bg-slate-200 dark:bg-slate-700 sm:block" />
          <button type="button" className="tool-button" onClick={() => fileInputRef.current?.click()} disabled={!canEdit || converting}>
            {converting ? <LoaderCircle size={15} className="animate-spin" /> : <ImagePlus size={15} />} <span className="hidden sm:inline">Image</span>
          </button>
          <input ref={fileInputRef} className="sr-only" type="file" accept="image/png,image/jpeg,image/webp" onChange={convertImage} />
          <button type="button" className="tool-button text-rose-500" onClick={clearGrid} disabled={!canEdit}>
            <Trash2 size={15} /> <span className="hidden sm:inline">Clear</span>
          </button>
        </div>
      </div>

      <div className="grid min-h-[470px] xl:grid-cols-[1fr_190px]">
        <div className="min-w-0 border-b border-slate-200 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-950/35 xl:border-b-0 xl:border-r">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2" aria-label="Locked physical plate palette">
              {project.palette.map((color) => (
                <button
                  key={color.id}
                  type="button"
                  className={activeColorId === color.id ? 'palette-chip palette-chip-active' : 'palette-chip'}
                  onClick={() => {
                    setSelectedColor(color.id)
                    setTool('pencil')
                  }}
                  disabled={!canEdit}
                  title={`${color.name} · ${color.code} · Page ${color.page}`}
                  aria-label={`เลือก ${color.name} หน้า ${color.page}`}
                >
                  <span className="h-4 w-4 rounded-md border border-black/10" style={{ backgroundColor: color.hex }} />
                  <span>{color.code}</span>
                </button>
              ))}
            </div>
            <label className="inline-flex items-center gap-2 text-[11px] font-medium text-slate-500">
              <ZoomIn size={14} />
              <input
                type="range"
                min="16"
                max="42"
                value={cellSize}
                onChange={(event) => setCellSize(Number(event.target.value))}
                aria-label="ขนาดช่อง"
              />
            </label>
          </div>

          {imageError && <div className="notice-error mb-3">{imageError}</div>}

          <div className="grid-canvas-wrap">
            <canvas
              ref={canvasRef}
              className="grid-canvas"
              aria-label={`กริด ${project.rows} แถว ${project.columns} ที่นั่ง ใช้ปุ่มลูกศรเพื่อเลือกช่อง`}
              tabIndex={0}
              onKeyDown={handleKeyboard}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={stopDrawing}
              onPointerCancel={stopDrawing}
              onContextMenu={(event) => event.preventDefault()}
            />
          </div>
          <div className="mt-3 flex items-center justify-between gap-3 text-[10px] text-slate-400">
            <p>ลากเมาส์เพื่อระบาย · ใช้ Void สำหรับบันไดและทางเดิน</p>
            <button type="button" className="inline-flex items-center gap-1 hover:text-slate-700 dark:hover:text-slate-200" onClick={() => setSelectedCell(0)}>
              <RotateCcw size={11} /> กลับช่องแรก
            </button>
          </div>
        </div>

        <aside className="p-4">
          <p className="eyebrow">Plate book</p>
          <div className="mt-3 space-y-2">
            {project.palette.map((color) => (
              <button
                key={color.id}
                type="button"
                className={activeColorId === color.id ? 'plate-row plate-row-active' : 'plate-row'}
                onClick={() => setSelectedColor(color.id)}
              >
                <span className="h-7 w-7 rounded-lg border border-black/10 shadow-inner" style={{ backgroundColor: color.hex }} />
                <span className="min-w-0 flex-1 text-left">
                  <strong className="block truncate text-xs">{color.name}</strong>
                  <span className="text-[9px] text-slate-400">CODE {color.code}</span>
                </span>
                <span className="rounded-md bg-slate-100 px-1.5 py-1 text-[9px] font-bold text-slate-500 dark:bg-slate-800 dark:text-slate-300">P{color.page}</span>
              </button>
            ))}
          </div>
        </aside>
      </div>
    </section>
  )
}
