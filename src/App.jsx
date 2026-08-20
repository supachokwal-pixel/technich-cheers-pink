import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react'
import { AlertTriangle, Armchair, Blocks, Frame, LoaderCircle, ShieldCheck, Sparkles } from 'lucide-react'
import GridEditor from './components/GridEditor'
import Navbar from './components/Navbar'
import SeatInspector from './components/SeatInspector'
import Timeline from './components/Timeline'
import Toast from './components/Toast'
import { useProject } from './context/projectContext'
import { useTheme } from './hooks/useTheme'
import { getAllTransitions, getProjectStats } from './lib/gridUtils'
import { listProjects, loadProject, saveProject } from './lib/projectService'

const ExportModal = lazy(() => import('./components/ExportModal'))
const ProjectSettingsModal = lazy(() => import('./components/ProjectSettingsModal'))

export default function App({ user, signOut }) {
  const {
    project,
    role,
    canEdit,
    isDirty,
    loadSnapshot,
    newProject,
    markSaved,
  } = useProject()
  const { theme, toggleTheme } = useTheme()
  const [projects, setProjects] = useState([])
  const [initialLoading, setInitialLoading] = useState(true)
  const [loadingProject, setLoadingProject] = useState(false)
  const [saving, setSaving] = useState(false)
  const [blindPreference, setBlindPreference] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [exportOpen, setExportOpen] = useState(false)
  const [toast, setToast] = useState(null)

  const forcedBlind = role === 'staff'
  const blindMode = forcedBlind || blindPreference
  const stats = useMemo(() => getProjectStats(project), [project])
  const warningCount = useMemo(() => getAllTransitions(
    project.frames,
    project.palette,
    Number(project.settings.maxPageJump) || 2,
    project.columns,
    project.zoneLabel,
  ).filter((transition) => transition.hasWarning).length, [project])

  const showToast = useCallback((nextToast) => {
    setToast(nextToast)
    window.setTimeout(() => setToast((current) => current === nextToast ? null : current), 4500)
  }, [])

  const refreshProjects = useCallback(async () => {
    const data = await listProjects()
    setProjects(data)
    return data
  }, [])

  const loadById = useCallback(async (projectId) => {
    setLoadingProject(true)
    try {
      const loaded = await loadProject(projectId, user.id)
      loadSnapshot(loaded.project, loaded.role)
      setBlindPreference(false)
    } catch (error) {
      showToast({ type: 'error', title: 'โหลดโปรเจกต์ไม่สำเร็จ', message: error.message })
    } finally {
      setLoadingProject(false)
    }
  }, [loadSnapshot, showToast, user.id])

  const openProject = useCallback(async (projectId, { skipConfirm = false } = {}) => {
    if (!skipConfirm && isDirty && !window.confirm('มีการแก้ไขที่ยังไม่บันทึก ต้องการสลับโปรเจกต์หรือไม่?')) return
    await loadById(projectId)
  }, [isDirty, loadById])

  useEffect(() => {
    let active = true
    listProjects()
      .then(async (data) => {
        if (!active) return
        setProjects(data)
        if (data.length > 0) {
          await loadById(data[0].id)
        } else {
          const draft = localStorage.getItem(`card-stunt-draft:${user.id}`)
          if (draft) {
            try {
              const parsed = JSON.parse(draft)
              if (parsed?.frames?.length && window.confirm('พบแบบร่างในเครื่อง ต้องการกู้คืนหรือไม่?')) {
                loadSnapshot({ ...parsed, id: null, ownerId: null }, 'owner')
              }
            } catch {
              localStorage.removeItem(`card-stunt-draft:${user.id}`)
            }
          }
        }
      })
      .catch((error) => active && showToast({ type: 'error', title: 'เชื่อมฐานข้อมูลไม่สำเร็จ', message: error.message }))
      .finally(() => active && setInitialLoading(false))
    return () => { active = false }
  }, [loadById, loadSnapshot, showToast, user.id])

  useEffect(() => {
    if (!canEdit || initialLoading) return undefined
    const timeout = window.setTimeout(() => {
      localStorage.setItem(`card-stunt-draft:${user.id}`, JSON.stringify(project))
    }, 650)
    return () => window.clearTimeout(timeout)
  }, [canEdit, initialLoading, project, user.id])

  useEffect(() => {
    const preventClose = (event) => {
      if (!isDirty) return
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', preventClose)
    return () => window.removeEventListener('beforeunload', preventClose)
  }, [isDirty])

  const handleSave = useCallback(async () => {
    if (!canEdit || saving) return
    setSaving(true)
    try {
      const projectId = await saveProject(project)
      markSaved(projectId)
      await refreshProjects()
      localStorage.removeItem(`card-stunt-draft:${user.id}`)
      showToast({ type: 'success', title: 'บันทึกขึ้น Supabase แล้ว', message: 'กริด พาเลต เฟรม และคิวถูกบันทึกครบถ้วน' })
    } catch (error) {
      showToast({ type: 'error', title: 'บันทึกไม่สำเร็จ', message: error.message })
    } finally {
      setSaving(false)
    }
  }, [canEdit, markSaved, project, refreshProjects, saving, showToast, user.id])

  useEffect(() => {
    const shortcut = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
        event.preventDefault()
        handleSave()
      }
    }
    window.addEventListener('keydown', shortcut)
    return () => window.removeEventListener('keydown', shortcut)
  }, [handleSave])

  const handleNew = () => {
    if (isDirty && !window.confirm('ละทิ้งการแก้ไขที่ยังไม่บันทึกและสร้างโปรเจกต์ใหม่หรือไม่?')) return
    newProject()
    setBlindPreference(false)
  }

  const handleSignOut = async () => {
    if (isDirty && !window.confirm('มีการแก้ไขที่ยังไม่บันทึก ต้องการออกจากระบบหรือไม่?')) return
    try {
      await signOut()
    } catch (error) {
      showToast({ type: 'error', title: 'ออกจากระบบไม่สำเร็จ', message: error.message })
    }
  }

  if (initialLoading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="flex items-center gap-3 text-sm font-medium text-slate-500 dark:text-slate-300">
          <LoaderCircle className="animate-spin text-rose-500" /> กำลังโหลดพื้นที่ทำงาน…
        </div>
      </main>
    )
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <Navbar
        user={user}
        projects={projects}
        currentProjectId={project.id}
        role={role}
        isDirty={isDirty}
        saving={saving}
        loadingProject={loadingProject}
        theme={theme}
        blindMode={blindMode}
        forcedBlind={forcedBlind}
        onBlindModeChange={setBlindPreference}
        onThemeToggle={toggleTheme}
        onLoad={openProject}
        onNew={handleNew}
        onSave={handleSave}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenExport={() => setExportOpen(true)}
        onSignOut={handleSignOut}
      />

      <main className="mx-auto w-full max-w-[1680px] px-4 pb-12 pt-5 sm:px-6 lg:px-8">
        <section className="dashboard-hero">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="status-pill border-white/10 bg-white/5 text-slate-300"><Sparkles size={12} className="text-rose-300" /> Live workspace</span>
              {isDirty && <span className="status-pill border-amber-400/20 bg-amber-400/10 text-amber-300">Unsaved changes</span>}
              {forcedBlind && <span className="status-pill border-rose-400/20 bg-rose-400/10 text-rose-200"><ShieldCheck size={12} /> Staff-safe view</span>}
            </div>
            <p className="mt-6 text-[10px] font-semibold uppercase tracking-[0.22em] text-slate-500">Zone {project.zoneLabel} · Technical pre-production</p>
            <h1 className="mt-2 max-w-3xl truncate text-3xl font-semibold tracking-[-0.035em] text-white sm:text-4xl">{project.name}</h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-400">
              {blindMode
                ? 'มุมมองป้องกันแบบ: ตรวจเฉพาะรหัสประจำที่นั่งและเอกสารสำหรับหน้างาน'
                : 'วางภาพทุกเฟรม ซิงก์คิว ตรวจระยะพลิกหน้า และสร้างชุดพิมพ์สำหรับผู้แสดง'}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              [Armchair, 'Active seats', stats.seatCount],
              [Frame, 'Frames', stats.frames],
              [Blocks, 'Plate colors', project.palette.length],
              [AlertTriangle, 'Risk points', warningCount],
            ].map(([Icon, label, value]) => (
              <div key={label} className="hero-metric">
                <Icon size={15} className={label === 'Risk points' && value > 0 ? 'text-amber-300' : 'text-rose-300'} />
                <strong>{value}</strong>
                <span>{label}</span>
              </div>
            ))}
          </div>
        </section>

        {forcedBlind && (
          <div className="notice-info mt-5">
            <ShieldCheck size={16} className="shrink-0" /> Staff role ถูกล็อกเป็น Blind Mode: ซ่อนภาพรวม ปิดเครื่องมือแก้ไข และส่งออก Master แบบไม่มีภาพกริด
          </div>
        )}

        <div className={`mt-5 grid gap-5 ${blindMode ? '' : '2xl:grid-cols-[minmax(0,1fr)_320px]'}`}>
          <GridEditor blindMode={blindMode} theme={theme} />
          {!blindMode && <SeatInspector />}
        </div>

        <div className="mt-5">
          <Timeline blindMode={blindMode} />
        </div>
      </main>

      <Suspense fallback={null}>
        {settingsOpen && <ProjectSettingsModal onClose={() => setSettingsOpen(false)} onToast={showToast} />}
        {exportOpen && <ExportModal blindMode={blindMode} onClose={() => setExportOpen(false)} onToast={showToast} />}
      </Suspense>
      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  )
}
