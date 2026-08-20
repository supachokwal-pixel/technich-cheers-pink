import { useCallback, useMemo, useState } from 'react'
import { createDefaultProject, createFrame } from '../lib/projectDefaults'
import { createId, resizeGrid, resizeVoidCells } from '../lib/gridUtils'
import { ProjectContext } from './projectContext'

const normalizeFramePositions = (frames) => frames.map((frame, index) => ({
  ...frame,
  position: index,
  codeLabel: /^Code \d+$/.test(frame.codeLabel) ? `Code ${index + 1}` : frame.codeLabel,
}))

export function ProjectProvider({ children }) {
  const [project, setProjectState] = useState(createDefaultProject)
  const [activeFrameId, setActiveFrameId] = useState(() => project.frames[0].id)
  const [selectedCell, setSelectedCell] = useState(0)
  const [role, setRole] = useState('owner')
  const [isDirty, setIsDirty] = useState(false)

  const canEdit = role === 'owner' || role === 'designer'
  const activeFrame = project.frames.find((frame) => frame.id === activeFrameId) ?? project.frames[0]

  const commit = useCallback((updater) => {
    setProjectState((current) => (typeof updater === 'function' ? updater(current) : updater))
    setIsDirty(true)
  }, [])

  const loadSnapshot = useCallback((snapshot, nextRole = 'owner') => {
    const safeFrames = snapshot.frames?.length
      ? normalizeFramePositions(snapshot.frames)
      : [createFrame(snapshot.rows, snapshot.columns, 0)]
    const next = { ...snapshot, frames: safeFrames }
    setProjectState(next)
    setActiveFrameId(safeFrames[0].id)
    setSelectedCell(0)
    setRole(nextRole)
    setIsDirty(false)
  }, [])

  const newProject = useCallback(() => {
    const next = createDefaultProject()
    setProjectState(next)
    setActiveFrameId(next.frames[0].id)
    setSelectedCell(0)
    setRole('owner')
    setIsDirty(false)
  }, [])

  const updateProject = useCallback((patch) => {
    if (!canEdit) return
    commit((current) => ({
      ...current,
      ...(typeof patch === 'function' ? patch(current) : patch),
    }))
  }, [canEdit, commit])

  const resizeProject = useCallback((rows, columns) => {
    if (!canEdit) return
    commit((current) => ({
      ...current,
      rows,
      columns,
      gridLayout: {
        ...current.gridLayout,
        voidCells: resizeVoidCells(current.gridLayout.voidCells, current.columns, rows, columns),
      },
      frames: current.frames.map((frame) => ({
        ...frame,
        gridState: resizeGrid(frame.gridState, current.rows, current.columns, rows, columns),
      })),
    }))
    setSelectedCell(0)
  }, [canEdit, commit])

  const updateFrame = useCallback((frameId, patch) => {
    if (!canEdit) return
    commit((current) => ({
      ...current,
      frames: current.frames.map((frame) => frame.id === frameId
        ? { ...frame, ...(typeof patch === 'function' ? patch(frame) : patch) }
        : frame),
    }))
  }, [canEdit, commit])

  const replaceActiveGrid = useCallback((grid) => {
    if (!activeFrame || !canEdit) return
    updateFrame(activeFrame.id, { gridState: [...grid] })
  }, [activeFrame, canEdit, updateFrame])

  const paintCells = useCallback((updates) => {
    if (!activeFrame || !canEdit || updates.length === 0) return
    updateFrame(activeFrame.id, (frame) => {
      const gridState = [...frame.gridState]
      for (const { index, value } of updates) gridState[index] = value
      return { gridState }
    })
  }, [activeFrame, canEdit, updateFrame])

  const toggleVoidCell = useCallback((index) => {
    if (!canEdit) return
    commit((current) => {
      const blocked = new Set(current.gridLayout.voidCells)
      const becomingVoid = !blocked.has(index)
      if (becomingVoid) blocked.add(index)
      else blocked.delete(index)
      return {
        ...current,
        gridLayout: { ...current.gridLayout, voidCells: [...blocked].sort((a, b) => a - b) },
        frames: becomingVoid
          ? current.frames.map((frame) => {
              const gridState = [...frame.gridState]
              gridState[index] = null
              return { ...frame, gridState }
            })
          : current.frames,
      }
    })
  }, [canEdit, commit])

  const addFrame = useCallback(() => {
    if (!canEdit) return
    const frame = createFrame(project.rows, project.columns, project.frames.length)
    commit((current) => ({ ...current, frames: [...current.frames, frame] }))
    setActiveFrameId(frame.id)
  }, [canEdit, commit, project.columns, project.frames.length, project.rows])

  const duplicateFrame = useCallback((frameId) => {
    if (!canEdit) return
    const sourceIndex = project.frames.findIndex((frame) => frame.id === frameId)
    if (sourceIndex < 0) return
    const source = project.frames[sourceIndex]
    const duplicate = {
      ...source,
      id: createId(),
      codeLabel: `Code ${sourceIndex + 2}`,
      gridState: [...source.gridState],
      lyricCue: '',
      timePrompt: '',
    }
    commit((current) => {
      const frames = [...current.frames]
      frames.splice(sourceIndex + 1, 0, duplicate)
      return { ...current, frames: normalizeFramePositions(frames) }
    })
    setActiveFrameId(duplicate.id)
  }, [canEdit, commit, project.frames])

  const deleteFrame = useCallback((frameId) => {
    if (!canEdit || project.frames.length <= 1) return
    const index = project.frames.findIndex((frame) => frame.id === frameId)
    const nextFrames = normalizeFramePositions(project.frames.filter((frame) => frame.id !== frameId))
    commit((current) => ({ ...current, frames: nextFrames }))
    setActiveFrameId(nextFrames[Math.max(0, index - 1)]?.id ?? nextFrames[0].id)
  }, [canEdit, commit, project.frames])

  const reorderFrame = useCallback((fromIndex, toIndex) => {
    if (!canEdit || fromIndex === toIndex || toIndex < 0 || toIndex >= project.frames.length) return
    commit((current) => {
      const frames = [...current.frames]
      const [moved] = frames.splice(fromIndex, 1)
      frames.splice(toIndex, 0, moved)
      return { ...current, frames: normalizeFramePositions(frames) }
    })
  }, [canEdit, commit, project.frames.length])

  const setPalette = useCallback((palette) => {
    if (!canEdit || palette.length === 0) return
    const allowed = new Set(palette.map((color) => color.id))
    commit((current) => ({
      ...current,
      palette,
      frames: current.frames.map((frame) => ({
        ...frame,
        gridState: frame.gridState.map((value) => (allowed.has(value) ? value : null)),
      })),
    }))
  }, [canEdit, commit])

  const markSaved = useCallback((projectId) => {
    setProjectState((current) => ({ ...current, id: projectId, updatedAt: new Date().toISOString() }))
    setIsDirty(false)
  }, [])

  const value = useMemo(() => ({
    project,
    activeFrame,
    activeFrameId,
    selectedCell,
    role,
    canEdit,
    isDirty,
    setActiveFrameId,
    setSelectedCell,
    setRole,
    loadSnapshot,
    newProject,
    updateProject,
    resizeProject,
    updateFrame,
    replaceActiveGrid,
    paintCells,
    toggleVoidCell,
    addFrame,
    duplicateFrame,
    deleteFrame,
    reorderFrame,
    setPalette,
    markSaved,
  }), [
    activeFrame,
    activeFrameId,
    addFrame,
    canEdit,
    deleteFrame,
    duplicateFrame,
    isDirty,
    loadSnapshot,
    markSaved,
    newProject,
    paintCells,
    project,
    reorderFrame,
    replaceActiveGrid,
    resizeProject,
    role,
    selectedCell,
    setPalette,
    toggleVoidCell,
    updateFrame,
    updateProject,
  ])

  return <ProjectContext.Provider value={value}>{children}</ProjectContext.Provider>
}
