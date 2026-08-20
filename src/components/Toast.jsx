import { CheckCircle2, CircleAlert, Info, X } from 'lucide-react'

const icons = {
  success: CheckCircle2,
  error: CircleAlert,
  info: Info,
}

export default function Toast({ toast, onClose }) {
  if (!toast) return null
  const Icon = icons[toast.type] ?? Info
  return (
    <div className="fixed bottom-5 right-5 z-[80] max-w-sm animate-toast-in" role="status" aria-live="polite">
      <div className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
        <Icon
          className={toast.type === 'error' ? 'text-rose-500' : toast.type === 'success' ? 'text-emerald-500' : 'text-sky-500'}
          size={20}
          aria-hidden="true"
        />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-slate-900 dark:text-white">{toast.title}</p>
          {toast.message && <p className="mt-1 text-xs leading-5 text-slate-500 dark:text-slate-400">{toast.message}</p>}
        </div>
        <button type="button" className="icon-button -m-1" onClick={onClose} aria-label="ปิดข้อความ">
          <X size={16} />
        </button>
      </div>
    </div>
  )
}
