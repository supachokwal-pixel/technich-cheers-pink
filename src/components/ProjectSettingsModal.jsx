import { useEffect, useState } from 'react'
import { KeyRound, LoaderCircle, Palette, Plus, Settings2, Trash2, UserRoundCog, X } from 'lucide-react'
import { useProject } from '../context/projectContext'
import { createId } from '../lib/gridUtils'
import { grantProjectAccess, listProjectAccess, revokeProjectAccess } from '../lib/projectService'

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export default function ProjectSettingsModal({ onClose, onToast }) {
  const { project, role, canEdit, updateProject, resizeProject, setPalette } = useProject()
  const [tab, setTab] = useState('project')
  const [form, setForm] = useState({
    name: project.name,
    zoneLabel: project.zoneLabel,
    rows: project.rows,
    columns: project.columns,
    bpm: project.bpm,
    maxPageJump: project.settings.maxPageJump ?? 2,
    paperSize: project.settings.paperSize ?? 'a6',
  })
  const [palette, setPaletteDraft] = useState(() => project.palette.map((color) => ({ ...color })))
  const [members, setMembers] = useState([])
  const [memberForm, setMemberForm] = useState({ userId: '', role: 'staff' })
  const [memberLoading, setMemberLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (tab !== 'access' || role !== 'owner' || !project.id) return
    let active = true
    listProjectAccess(project.id)
      .then((data) => active && setMembers(data))
      .catch((loadError) => active && setError(loadError.message))
      .finally(() => active && setMemberLoading(false))
    return () => { active = false }
  }, [project.id, role, tab])

  const updateColor = (index, patch) => {
    setPaletteDraft((current) => current.map((color, colorIndex) => colorIndex === index ? { ...color, ...patch } : color))
  }

  const addColor = () => {
    if (palette.length >= 12) return
    const nextPage = Math.max(0, ...palette.map((color) => Number(color.page) || 0)) + 1
    setPaletteDraft((current) => [...current, {
      id: createId(),
      name: `Plate ${nextPage}`,
      code: `P${nextPage}`,
      hex: '#94a3b8',
      page: nextPage,
    }])
  }

  const save = () => {
    setError('')
    const rows = Number(form.rows)
    const columns = Number(form.columns)
    if (!form.name.trim()) return setError('กรุณาตั้งชื่อโปรเจกต์')
    if (rows < 1 || rows > 80 || columns < 1 || columns > 120) return setError('ขนาดกริดต้องอยู่ในช่วง 1–80 แถว และ 1–120 คอลัมน์')
    if (palette.length < 1) return setError('พาเลตต้องมีอย่างน้อย 1 สี')
    if (palette.some((color) => !/^#[0-9a-f]{6}$/i.test(color.hex))) return setError('รหัสสีต้องเป็น HEX 6 หลัก เช่น #ec4899')
    if (new Set(palette.map((color) => color.code.toUpperCase())).size !== palette.length) return setError('Color code ต้องไม่ซ้ำกัน')
    if (new Set(palette.map((color) => Number(color.page))).size !== palette.length) return setError('หมายเลขหน้าใน Plate book ต้องไม่ซ้ำกัน')

    if (rows !== project.rows || columns !== project.columns) resizeProject(rows, columns)
    updateProject({
      name: form.name.trim(),
      zoneLabel: form.zoneLabel.trim() || 'A',
      bpm: Math.max(30, Math.min(300, Number(form.bpm) || 120)),
      settings: {
        ...project.settings,
        maxPageJump: Math.max(1, Math.min(20, Number(form.maxPageJump) || 2)),
        paperSize: form.paperSize,
      },
    })
    setPalette(palette.map((color) => ({
      ...color,
      name: color.name.trim() || color.code,
      code: color.code.trim().toUpperCase().slice(0, 4),
      page: Number(color.page),
    })).sort((a, b) => a.page - b.page))
    onToast({ type: 'success', title: 'อัปเดตการตั้งค่าแล้ว', message: 'กด Save เพื่อบันทึกขึ้นฐานข้อมูล' })
    onClose()
  }

  const addMember = async () => {
    setError('')
    if (!uuidPattern.test(memberForm.userId)) return setError('User ID ต้องเป็น UUID จาก Supabase Auth')
    setMemberLoading(true)
    try {
      await grantProjectAccess(project.id, memberForm.userId, memberForm.role)
      setMembers(await listProjectAccess(project.id))
      setMemberForm({ userId: '', role: 'staff' })
      onToast({ type: 'success', title: 'เพิ่มสิทธิ์แล้ว', message: `กำหนดบทบาท ${memberForm.role} สำเร็จ` })
    } catch (memberError) {
      setError(memberError.message)
    } finally {
      setMemberLoading(false)
    }
  }

  const removeMember = async (userId) => {
    setMemberLoading(true)
    try {
      await revokeProjectAccess(project.id, userId)
      setMembers((current) => current.filter((member) => member.user_id !== userId))
    } catch (memberError) {
      setError(memberError.message)
    } finally {
      setMemberLoading(false)
    }
  }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="modal-card max-w-4xl" role="dialog" aria-modal="true" aria-labelledby="settings-title">
        <header className="modal-header">
          <div>
            <p className="eyebrow">Project control</p>
            <h2 id="settings-title" className="mt-1 text-xl font-semibold text-slate-950 dark:text-white">Project settings</h2>
          </div>
          <button type="button" className="icon-button" onClick={onClose} aria-label="ปิด"><X size={18} /></button>
        </header>

        <div className="flex gap-2 border-b border-slate-200 px-6 dark:border-slate-800" role="tablist">
          {[
            ['project', Settings2, 'Project'],
            ['palette', Palette, 'Plate palette'],
            ['access', UserRoundCog, 'Access'],
          ].map(([id, Icon, label]) => (
            <button key={id} type="button" className={tab === id ? 'modal-tab modal-tab-active' : 'modal-tab'} onClick={() => { setTab(id); setError('') }}>
              <Icon size={14} /> {label}
            </button>
          ))}
        </div>

        <div className="max-h-[65vh] overflow-auto p-6">
          {tab === 'project' && (
            <div className="grid gap-5 md:grid-cols-2">
              <label className="mini-field md:col-span-2">Project name<input value={form.name} maxLength={120} disabled={!canEdit} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} /></label>
              <label className="mini-field">Zone label<input value={form.zoneLabel} maxLength={24} disabled={!canEdit} onChange={(event) => setForm((current) => ({ ...current, zoneLabel: event.target.value }))} /></label>
              <label className="mini-field">Song speed (BPM)<input type="number" min="30" max="300" value={form.bpm} disabled={!canEdit} onChange={(event) => setForm((current) => ({ ...current, bpm: event.target.value }))} /></label>
              <label className="mini-field">Rows<input type="number" min="1" max="80" value={form.rows} disabled={!canEdit} onChange={(event) => setForm((current) => ({ ...current, rows: event.target.value }))} /></label>
              <label className="mini-field">Columns<input type="number" min="1" max="120" value={form.columns} disabled={!canEdit} onChange={(event) => setForm((current) => ({ ...current, columns: event.target.value }))} /></label>
              <label className="mini-field">Max safe page jump<input type="number" min="1" max="20" value={form.maxPageJump} disabled={!canEdit} onChange={(event) => setForm((current) => ({ ...current, maxPageJump: event.target.value }))} /></label>
              <label className="mini-field">Default slip size<select value={form.paperSize} disabled={!canEdit} onChange={(event) => setForm((current) => ({ ...current, paperSize: event.target.value }))}><option value="a6">A6</option><option value="a5">A5</option></select></label>
              <div className="notice-info md:col-span-2">การลดขนาดกริดจะตัดข้อมูลที่อยู่นอกขอบใหม่ กรุณาตรวจทุกเฟรมก่อนบันทึก</div>
            </div>
          )}

          {tab === 'palette' && (
            <div>
              <div className="mb-5 flex items-center justify-between gap-3">
                <div><h3 className="text-sm font-semibold text-slate-900 dark:text-white">Locked physical plate palette</h3><p className="mt-1 text-[11px] text-slate-500">เครื่องมือวาดจะเลือกได้เฉพาะสีในรายการนี้</p></div>
                <button type="button" className="secondary-button" onClick={addColor} disabled={!canEdit || palette.length >= 12}><Plus size={14} /> Add plate</button>
              </div>
              <div className="space-y-3">
                {palette.map((color, index) => (
                  <div key={color.id} className="grid items-end gap-3 rounded-2xl border border-slate-200 p-4 dark:border-slate-800 sm:grid-cols-[52px_1fr_90px_90px_80px_36px]">
                    <label className="mini-field">Color<input className="h-10 p-1" type="color" value={color.hex} disabled={!canEdit} onChange={(event) => updateColor(index, { hex: event.target.value })} /></label>
                    <label className="mini-field">Name<input value={color.name} maxLength={40} disabled={!canEdit} onChange={(event) => updateColor(index, { name: event.target.value })} /></label>
                    <label className="mini-field">Code<input value={color.code} maxLength={4} disabled={!canEdit} onChange={(event) => updateColor(index, { code: event.target.value.toUpperCase() })} /></label>
                    <label className="mini-field">Hex<input value={color.hex} maxLength={7} disabled={!canEdit} onChange={(event) => updateColor(index, { hex: event.target.value })} /></label>
                    <label className="mini-field">Page<input type="number" min="1" max="99" value={color.page} disabled={!canEdit} onChange={(event) => updateColor(index, { page: event.target.value })} /></label>
                    <button type="button" className="icon-button text-rose-500" disabled={!canEdit || palette.length <= 1} onClick={() => setPaletteDraft((current) => current.filter((_, colorIndex) => colorIndex !== index))} aria-label={`ลบ ${color.name}`}><Trash2 size={15} /></button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'access' && (
            <div>
              {role !== 'owner' ? (
                <div className="notice-warning">เฉพาะเจ้าของโปรเจกต์เท่านั้นที่จัดการสมาชิกได้</div>
              ) : !project.id ? (
                <div className="notice-info">บันทึกโปรเจกต์ครั้งแรกก่อนเพิ่มสมาชิก</div>
              ) : (
                <>
                  <div className="rounded-2xl border border-slate-200 p-4 dark:border-slate-800">
                    <div className="mb-4 flex items-center gap-2"><KeyRound size={16} className="text-rose-500" /><h3 className="text-sm font-semibold text-slate-900 dark:text-white">Grant project access</h3></div>
                    <div className="grid gap-3 sm:grid-cols-[1fr_140px_auto]">
                      <label className="mini-field">Supabase User ID<input value={memberForm.userId} placeholder="00000000-0000-…" onChange={(event) => setMemberForm((current) => ({ ...current, userId: event.target.value.trim() }))} /></label>
                      <label className="mini-field">Role<select value={memberForm.role} onChange={(event) => setMemberForm((current) => ({ ...current, role: event.target.value }))}><option value="staff">Staff · blind/read</option><option value="designer">Designer · edit</option></select></label>
                      <button type="button" className="primary-button self-end justify-center" onClick={addMember} disabled={memberLoading}>{memberLoading ? <LoaderCircle size={15} className="animate-spin" /> : <Plus size={15} />} Add</button>
                    </div>
                  </div>
                  <div className="mt-4 space-y-2">
                    {members.length === 0 && !memberLoading && <p className="py-8 text-center text-xs text-slate-400">ยังไม่มีสมาชิกเพิ่มเติม</p>}
                    {members.map((member) => (
                      <div key={member.user_id} className="flex items-center gap-3 rounded-xl border border-slate-200 px-4 py-3 dark:border-slate-800">
                        <div className="min-w-0 flex-1"><p className="truncate font-mono text-[11px] text-slate-700 dark:text-slate-300">{member.user_id}</p><p className="mt-1 text-[9px] uppercase tracking-wider text-slate-400">{member.role}</p></div>
                        <button type="button" className="icon-button text-rose-500" disabled={memberLoading} onClick={() => removeMember(member.user_id)} aria-label="ถอนสิทธิ์"><Trash2 size={14} /></button>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}

          {error && <div className="notice-error mt-5">{error}</div>}
        </div>

        <footer className="flex justify-end gap-2 border-t border-slate-200 px-6 py-4 dark:border-slate-800">
          <button type="button" className="secondary-button" onClick={onClose}>Cancel</button>
          {tab !== 'access' && <button type="button" className="primary-button" onClick={save} disabled={!canEdit}>Apply settings</button>}
        </footer>
      </section>
    </div>
  )
}
