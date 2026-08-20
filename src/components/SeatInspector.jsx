import { Armchair, Clock3, Hash, MapPin } from 'lucide-react'
import { useProject } from '../context/projectContext'
import { getSeatSequence, seatLabel } from '../lib/gridUtils'

export default function SeatInspector({ compact = false }) {
  const { project, selectedCell, setSelectedCell } = useProject()
  const blocked = new Set(project.gridLayout.voidCells)
  const seat = seatLabel(selectedCell, project.columns, project.zoneLabel)
  const sequence = getSeatSequence(project, selectedCell)

  const setCoordinate = (row, column) => {
    const boundedRow = Math.max(0, Math.min(project.rows - 1, row))
    const boundedColumn = Math.max(0, Math.min(project.columns - 1, column))
    setSelectedCell(boundedRow * project.columns + boundedColumn)
  }

  const currentRow = Math.floor(selectedCell / project.columns)
  const currentColumn = selectedCell % project.columns

  return (
    <section className={compact ? '' : 'panel h-full'} aria-label="ข้อมูลประจำที่นั่ง">
      <div className={compact ? '' : 'panel-header'}>
        <div>
          <p className="eyebrow">Seat command</p>
          <h2 className="panel-title mt-1">ข้อมูลประจำที่นั่ง</h2>
        </div>
        <span className="status-pill"><Armchair size={13} /> {sequence.length} codes</span>
      </div>

      <div className={compact ? 'mt-4' : 'p-5'}>
        <div className="grid grid-cols-2 gap-3">
          <label className="mini-field">
            แถว
            <select
              value={currentRow}
              onChange={(event) => setCoordinate(Number(event.target.value), currentColumn)}
            >
              {Array.from({ length: project.rows }, (_, row) => (
                <option key={row} value={row}>Row {String(row + 1).padStart(2, '0')}</option>
              ))}
            </select>
          </label>
          <label className="mini-field">
            ที่นั่ง
            <select
              value={currentColumn}
              onChange={(event) => setCoordinate(currentRow, Number(event.target.value))}
            >
              {Array.from({ length: project.columns }, (_, column) => (
                <option key={column} value={column}>Seat {String(column + 1).padStart(2, '0')}</option>
              ))}
            </select>
          </label>
        </div>

        <div className="mt-4 rounded-2xl bg-slate-950 p-4 text-white dark:bg-black/35">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">Identifier</p>
              <p className="mt-1 text-lg font-semibold">Zone {seat.zone}</p>
            </div>
            <MapPin size={20} className="text-rose-300" />
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
            <div className="rounded-xl bg-white/5 px-3 py-2.5"><span className="text-slate-500">ROW</span><strong className="float-right">{seat.row}</strong></div>
            <div className="rounded-xl bg-white/5 px-3 py-2.5"><span className="text-slate-500">SEAT</span><strong className="float-right">{seat.seat}</strong></div>
          </div>
        </div>

        {blocked.has(selectedCell) ? (
          <div className="notice-warning mt-4">ตำแหน่งนี้เป็นทางเดิน/ที่นั่งที่ปิดใช้งาน</div>
        ) : (
          <div className="mt-4 max-h-[360px] space-y-2 overflow-auto pr-1">
            {sequence.map((item, index) => (
              <div key={item.frameId} className="flex items-center gap-3 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-[11px] font-bold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  {index + 1}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">{item.codeLabel}</p>
                    {item.timePrompt && <span className="inline-flex items-center gap-1 text-[10px] text-slate-400"><Clock3 size={10} />{item.timePrompt}</span>}
                  </div>
                  <p className="mt-0.5 truncate text-[11px] text-slate-500">{item.cue || '— ไม่มีคิวข้อความ —'}</p>
                </div>
                <div className="text-right">
                  {item.color ? (
                    <>
                      <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1 text-[10px] font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                        <Hash size={10} />{item.color.code}
                      </span>
                      <p className="mt-1 text-[9px] font-semibold uppercase tracking-wide text-slate-400">Page {item.color.page}</p>
                    </>
                  ) : (
                    <span className="text-[10px] font-semibold text-slate-400">REST</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
