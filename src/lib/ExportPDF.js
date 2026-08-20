import { jsPDF } from 'jspdf'
import { getAllTransitions, getSeatSequence, hexToRgb, seatLabel } from './gridUtils'

const brand = {
  ink: [15, 23, 42],
  muted: [100, 116, 139],
  line: [226, 232, 240],
  rose: [244, 63, 94],
  paper: [248, 250, 252],
}

const cleanFilename = (value) => value
  .normalize('NFKD')
  .replace(/[^\p{L}\p{N}\-_]+/gu, '-')
  .replace(/-+/g, '-')
  .replace(/^-|-$/g, '')
  .slice(0, 80) || 'card-stunt'

const truncate = (value, length) => {
  const text = String(value ?? '')
  return text.length > length ? `${text.slice(0, length - 1)}…` : text
}

const setText = (doc, size, color = brand.ink, weight = 'normal') => {
  doc.setFont('helvetica', weight)
  doc.setFontSize(size)
  doc.setTextColor(...color)
}

const addPageNumber = (doc, label) => {
  const width = doc.internal.pageSize.getWidth()
  const height = doc.internal.pageSize.getHeight()
  setText(doc, 7, brand.muted, 'normal')
  doc.text(label, 12, height - 8)
  doc.text(String(doc.getNumberOfPages()).padStart(2, '0'), width - 12, height - 8, { align: 'right' })
}

const drawSeatSlip = (doc, project, seatIndex, paperSize) => {
  const width = doc.internal.pageSize.getWidth()
  const height = doc.internal.pageSize.getHeight()
  const seat = seatLabel(seatIndex, project.columns, project.zoneLabel)
  const sequence = getSeatSequence(project, seatIndex)
  const margin = paperSize === 'a5' ? 12 : 9

  doc.setFillColor(...brand.ink)
  doc.rect(0, 0, width, paperSize === 'a5' ? 42 : 37, 'F')
  setText(doc, paperSize === 'a5' ? 8 : 7, [251, 113, 133], 'bold')
  doc.text('CARD STUNT / INDIVIDUAL SEAT SLIP', margin, 10)
  setText(doc, paperSize === 'a5' ? 24 : 19, [255, 255, 255], 'bold')
  doc.text(`ZONE ${seat.zone}`, margin, paperSize === 'a5' ? 23 : 21)
  setText(doc, paperSize === 'a5' ? 13 : 11, [203, 213, 225], 'bold')
  doc.text(`ROW ${seat.row}`, margin, paperSize === 'a5' ? 34 : 31)
  doc.text(`SEAT ${seat.seat}`, width - margin, paperSize === 'a5' ? 34 : 31, { align: 'right' })

  const titleY = paperSize === 'a5' ? 52 : 46
  setText(doc, paperSize === 'a5' ? 11 : 9, brand.ink, 'bold')
  doc.text(truncate(project.name, paperSize === 'a5' ? 50 : 35), margin, titleY)
  setText(doc, 7, brand.muted)
  doc.text(`${project.rows} rows × ${project.columns} seats · ${project.bpm} BPM`, margin, titleY + 5)

  const footerTop = height - 15
  const tableTop = titleY + 11
  const availableHeight = footerTop - tableTop
  const preferredRowHeight = paperSize === 'a5' ? 7.4 : 6.2
  const maxRowsPerColumn = Math.max(1, Math.floor(availableHeight / preferredRowHeight))
  const columnCount = Math.max(1, Math.min(3, Math.ceil(sequence.length / maxRowsPerColumn)))
  const rowsPerColumn = Math.ceil(sequence.length / columnCount)
  const rowHeight = Math.min(preferredRowHeight, availableHeight / Math.max(1, rowsPerColumn))
  const columnGap = 4
  const columnWidth = (width - margin * 2 - columnGap * (columnCount - 1)) / columnCount

  for (let column = 0; column < columnCount; column += 1) {
    const start = column * rowsPerColumn
    const end = Math.min(sequence.length, start + rowsPerColumn)
    const x = margin + column * (columnWidth + columnGap)

    doc.setFillColor(...brand.paper)
    doc.roundedRect(x, tableTop - 4.5, columnWidth, availableHeight + 5, 2, 2, 'F')
    setText(doc, 6.5, brand.muted, 'bold')
    doc.text('CODE', x + 3, tableTop)
    doc.text('PLATE', x + columnWidth - 3, tableTop, { align: 'right' })
    doc.setDrawColor(...brand.line)
    doc.line(x + 3, tableTop + 2, x + columnWidth - 3, tableTop + 2)

    for (let index = start; index < end; index += 1) {
      const item = sequence[index]
      const localRow = index - start
      const y = tableTop + 6 + localRow * rowHeight
      setText(doc, Math.max(5.5, Math.min(8, rowHeight * 0.95)), brand.ink, 'bold')
      doc.text(truncate(item.codeLabel, columnCount > 1 ? 9 : 16), x + 3, y)

      if (item.color) {
        const rgb = hexToRgb(item.color.hex)
        const swatch = Math.max(2.5, Math.min(4, rowHeight - 1.2))
        doc.setFillColor(rgb.r, rgb.g, rgb.b)
        doc.roundedRect(x + columnWidth - 22, y - swatch + 0.8, swatch, swatch, 0.7, 0.7, 'F')
        setText(doc, Math.max(5, Math.min(7, rowHeight * 0.85)), brand.ink, 'bold')
        doc.text(`${item.color.code} / P${item.color.page}`, x + columnWidth - 3, y, { align: 'right' })
      } else {
        setText(doc, 6, brand.muted, 'bold')
        doc.text('REST', x + columnWidth - 3, y, { align: 'right' })
      }

      if (localRow < end - start - 1) {
        doc.setDrawColor(...brand.line)
        doc.line(x + 3, y + 2, x + columnWidth - 3, y + 2)
      }
    }
  }

  doc.setDrawColor(...brand.line)
  doc.line(margin, footerTop + 2, width - margin, footerTop + 2)
  setText(doc, 6.5, brand.muted, 'normal')
  doc.text(`Seat ID: ${seat.zone}-${seat.row}-${seat.seat}`, margin, footerTop + 7)
  doc.text('CONFIDENTIAL · TECHNICAL USE ONLY', width - margin, footerTop + 7, { align: 'right' })
}

