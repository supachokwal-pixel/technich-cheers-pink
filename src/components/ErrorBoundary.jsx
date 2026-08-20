import { Component } from 'react'
import { AlertTriangle, RefreshCw } from 'lucide-react'

export class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { error: null }
  }

  static getDerivedStateFromError(error) {
    return { error }
  }

  componentDidCatch(error, info) {
    console.error('Card Stunt Studio crashed', error, info)
  }

  render() {
    if (!this.state.error) return this.props.children
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-950 p-6 text-slate-100">
        <section className="w-full max-w-lg rounded-3xl border border-rose-500/30 bg-slate-900 p-8 shadow-2xl">
          <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-300">
            <AlertTriangle aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-semibold">เกิดข้อผิดพลาดที่ไม่คาดคิด</h1>
          <p className="mt-2 text-sm leading-6 text-slate-400">
            ข้อมูลร่างยังอาจอยู่ในเบราว์เซอร์ ลองโหลดหน้าใหม่ก่อนดำเนินการต่อ
          </p>
          <pre className="mt-5 max-h-32 overflow-auto rounded-xl bg-slate-950 p-3 text-xs text-rose-200">
            {this.state.error.message}
          </pre>
          <button
            type="button"
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-rose-500 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-400"
            onClick={() => window.location.reload()}
          >
            <RefreshCw size={16} aria-hidden="true" /> โหลดหน้าใหม่
          </button>
        </section>
      </main>
    )
  }
}
