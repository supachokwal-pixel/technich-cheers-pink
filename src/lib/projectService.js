import { isSupabaseConfigured, supabase } from '../supabaseClient'
import { normalizeGrid } from './gridUtils'

const assertConfigured = () => {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase is not configured. Add the VITE_SUPABASE_URL and publishable key.')
  }
}

const mapProjectSummary = (record) => ({
  id: record.id,
  ownerId: record.owner_id,
  name: record.name,
  zoneLabel: record.zone_label,
  rows: record.rows,
  columns: record.columns,
  bpm: record.bpm,
  updatedAt: record.updated_at,
})

const mapProject = (record, frameRecords) => ({
  ...mapProjectSummary(record),
  palette: Array.isArray(record.palette) ? record.palette : [],
  gridLayout: {
    ...(record.grid_layout ?? {}),
    voidCells: Array.isArray(record.grid_layout?.voidCells) ? record.grid_layout.voidCells : [],
  },
  settings: {
    maxPageJump: 2,
    paperSize: 'a6',
    ...(record.settings ?? {}),
  },
  frames: frameRecords.map((frame, index) => ({
    id: frame.id,
    position: index,
    codeLabel: frame.code_label,
    gridState: normalizeGrid(frame.grid_state, record.rows, record.columns),
    lyricCue: frame.lyric_cue ?? '',
    timePrompt: frame.time_prompt ?? '',
    durationBeats: Number(frame.duration_beats) || 4,
    notes: frame.notes ?? '',
  })),
  createdAt: record.created_at,
  updatedAt: record.updated_at,
})

export const listProjects = async () => {
  assertConfigured()
  const { data, error } = await supabase
    .from('projects')
    .select('id, owner_id, name, zone_label, rows, columns, bpm, updated_at')
    .order('updated_at', { ascending: false })

  if (error) throw error
  return (data ?? []).map(mapProjectSummary)
}

export const loadProject = async (projectId, userId) => {
  assertConfigured()
  const [{ data: project, error: projectError }, { data: frames, error: framesError }] = await Promise.all([
    supabase
      .from('projects')
      .select('*')
      .eq('id', projectId)
      .single(),
    supabase
      .from('stunt_frames')
      .select('*')
      .eq('project_id', projectId)
      .order('position', { ascending: true }),
  ])

  if (projectError) throw projectError
  if (framesError) throw framesError

  let role = project.owner_id === userId ? 'owner' : 'staff'
  if (role !== 'owner') {
    const { data: access, error: accessError } = await supabase
      .from('project_access')
      .select('role')
      .eq('project_id', projectId)
      .eq('user_id', userId)
      .maybeSingle()
    if (accessError) throw accessError
    role = access?.role ?? 'staff'
  }

  return { project: mapProject(project, frames ?? []), role }
}

export const saveProject = async (project) => {
  assertConfigured()
  const projectPayload = {
    id: project.id,
    name: project.name,
    zone_label: project.zoneLabel,
    rows: project.rows,
    columns: project.columns,
    bpm: project.bpm,
    palette: project.palette,
    grid_layout: project.gridLayout,
    settings: project.settings,
  }
  const framePayload = project.frames.map((frame, position) => ({
    id: frame.id,
    position,
    code_label: frame.codeLabel || `Code ${position + 1}`,
    grid_state: frame.gridState,
    lyric_cue: frame.lyricCue ?? '',
    time_prompt: frame.timePrompt ?? '',
    duration_beats: Number(frame.durationBeats) || 4,
    notes: frame.notes ?? '',
  }))

  const { data, error } = await supabase.rpc('save_project_state', {
    p_project: projectPayload,
    p_frames: framePayload,
  })
  if (error) throw error
  return data
}

export const deleteProject = async (projectId) => {
  assertConfigured()
  const { error } = await supabase.from('projects').delete().eq('id', projectId)
  if (error) throw error
}

export const listProjectAccess = async (projectId) => {
  assertConfigured()
  const { data, error } = await supabase
    .from('project_access')
    .select('project_id, user_id, role, created_at')
    .eq('project_id', projectId)
    .order('created_at', { ascending: true })
  if (error) throw error
  return data ?? []
}

export const grantProjectAccess = async (projectId, userId, role) => {
  assertConfigured()
  const { data: userData, error: userError } = await supabase.auth.getUser()
  if (userError) throw userError
  const { error } = await supabase.from('project_access').upsert({
    project_id: projectId,
    user_id: userId,
    role,
    created_by: userData.user.id,
  })
  if (error) throw error
}

export const revokeProjectAccess = async (projectId, userId) => {
  assertConfigured()
  const { error } = await supabase
    .from('project_access')
    .delete()
    .eq('project_id', projectId)
    .eq('user_id', userId)
  if (error) throw error
}