export async function exportIndividualSeatPDF(project, options = {}) {
  const paperSize = options.paperSize === 'a5' ? 'a5' : 'a6'
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: paperSize, compress: true })
  const blocked = new Set(project.gridLayout.voidCells)
  const seats = Array.from({ length: project.rows * project.columns }, (_, index) => index)
    .filter((index) => !blocked.has(index))

  if (seats.length === 0) throw new Error('ไม่มีที่นั่งที่เปิดใช้งานสำหรับการส่งออก')

  seats.forEach((seatIndex, pageIndex) => {
    if (pageIndex > 0) doc.addPage(paperSize, 'portrait')
    drawSeatSlip(doc, project, seatIndex, paperSize)
    if (options.onProgress && (pageIndex % 5 === 0 || pageIndex === seats.length - 1)) {
      options.onProgress(Math.round(((pageIndex + 1) / seats.length) * 100))
    }
  })

  doc.setProperties({
    title: `${project.name} Individual Seat Slips`,
    subject: 'Card stunt seat sequence printouts',
    author: 'Card Stunt Studio',
    creator: 'Card Stunt Studio',
  })
  doc.save(`${cleanFilename(project.name)}-seat-slips-${paperSize.toUpperCase()}.pdf`)
  return { pages: seats.length, seats: seats.length }
}

