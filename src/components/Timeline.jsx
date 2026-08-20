import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Clock3,
  Copy,
  GripVertical,
  ListMusic,
  Pause,
  Play,
  Plus,
  SkipBack,
  Trash2,
} from 'lucide-react'
import { useProject } from '../context/projectContext'
import { getAllTransitions } from '../lib/gridUtils'
import FrameThumbnail from './FrameThumbnail'

export default function Timeline({ blindMode }) {
  const {
    project,
    activeFrame,
    activeFrameId,
    canEdit,
    setActiveFrameId,
    updateFrame,
    updateProject,
    addFrame,
    duplicateFrame,
    deleteFrame,
    reorderFrame,
  } = useProject()
  const [isPlaying, setIsPlaying] = useState(false)
  const [playbackIndex, setPlaybackIndex] = useState(0)
  const [progress, setProgress] = useState(0)
  const [dragIndex, setDragIndex] = useState(null)
  const startedAtRef = useRef(0)

  const transitions = useMemo(() => getAllTransitions(
    project.frames,
    project.palette,
    Number(project.settings.maxPageJump) || 2,
    project.columns,
    project.zoneLabel,
  ), [project.columns, project.frames, project.palette, project.settings.maxPageJump, project.zoneLabel])
  const warnings = transitions.filter((transition) => transition.hasWarning)

  useEffect(() => {
    if (!isPlaying) return undefined
    const frame = project.frames[playbackIndex]
    if (!frame) return undefined
    startedAtRef.current = performance.now()
    const duration = Math.max(250, (Number(frame.durationBeats) || 4) * (60000 / project.bpm))
    const interval = window.setInterval(() => {
      setProgress(Math.min(1, (performance.now() - startedAtRef.current) / duration))
    }, 50)
    const timeout = window.setTimeout(() => {
      if (playbackIndex >= project.frames.length - 1) {
        setIsPlaying(false)
        setProgress(1)
      } else {
        const nextIndex = playbackIndex + 1
        setPlaybackIndex(nextIndex)
        setActiveFrameId(project.frames[nextIndex].id)
        setProgress(0)
      }
    }, duration)
    return () => {
      window.clearInterval(interval)
      window.clearTimeout(timeout)
    }
  }, [isPlaying, playbackIndex, project.bpm, project.frames, setActiveFrameId])

  const startPlayback = () => {
    const currentIndex = Math.max(0, project.frames.findIndex((frame) => frame.id === activeFrameId))
    setPlaybackIndex(currentIndex)
    setActiveFrameId(project.frames[currentIndex].id)
    setProgress(0)
    setIsPlaying(true)
  }

  const resetPlayback = () => {
    setIsPlaying(false)
    setPlaybackIndex(0)
    setProgress(0)
    setActiveFrameId(project.frames[0].id)
  }

  const dropFrame = (targetIndex) => {
    if (dragIndex !== null) reorderFrame(dragIndex, targetIndex)
    setDragIndex(null)
  }

  return (
    <section className="panel overflow-hidden">
      <div className="panel-header flex-wrap gap-4">
        <div>
          <p className="eyebrow">Timeline & cue sync</p>
          <div className="mt-1 flex items-center gap-2">
            <h2 className="panel-title">Frame sequence</h2>
            <span className="status-pill"><ListMusic size={13} /> {project.frames.length} frames</span>
            {warnings.length > 0 && (
              <span className="status-pill border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-300">
                <AlertTriangle size={13} /> {warnings.length} warnings
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
            BPM
            <input
              className="w-14 bg-transparent text-right font-bold outline-none"
              type="number"
              min="30"
              max="300"
              value={project.bpm}
              disabled={!canEdit}
              onChange={(event) => updateProject({ bpm: Math.max(30, Math.min(300, Number(event.target.value) || 120)) })}
            />
          </label>
          <button type="button" className="tool-button" onClick={resetPlayback} aria-label="กลับไปเฟรมแรก">
            <SkipBack size={15} />
          </button>
          <button
            type="button"
            className={isPlaying ? 'primary-button bg-amber-500 hover:bg-amber-400' : 'primary-button'}
            onClick={() => (isPlaying ? setIsPlaying(false) : startPlayback())}
          >
            {isPlaying ? <Pause size={15} /> : <Play size={15} />}
            {isPlaying ? 'Pause' : 'Preview'}
          </button>
          <button type="button" className="secondary-button" onClick={addFrame} disabled={!canEdit}>
            <Plus size={15} /> Add frame
          </button>
        </div>
      </div>

      <div className="border-b border-slate-200 bg-slate-50/80 px-5 py-4 dark:border-slate-800 dark:bg-slate-950/30">
        <div className="mb-2 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-400">
          <span>{isPlaying ? `Playing ${project.frames[playbackIndex]?.codeLabel}` : 'Preview stopped'}</span>
          <span>{Math.round(progress * 100)}%</span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
          <div className="h-full rounded-full bg-rose-500 transition-[width] duration-75" style={{ width: `${progress * 100}%` }} />
        </div>
      </div>

      <div className="grid xl:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0 border-b border-slate-200 p-5 dark:border-slate-800 xl:border-b-0 xl:border-r">
          <div className="timeline-scroll">
            {project.frames.map((frame, index) => {
              const transition = transitions[index]
              const isActive = frame.id === activeFrameId
              return (
                <div key={frame.id} className="flex shrink-0 items-center">
                  <article
                    className={isActive ? 'frame-card frame-card-active' : 'frame-card'}
                    draggable={canEdit}
                    onDragStart={() => setDragIndex(index)}
                    onDragOver={(event) => event.preventDefault()}
                    onDrop={() => dropFrame(index)}
                  >
                    <button type="button" className="block text-left" onClick={() => setActiveFrameId(frame.id)}>
                      <div className="mb-3 flex items-center justify-between">
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          <GripVertical size={12} /> Frame {String(index + 1).padStart(2, '0')}
                        </span>
                        {frame.timePrompt && <span className="text-[9px] font-semibold text-rose-500">{frame.timePrompt}</span>}
                      </div>
                      <FrameThumbnail
                        frame={frame}
                        rows={project.rows}
                        columns={project.columns}
                        palette={project.palette}
                        voidCells={project.gridLayout.voidCells}
                        blindMode={blindMode}
                      />
                      <h3 className="mt-3 truncate text-sm font-semibold text-slate-900 dark:text-white">{frame.codeLabel}</h3>
                      <p className="mt-1 h-8 overflow-hidden text-[10px] leading-4 text-slate-500">
                        {frame.lyricCue || 'Add a short cue…'}
                      </p>
                    </button>
                  </article>
                  {index < project.frames.length - 1 && (
                    <div className="mx-2 flex w-12 shrink-0 flex-col items-center gap-1">
                      <span className={transition?.hasWarning ? 'h-px w-full bg-amber-400' : 'h-px w-full bg-slate-300 dark:bg-slate-700'} />
                      {transition?.hasWarning && (
                        <span className="rounded-md bg-amber-100 px-1.5 py-0.5 text-[8px] font-bold text-amber-700 dark:bg-amber-500/10 dark:text-amber-300">
                          +{transition.maxJump}P
                        </span>
                      )}
                    </div>
                  )}
                </div>
              )
            })}
          </div>

          {warnings.length > 0 && (
            <div className="notice-warning mt-5">
              <AlertTriangle size={16} className="shrink-0" />
              <div>
                <strong>พบการพลิกหน้าที่เสี่ยง {warnings.length} ช่วง</strong>
                <p className="mt-1 text-[11px] leading-5">
                  สูงสุด {Math.max(...warnings.map((item) => item.maxJump))} หน้า · กระทบ {warnings.reduce((sum, item) => sum + item.affectedSeats.length, 0)} ตำแหน่ง
                </p>
              </div>
            </div>
          )}
        </div>

        <aside className="p-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="eyebrow">Active frame</p>
              <h3 className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">Cue details</h3>
            </div>
            <div className="flex gap-1">
              <button type="button" className="icon-button" disabled={!canEdit || activeFrame.position === 0} onClick={() => reorderFrame(activeFrame.position, activeFrame.position - 1)} aria-label="เลื่อนเฟรมขึ้น">
                <ArrowUp size={14} />
              </button>
              <button type="button" className="icon-button" disabled={!canEdit || activeFrame.position === project.frames.length - 1} onClick={() => reorderFrame(activeFrame.position, activeFrame.position + 1)} aria-label="เลื่อนเฟรมลง">
                <ArrowDown size={14} />
              </button>
              <button type="button" className="icon-button" disabled={!canEdit} onClick={() => duplicateFrame(activeFrame.id)} aria-label="ทำสำเนาเฟรม">
                <Copy size={14} />
              </button>
              <button type="button" className="icon-button text-rose-500" disabled={!canEdit || project.frames.length <= 1} onClick={() => deleteFrame(activeFrame.id)} aria-label="ลบเฟรม">
                <Trash2 size={14} />
              </button>
            </div>
          </div>

          <div className="mt-5 space-y-4">
            <label className="mini-field">
              Code label
              <input
                value={activeFrame.codeLabel}
                maxLength={80}
                disabled={!canEdit}
                onChange={(event) => updateFrame(activeFrame.id, { codeLabel: event.target.value })}
              />
            </label>
            <label className="mini-field">
              Short lyric / action cue
              <input
                value={activeFrame.lyricCue}
                maxLength={200}
                disabled={!canEdit}
                placeholder="เช่น GO / เปลี่ยนสี / จังหวะกลอง"
                onChange={(event) => updateFrame(activeFrame.id, { lyricCue: event.target.value })}
              />
              <span className="mt-1 block text-[9px] font-normal text-slate-400">ใช้ข้อความสั้นที่จำเป็นต่อการคิวเท่านั้น</span>
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="mini-field">
                <span className="inline-flex items-center gap-1"><Clock3 size={11} /> Time</span>
                <input
                  value={activeFrame.timePrompt}
                  maxLength={80}
                  disabled={!canEdit}
                  placeholder="00:08"
                  onChange={(event) => updateFrame(activeFrame.id, { timePrompt: event.target.value })}
                />
              </label>
              <label className="mini-field">
                Duration (beats)
                <input
                  type="number"
                  min="0.5"
                  max="128"
                  step="0.5"
                  value={activeFrame.durationBeats}
                  disabled={!canEdit}
                  onChange={(event) => updateFrame(activeFrame.id, { durationBeats: Number(event.target.value) || 4 })}
                />
              </label>
            </div>
            <label className="mini-field">
              Staff note
              <textarea
                rows="4"
                value={activeFrame.notes}
                maxLength={1000}
                disabled={!canEdit}
                placeholder="คำสั่งเทคนิค การนับจังหวะ หรือข้อควรระวัง…"
                onChange={(event) => updateFrame(activeFrame.id, { notes: event.target.value })}
              />
            </label>
          </div>
        </aside>
      </div>
    </section>
  )
}
