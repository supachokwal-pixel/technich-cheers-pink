import { Eye, EyeOff, LockKeyhole } from 'lucide-react'

export default function BlindModeToggle({ enabled, onChange, forced = false }) {
  return (
    <button
      type="button"
      className={enabled ? 'blind-toggle blind-toggle-active' : 'blind-toggle'}
      onClick={() => !forced && onChange(!enabled)}
      disabled={forced}
      aria-pressed={enabled}
      title={forced ? 'Staff role is locked to Blind Mode' : 'ซ่อนภาพรวมและแสดงเฉพาะรหัสประจำที่นั่ง'}
    >
      {forced ? <LockKeyhole size={15} /> : enabled ? <EyeOff size={15} /> : <Eye size={15} />}
      <span className="hidden sm:inline">Blind</span>
      <span className={enabled ? 'toggle-dot translate-x-4' : 'toggle-dot'} />
    </button>
  )
}