const drawGridThumbnail = (doc, project, frame, x, y, width, height) => {
  const gap = 0.3
  const cellWidth = (width - gap * (project.columns - 1)) / project.columns
  const cellHeight = (height - gap * (project.rows - 1)) / project.rows
  const palette = new Map(project.palette.map((color) => [color.id, color]))
  const blocked = new Set(project.gridLayout.voidCells)
  doc.setFillColor(...brand.ink)
  doc.rect(x - 1, y - 1, width + 2, height + 2, 'F')

  for (let row = 0; row < project.rows; row += 1) {
    for (let column = 0; column < project.columns; column += 1) {
      const index = row * project.columns + column
      const color = palette.get(frame.gridState[index])
      if (blocked.has(index)) doc.setFillColor(71, 85, 105)
      else if (color) {
        const rgb = hexToRgb(color.hex)
        doc.setFillColor(rgb.r, rgb.g, rgb.b)
      } else doc.setFillColor(30, 41, 59)
      doc.rect(x + column * (cellWidth + gap), y + row * (cellHeight + gap), cellWidth, cellHeight, 'F')
    }
  }
}

const drawMasterCover = (doc, project, blindMode) => {
  const width = doc.internal.pageSize.getWidth()
  const height = doc.internal.pageSize.getHeight()
  doc.setFillColor(...brand.ink)
  doc.rect(0, 0, width, height, 'F')
  doc.setFillColor(...brand.rose)
  doc.rect(0, 0, 8, height, 'F')
  setText(doc, 9, [251, 113, 133], 'bold')
  doc.text('CARD STUNT STUDIO / MASTER PLAYBOOK', 24, 30)
  setText(doc, 34, [255, 255, 255], 'bold')
  doc.text(truncate(project.name, 40), 24, 58)
  setText(doc, 13, [148, 163, 184], 'normal')
  doc.text(`${blindMode ? 'BLIND STAFF EDITION' : 'DESIGNER EDITION'} · ZONE ${project.zoneLabel}`, 24, 73)

  const metrics = [
    ['GRID', `${project.rows} × ${project.columns}`],
    ['FRAMES', String(project.frames.length).padStart(2, '0')],
    ['BPM', String(project.bpm)],
    ['PLATES', String(project.palette.length).padStart(2, '0')],
  ]
  metrics.forEach(([label, value], index) => {
    const x = 24 + index * 61
    doc.setFillColor(255, 255, 255)
    doc.setGState(new doc.GState({ opacity: 0.06 }))
    doc.roundedRect(x, 104, 52, 34, 3, 3, 'F')
    doc.setGState(new doc.GState({ opacity: 1 }))
    setText(doc, 7, [100, 116, 139], 'bold')
    doc.text(label, x + 6, 115)
    setText(doc, 16, [255, 255, 255], 'bold')
    doc.text(value, x + 6, 129)
  })

  setText(doc, 8, [100, 116, 139], 'normal')
  doc.text('PRE-PRODUCTION DOCUMENT · GENERATED LOCALLY IN THE BROWSER', 24, height - 22)
}

const drawTimelinePage = (doc, project, transitions, startIndex, blindMode) => {
  const width = doc.internal.pageSize.getWidth()
  doc.setFillColor(...brand.paper)
  doc.rect(0, 0, width, 30, 'F')
  setText(doc, 8, brand.rose, 'bold')
  doc.text(blindMode ? 'BLIND STAFF TIMELINE' : 'MASTER TIMELINE', 14, 11)
  setText(doc, 17, brand.ink, 'bold')
  doc.text('Cue sequence & feasibility', 14, 22)

  const pageFrames = project.frames.slice(startIndex, startIndex + 12)
  let y = 42
  pageFrames.forEach((frame, localIndex) => {
    const index = startIndex + localIndex
    const transition = transitions[index]
    doc.setFillColor(localIndex % 2 === 0 ? 248 : 255, localIndex % 2 === 0 ? 250 : 255, localIndex % 2 === 0 ? 252 : 255)
    doc.roundedRect(14, y - 7, width - 28, 13, 2, 2, 'F')
    setText(doc, 7, brand.muted, 'bold')
    doc.text(String(index + 1).padStart(2, '0'), 19, y)
    setText(doc, 9, brand.ink, 'bold')
    doc.text(truncate(frame.codeLabel, 24), 31, y)
    setText(doc, 7.5, brand.muted, 'normal')
    doc.text(truncate(frame.timePrompt || '—', 12), 92, y)
    doc.text(truncate(frame.lyricCue || frame.notes || 'No cue', 52), 119, y)
    if (transition?.hasWarning) {
      setText(doc, 7, [180, 83, 9], 'bold')
      doc.text(`+${transition.maxJump}P / ${transition.affectedSeats.length} seats`, width - 19, y, { align: 'right' })
    }
    y += 16
  })
  addPageNumber(doc, `${project.name} · Timeline`)
}

