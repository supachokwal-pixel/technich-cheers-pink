import {
  Cloud,
  Download,
  Grid3X3,
  LoaderCircle,
  LogOut,
  Moon,
  Plus,
  Save,
  Settings2,
  Sun,
} from 'lucide-react'
import BlindModeToggle from './BlindModeToggle'

export default function Navbar({
  user,
  projects,
  currentProjectId,
  role,
  isDirty,
  saving,
  loadingProject,
  theme,
  blindMode,
  forcedBlind,
  onBlindModeChange,
  onThemeToggle,
  onLoad,
  onNew,
  onSave,
  onOpenSettings,
  onOpenExport,
  onSignOut,
}) {
  return (
    <header className="app-navbar">
      <div className="flex min-w-0 items-center gap-3">
        <div className="brand-mark h-9 w-9 rounded-xl"><Grid3X3 size={18} /></div>
        <div className="hidden min-w-0 lg:block">
          <p className="truncate text-sm font-semibold tracking-tight text-slate-950 dark:text-white">Card Stunt Studio</p>
          <div className="flex items-center gap-1.5 text-[9px] font-semibold uppercase tracking-wider text-slate-400">
            <span className="status-dot" /> Supabase live
          </div>
        </div>
      </div>

      <div className="order-3 flex w-full min-w-0 items-center gap-2 md:order-none md:w-auto md:flex-1 md:justify-center">
        <select
          className="project-select"
          value={currentProjectId ?? '__draft__'}
          onChange={(event) => event.target.value !== '__draft__' && onLoad(event.target.value)}
          disabled={loadingProject}
          aria-label="เลือกโปรเจกต์"
        >
          {!currentProjectId && <option value="__draft__">Unsaved draft</option>}
          {projects.map((project) => (
            <option key={project.id} value={project.id}>{project.name} · Zone {project.zoneLabel}</option>
          ))}
        </select>
        <button type="button" className="icon-button shrink-0" onClick={onNew} title="โปรเจกต์ใหม่" aria-label="โปรเจกต์ใหม่">
          <Plus size={16} />
        </button>
        <span className={`hidden rounded-lg px-2 py-1 text-[9px] font-bold uppercase tracking-wider lg:inline ${
          role === 'owner'
            ? 'bg-violet-50 text-violet-600 dark:bg-violet-500/10 dark:text-violet-300'
            : role === 'designer'
              ? 'bg-sky-50 text-sky-600 dark:bg-sky-500/10 dark:text-sky-300'
              : 'bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300'
        }`}>{role}</span>
      </div>

      <div className="ml-auto flex items-center gap-1.5">
        <BlindModeToggle enabled={blindMode} onChange={onBlindModeChange} forced={forcedBlind} />
        <button type="button" className="icon-button" onClick={onThemeToggle} aria-label={theme === 'dark' ? 'ใช้ธีมสว่าง' : 'ใช้ธีมมืด'}>
          {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
        </button>
        <button type="button" className="icon-button" onClick={onOpenSettings} aria-label="ตั้งค่าโปรเจกต์">
          <Settings2 size={16} />
        </button>
        <button type="button" className="secondary-button" onClick={onOpenExport} aria-label="เปิดศูนย์ส่งออก">
          <Download size={15} /> <span className="hidden md:inline">Export</span>
        </button>
        <button type="button" className="primary-button" onClick={onSave} disabled={saving || loadingProject || role === 'staff'}>
          {saving ? <LoaderCircle size={15} className="animate-spin" /> : isDirty ? <Save size={15} /> : <Cloud size={15} />}
          <span className="hidden sm:inline">{saving ? 'Saving' : isDirty ? 'Save' : 'Saved'}</span>
        </button>
        <div className="mx-1 hidden h-7 w-px bg-slate-200 dark:bg-slate-700 lg:block" />
        <div className="hidden max-w-32 text-right lg:block">
          <p className="truncate text-[10px] font-semibold text-slate-700 dark:text-slate-200">{user.email}</p>
          <p className="text-[9px] text-slate-400">Technical team</p>
        </div>
        <button type="button" className="icon-button" onClick={onSignOut} aria-label="ออกจากระบบ" title="ออกจากระบบ">
          <LogOut size={16} />
        </button>
      </div>
    </header>
  )
}
