import { useEffect, useState } from 'react'
import { ArrowRight, Grid3X3, KeyRound, LoaderCircle, LockKeyhole, Mail, ShieldCheck, Sparkles } from 'lucide-react'
import { isSignupEnabled, isSupabaseConfigured, supabase } from '../supabaseClient'

const initialForm = { email: '', password: '' }

export default function AuthGate({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(isSupabaseConfigured)
  const [submitting, setSubmitting] = useState(false)
  const [mode, setMode] = useState('signin')
  const [form, setForm] = useState(initialForm)
  const [notice, setNotice] = useState(null)

  useEffect(() => {
    if (!supabase) return undefined
    let active = true

    supabase.auth.getUser().then(({ data, error }) => {
      if (!active) return
      if (error) setNotice({ type: 'error', text: error.message })
      setUser(data?.user ?? null)
      setLoading(false)
    })

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (active) setUser(session?.user ?? null)
    })

    return () => {
      active = false
      listener.subscription.unsubscribe()
    }
  }, [])

  const submit = async (event) => {
    event.preventDefault()
    if (!supabase) return
    setNotice(null)
    setSubmitting(true)
    try {
      if (mode === 'signup') {
        if (form.password.length < 10) throw new Error('รหัสผ่านควรมีอย่างน้อย 10 ตัวอักษร')
        const { data, error } = await supabase.auth.signUp({
          email: form.email.trim(),
          password: form.password,
          options: { emailRedirectTo: window.location.origin },
        })
        if (error) throw error
        if (!data.session) {
          setNotice({ type: 'success', text: 'สร้างบัญชีแล้ว กรุณายืนยันอีเมลก่อนเข้าสู่ระบบ' })
          setMode('signin')
          setForm((current) => ({ ...current, password: '' }))
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: form.email.trim(),
          password: form.password,
        })
        if (error) throw error
      }
    } catch (error) {
      setNotice({ type: 'error', text: error.message || 'เข้าสู่ระบบไม่สำเร็จ' })
    } finally {
      setSubmitting(false)
    }
  }

  const signOut = async () => {
    if (!supabase) return
    const { error } = await supabase.auth.signOut()
    if (error) throw error
  }

  if (!isSupabaseConfigured) {
    return (
      <main className="auth-shell">
        <section className="auth-card max-w-xl">
          <div className="brand-mark"><Grid3X3 size={22} /></div>
          <p className="eyebrow mt-6">Configuration required</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950 dark:text-white">เชื่อม Supabase ก่อนเริ่มงาน</h1>
          <p className="mt-3 text-sm leading-6 text-slate-600 dark:text-slate-400">
            เพิ่ม <code>VITE_SUPABASE_URL</code> และ <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> ใน environment variables แล้ว build ใหม่
          </p>
        </section>
      </main>
    )
  }

  if (loading) {
    return (
      <main className="auth-shell">
        <div className="flex items-center gap-3 text-sm font-medium text-slate-600 dark:text-slate-300">
          <LoaderCircle className="animate-spin text-rose-500" /> กำลังตรวจสอบเซสชัน…
        </div>
      </main>
    )
  }

  if (user) return children({ user, signOut })

  return (
    <main className="auth-shell">
      <div className="auth-layout">
        <section className="hidden overflow-hidden rounded-[2rem] bg-slate-950 p-10 text-white shadow-2xl lg:block">
          <div className="flex h-full flex-col">
            <div className="brand-mark bg-white/10 text-white"><Grid3X3 size={22} /></div>
            <div className="my-auto">
              <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-slate-300">
                <Sparkles size={14} className="text-rose-300" /> Pre-production command center
              </div>
              <h1 className="max-w-lg text-5xl font-semibold leading-[1.05] tracking-[-0.04em]">
                Turn every seat into one precise move.
              </h1>
              <p className="mt-5 max-w-md text-sm leading-7 text-slate-400">
                ออกแบบโค้ดแปรอักษร ซิงก์คิว ตรวจการพลิกหน้า และสร้างเอกสารแจกที่นั่งจากพื้นที่ทำงานเดียว
              </p>
            </div>
            <div className="grid grid-cols-3 gap-3">
              {[
                [Grid3X3, 'Pixel grid'],
                [ShieldCheck, 'RLS secured'],
                [LockKeyhole, 'Blind view'],
              ].map(([Icon, label]) => (
                <div key={label} className="rounded-2xl border border-white/10 bg-white/5 p-4">
                  <Icon size={17} className="mb-3 text-rose-300" />
                  <p className="text-xs text-slate-300">{label}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="auth-card">
          <div className="flex items-center justify-between">
            <div className="brand-mark"><Grid3X3 size={22} /></div>
            <span className="status-pill"><span className="status-dot" /> Private workspace</span>
          </div>
          <div className="mt-10">
            <p className="eyebrow">Card Stunt Studio</p>
            <h2 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950 dark:text-white">
              {mode === 'signup' ? 'สร้างบัญชีทีมแรก' : 'เข้าสู่ระบบทีมเทคนิค'}
            </h2>
            <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
              ใช้อีเมลที่ได้รับอนุญาตให้เข้าถึงแผนงานเท่านั้น
            </p>
          </div>

          <form className="mt-8 space-y-5" onSubmit={submit}>
            <label className="field-label" htmlFor="auth-email">
              อีเมล
              <span className="field-wrap mt-2">
                <Mail size={17} aria-hidden="true" />
                <input
                  id="auth-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={form.email}
                  onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))}
                  placeholder="team@example.com"
                />
              </span>
            </label>
            <label className="field-label" htmlFor="auth-password">
              รหัสผ่าน
              <span className="field-wrap mt-2">
                <KeyRound size={17} aria-hidden="true" />
                <input
                  id="auth-password"
                  type="password"
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  minLength={mode === 'signup' ? 10 : 6}
                  required
                  value={form.password}
                  onChange={(event) => setForm((current) => ({ ...current, password: event.target.value }))}
                  placeholder="••••••••••"
                />
              </span>
            </label>

            {notice && (
              <div className={notice.type === 'error' ? 'notice-error' : 'notice-success'} role="alert">
                {notice.text}
              </div>
            )}

            <button type="submit" className="primary-button w-full justify-center" disabled={submitting}>
              {submitting ? <LoaderCircle size={17} className="animate-spin" /> : <ArrowRight size={17} />}
              {mode === 'signup' ? 'สร้างบัญชี' : 'เข้าสู่ระบบ'}
            </button>
          </form>

          {isSignupEnabled && (
            <button
              type="button"
              className="mt-6 w-full text-center text-xs font-medium text-slate-500 hover:text-rose-500 dark:text-slate-400"
              onClick={() => {
                setMode((current) => (current === 'signin' ? 'signup' : 'signin'))
                setNotice(null)
              }}
            >
              {mode === 'signup' ? 'มีบัญชีแล้ว — เข้าสู่ระบบ' : 'ยังไม่มีบัญชี — สร้างบัญชีทีมแรก'}
            </button>
          )}
        </section>
      </div>
    </main>
  )
}
