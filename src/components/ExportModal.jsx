import { useState } from 'react'
import { BookOpen, Download, FileJson, FileStack, LoaderCircle, LockKeyhole, X } from 'lucide-react'
import { useProject } from '../context/projectContext'
import { exportIndividualSeatPDF, exportMasterPlaybookPDF, exportProjectJSON } from '../lib/ExportPDF'

export default function ExportModal({ blindMode, onClose, onToast }) {
  const { project } = useProject()
  const [paperSize, setPaperSize] = useState(project.settings.paperSize ?? 'a6')
  const [running, setRunning] = useState(null)
  const [progress, setProgress] = useState(0)

  const run = async (type) => {
    setRunning(type)
    setProgress(0)
    try {
      let result
      if (type === 'seat') {
        result = await exportIndividualSeatPDF(project, { paperSize, onProgress: setProgress })
        onToast({ type: 'success', title: 'สร้าง PDF ที่นั่งแล้ว', message: `${result.seats} ที่นั่ง · ${paperSize.toUpperCase()}` })
      } else if (type === 'master') {
        result = await exportMasterPlaybookPDF(project, { blindMode, onProgress: setProgress })
        onToast({ type: 'success', title: 'สร้าง Master Playbook แล้ว', message: `${result.pages} หน้า · ${result.frames} เฟรม` })
      } else {
        exportProjectJSON(project)
        onToast({ type: 'success', title: 'ดาวน์โหลดไฟล์สำรองแล้ว', message: 'ไฟล์ JSON เก็บข้อมูลโครงงานฉบับพกพาไว้ครบถ้วน' })
      }
    } catch (error) {
      onToast({ type: 'error', title: 'ส่งออกไม่สำเร็จ', message: error.message })
    } finally {
      setRunning(null)
      setProgress(0)
    }
  }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && !running && onClose()}>
      <section className="modal-card max-w-3xl" role="dialog" aria-modal="true" aria-labelledby="export-title">
        <header className="modal-header">
          <div>
            <p className="eyebrow">Print production</p>
            <h2 id="export-title" className="mt-1 text-xl font-semibold text-slate-950 dark:text-white">Export center</h2>
          </div>
          <button type="button" className="icon-button" onClick={onClose} disabled={Boolean(running)} aria-label="ปิด">
            <X size={18} />
          </button>
        </header>

        <div className="grid gap-4 p-6 md:grid-cols-2">
          <article className="export-card">
            <div className="export-icon"><FileStack size={20} /></div>
            <h3 className="mt-4 text-sm font-semibold text-slate-900 dark:text-white">Individual seat slips</h3>
            <p className="mt-2 text-xs leading-5 text-slate-500">หนึ่งหน้าต่อหนึ่งคน พร้อม Zone / Row / Seat และลำดับสีทุก Code</p>
            <label className="mini-field mt-5">
              Paper size
              <select value={paperSize} onChange={(event) => setPaperSize(event.target.value)} disabled={Boolean(running)}>
                <option value="a6">A6 · Compact</option>
                <option value="a5">A5 · Large type</option>
              </select>
            </label>
            <button type="button" className="primary-button mt-5 w-full justify-center" onClick={() => run('seat')} disabled={Boolean(running)}>
              {running === 'seat' ? <LoaderCircle size={16} className="animate-spin" /> : <Download size={16} />}
              Generate seat PDF
            </button>
          </article>

          <article className="export-card">
            <div className="export-icon"><BookOpen size={20} /></div>
            <div className="mt-4 flex items-center gap-2">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Master playbook</h3>
              {blindMode && <span className="status-pill"><LockKeyhole size={12} /> Blind</span>}
            </div>
            <p className="mt-2 text-xs leading-5 text-slate-500">
              {blindMode
                ? 'ฉบับ Staff จะแสดง Timeline และรหัสเท่านั้น โดยไม่ใส่ภาพกริด'
                : 'ฉบับทีมออกแบบ พร้อม Timeline, คิว, คำเตือน และภาพย่อกริดทุกเฟรม'}
            </p>
            <div className="mt-5 rounded-xl bg-slate-50 p-3 text-[10px] leading-5 text-slate-500 dark:bg-slate-950/50">
              A4 landscape · {project.frames.length} frames · {project.bpm} BPM
            </div>
            <button type="button" className="secondary-button mt-5 w-full justify-center" onClick={() => run('master')} disabled={Boolean(running)}>
              {running === 'master' ? <LoaderCircle size={16} className="animate-spin" /> : <Download size={16} />}
              Generate playbook
            </button>
          </article>
        </div>

        <div className="mx-6 mb-6 flex flex-col gap-4 rounded-2xl border border-slate-200 p-4 dark:border-slate-800 sm:flex-row sm:items-center">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"><FileJson size={18} /></div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-slate-900 dark:text-white">Portable project backup</p>
            <p className="mt-1 text-[10px] text-slate-500">บันทึกกริด พาเลต เฟรม และคิวทั้งหมดเป็น JSON</p>
          </div>
          <button type="button" className="tool-button justify-center" onClick={() => run('json')} disabled={Boolean(running)}>
            <Download size={14} /> JSON backup
          </button>
        </div>

        {running && (
          <div className="border-t border-slate-200 px-6 py-4 dark:border-slate-800">
            <div className="flex items-center justify-between text-[10px] font-semibold text-slate-500">
              <span>กำลังจัดหน้าเอกสาร…</span><span>{progress}%</span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <div className="h-full rounded-full bg-rose-500 transition-[width]" style={{ width: `${Math.max(progress, 4)}%` }} />
            </div>
          </div>
        )}
      </section>
    </div>
  )
}