const drawFramePage = (doc, project, frames, frameOffset, transitions) => {
  const width = doc.internal.pageSize.getWidth()
  const height = doc.internal.pageSize.getHeight()
  doc.setFillColor(...brand.paper)
  doc.rect(0, 0, width, 24, 'F')
  setText(doc, 8, brand.rose, 'bold')
  doc.text('FRAME PLATES', 14, 10)
  setText(doc, 14, brand.ink, 'bold')
  doc.text('Graphic reference', 14, 19)

  frames.forEach((frame, localIndex) => {
    const index = frameOffset + localIndex
    const top = 34 + localIndex * 78
    const transitionBefore = transitions[index - 1]
    setText(doc, 7, brand.muted, 'bold')
    doc.text(`FRAME ${String(index + 1).padStart(2, '0')}`, 14, top)
    setText(doc, 13, brand.ink, 'bold')
    doc.text(truncate(frame.codeLabel, 34), 14, top + 9)
    setText(doc, 7.5, brand.muted)
    doc.text(`TIME ${frame.timePrompt || '—'} · ${frame.durationBeats} BEATS`, 14, top + 16)
    doc.text(truncate(frame.lyricCue || 'No short cue', 46), 14, top + 23)
    if (transitionBefore?.hasWarning) {
      setText(doc, 7, [180, 83, 9], 'bold')
      doc.text(`WARNING: page jump ${transitionBefore.maxJump} / ${transitionBefore.affectedSeats.length} seats`, 14, top + 31)
    }
    drawGridThumbnail(doc, project, frame, 95, top - 5, width - 110, 62)
  })
  addPageNumber(doc, `${project.name} · Frame reference`)
  doc.setDrawColor(...brand.line)
  doc.line(14, height - 14, width - 14, height - 14)
}

export async function exportMasterPlaybookPDF(project, options = {}) {
  const blindMode = Boolean(options.blindMode)
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4', compress: true })
  const transitions = getAllTransitions(
    project.frames,
    project.palette,
    Number(project.settings.maxPageJump) || 2,
    project.columns,
    project.zoneLabel,
  )

  drawMasterCover(doc, project, blindMode)
  for (let index = 0; index < project.frames.length; index += 12) {
    doc.addPage('a4', 'landscape')
    drawTimelinePage(doc, project, transitions, index, blindMode)
  }

  if (!blindMode) {
    for (let index = 0; index < project.frames.length; index += 2) {
      doc.addPage('a4', 'landscape')
      drawFramePage(doc, project, project.frames.slice(index, index + 2), index, transitions)
      options.onProgress?.(Math.round(((index + 2) / project.frames.length) * 100))
    }
  } else {
    options.onProgress?.(100)
  }

  doc.setProperties({
    title: `${project.name} Master Playbook`,
    subject: blindMode ? 'Blind staff card stunt timeline' : 'Card stunt master graphic playbook',
    author: 'Card Stunt Studio',
    creator: 'Card Stunt Studio',
  })
  const suffix = blindMode ? 'blind-staff-playbook' : 'master-playbook'
  doc.save(`${cleanFilename(project.name)}-${suffix}.pdf`)
  return { pages: doc.getNumberOfPages(), frames: project.frames.length }
}

export function exportProjectJSON(project) {
  const blob = new Blob([JSON.stringify({
    format: 'card-stunt-studio/v1',
    exportedAt: new Date().toISOString(),
    project: { ...project, id: null, ownerId: null },
  }, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = `${cleanFilename(project.name)}-backup.json`
  anchor.click()
  URL.revokeObjectURL(url)
}
