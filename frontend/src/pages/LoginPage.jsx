import { useState } from 'react'
import { api, saveToken } from '../lib/api.js'
import { Spinner } from '../components/ui.jsx'
import { useTranslation } from 'react-i18next'
import { Trans } from 'react-i18next'

export function LoginPage({ onLogin, onGotoRegister, onGotoForgot }) {
  const { t } = useTranslation()
  const [email, setEmail]       = useState('')
  const [password, setPassword] = useState('')
  const [error, setError]       = useState('')
  const [loading, setLoading]   = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    setLoading(true); setError('')
    try {
      const r = await api.auth.login(email, password)
      saveToken(r.data.token)
      onLogin(r.data.user)
    } catch (err) { setError(err.message) }
    finally { setLoading(false) }
  }

  return (
    <AuthLayout title={t('auth.welcome')} sub={t('auth.login_sub')}>
      <form onSubmit={submit} style={{ display:'flex', flexDirection:'column', gap:'14px' }}>
        <AuthInput label="Email" type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@company.com" autoFocus autoComplete="email"/>
        <AuthInput label={t('auth.password')} type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="••••••••" autoComplete="current-password"/>
        {error && <AuthError>{error}</AuthError>}
        <AuthButton loading={loading}>{t('auth.login')}</AuthButton>
      </form>
      <AuthFooter>
        <button onClick={onGotoForgot} style={LINK}>{t('auth.forgot_password')}</button>
        <span style={{ color:'var(--text-dim)' }}>·</span>
        <button onClick={onGotoRegister} style={LINK}>{t('auth.create_account')}</button>
      </AuthFooter>
      <AuthHint/>
    </AuthLayout>
  )
}

export function RegisterPage({ onGotoLogin }) {
  const { t } = useTranslation()
  const [form, setForm]   = useState({ email:'', password:'', name:'' })
  const [error, setError] = useState('')
  const [done, setDone]   = useState(false)
  const [loading, setLoading] = useState(false)
  const set = (k,v) => setForm(f=>({...f,[k]:v}))

  const submit = async (e) => {
    e.preventDefault()
    if (form.password.length < 8) return setError(t('auth.password_min'))
    setLoading(true); setError('')
    try {
      await api.auth.register(form.name, form.email, form.password)
      setDone(true)
    } catch(err) { setError(err.message) }
    finally { setLoading(false) }
  }

  if (done) return (
    <AuthLayout title={t('auth.check_email')} sub={t('auth.email_sent')}>
      <div style={{ background:'var(--green-bg)', border:'1px solid rgba(34,197,94,.25)', borderRadius:'var(--r-lg)', padding:'16px', fontSize:'13px', color:'#4ade80', lineHeight:1.6, marginBottom:'16px' }}>
        <Trans i18nKey="auth.email_sent_detail" values={{ email: form.email }} components={{ 1: <strong /> }} /><br/>
        {t('auth.email_sent_link')}<br/>
        <span style={{ color:'var(--text-muted)', fontSize:'12px' }}>{t('auth.email_sent_spam')}</span>
      </div>
      <AuthFooter><button onClick={onGotoLogin} style={LINK}>{t('auth.back_to_login')}</button></AuthFooter>
    </AuthLayout>
  )

  return (
    <AuthLayout title={t('auth.register_title')} sub={t('auth.register_sub')}>
      <form onSubmit={submit} style={{ display:'flex', flexDirection:'column', gap:'14px' }}>
        <AuthInput label={t('auth.name')} value={form.name} onChange={e=>set('name',e.target.value)} placeholder={t('auth.name_placeholder')} autoFocus/>
        <AuthInput label="Email" type="email" value={form.email} onChange={e=>set('email',e.target.value)} placeholder="you@company.com"/>
        <AuthInput label={t('auth.password')} type="password" value={form.password} onChange={e=>set('password',e.target.value)} placeholder={t('auth.password_placeholder')}/>
        {error && <AuthError>{error}</AuthError>}
        <AuthButton loading={loading}>{t('auth.register')}</AuthButton>
      </form>
      <AuthFooter><button onClick={onGotoLogin} style={LINK}>{t('auth.have_account')}</button></AuthFooter>
    </AuthLayout>
  )
}

export function ForgotPasswordPage({ onGotoLogin }) {
  const { t } = useTranslation()
  const [email, setEmail] = useState('')
  const [done, setDone]   = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const submit = async (e) => {
    e.preventDefault(); setLoading(true); setError('')
    try { await api.auth.forgotPassword(email); setDone(true) }
    catch(err) { setError(err.message) }
    finally { setLoading(false) }
  }

  if (done) return (
    <AuthLayout title={t('auth.link_sent')} sub={t('auth.link_sent_sub')}>
      <div style={{ background:'var(--blue-bg)', border:'1px solid rgba(56,189,248,.25)', borderRadius:'var(--r-lg)', padding:'16px', fontSize:'13px', color:'#7dd3fc', lineHeight:1.6, marginBottom:'16px' }}>
        {t('auth.link_sent_detail')}
      </div>
      <AuthFooter><button onClick={onGotoLogin} style={LINK}>{t('auth.back_to_login')}</button></AuthFooter>
    </AuthLayout>
  )

  return (
    <AuthLayout title={t('auth.reset_title')} sub={t('auth.reset_sub')}>
      <form onSubmit={submit} style={{ display:'flex', flexDirection:'column', gap:'14px' }}>
        <AuthInput label="Email" type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@company.com" autoFocus/>
        {error && <AuthError>{error}</AuthError>}
        <AuthButton loading={loading}>{t('auth.send_link')}</AuthButton>
      </form>
      <AuthFooter><button onClick={onGotoLogin} style={LINK}>{t('auth.back_to_login')}</button></AuthFooter>
    </AuthLayout>
  )
}

export function ResetPasswordPage({ token, onSuccess }) {
  const { t } = useTranslation()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm]   = useState('')
  const [error, setError]       = useState('')
  const [done, setDone]         = useState(false)
  const [loading, setLoading]   = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    if (password !== confirm) return setError(t('auth.passwords_mismatch'))
    if (password.length < 8)  return setError(t('auth.password_min'))
    setLoading(true); setError('')
    try { await api.auth.resetPassword(token, password); setDone(true) }
    catch(err) { setError(err.message) }
    finally { setLoading(false) }
  }

  if (done) return (
    <AuthLayout title={t('auth.password_changed')} sub={t('auth.password_changed_sub')}>
      <button onClick={onSuccess} style={{ width:'100%', padding:'11px', background:'var(--accent)', border:'none', borderRadius:'var(--r-lg)', color:'#fff', fontWeight:600, cursor:'pointer', fontSize:'14px', fontFamily:'var(--font-ui)' }}>
        {t('auth.login')}
      </button>
    </AuthLayout>
  )

  return (
    <AuthLayout title={t('auth.new_password')} sub={t('auth.new_password_sub')}>
      <form onSubmit={submit} style={{ display:'flex', flexDirection:'column', gap:'14px' }}>
        <AuthInput label={t('auth.new_password_label')} type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder={t('auth.password_placeholder')} autoFocus/>
        <AuthInput label={t('auth.confirm_password')} type="password" value={confirm} onChange={e=>setConfirm(e.target.value)} placeholder="••••••••"/>
        {error && <AuthError>{error}</AuthError>}
        <AuthButton loading={loading}>{t('auth.save_password')}</AuthButton>
      </form>
    </AuthLayout>
  )
}

export function VerifyEmailPage({ status, onDone }) {
  const { t } = useTranslation()
  return (
    <AuthLayout title={status==='ok'?t('auth.email_verified'):t('auth.email_verify_error')} sub="">
      <div style={{ textAlign:'center', padding:'8px 0 20px' }}>
        <div style={{ fontSize:'48px', marginBottom:'12px' }}>{status==='ok'?'✅':'⚠️'}</div>
        <div style={{ fontSize:'14px', color:'var(--text-muted)', lineHeight:1.6 }}>
          {status==='ok' ? t('auth.account_activated') : t('auth.link_invalid')}
        </div>
      </div>
      {onDone && (
        <button type="button" onClick={onDone} style={{ width:'100%', padding:'11px', background:'var(--accent)', border:'none', borderRadius:'var(--r-lg)', color:'#fff', fontWeight:600, cursor:'pointer', fontSize:'14px', fontFamily:'var(--font-ui)' }}>
          {status==='ok'?t('auth.login'):t('auth.go_main')}
        </button>
      )}
    </AuthLayout>
  )
}

/* ── Shared auth UI pieces ──────────────────────────────────────────── */
function AuthLayout({ title, sub, children }) {
  return (
    <div style={{ height:'100vh', display:'flex', alignItems:'center', justifyContent:'center', background:'var(--bg)', padding:'24px' }}>
      <div style={{ width:'100%', maxWidth:'380px' }}>
        <div style={{ textAlign:'center', marginBottom:'36px' }}>
          <div style={{ display:'inline-flex', width:'48px', height:'48px', borderRadius:'12px', background:'var(--accent)', alignItems:'center', justifyContent:'center', marginBottom:'14px' }}>
            <span style={{ fontFamily:'var(--font-mono)', fontWeight:700, color:'#fff', fontSize:'14px' }}>PO</span>
          </div>
          <div style={{ fontSize:'22px', fontWeight:700, color:'var(--text)', letterSpacing:'-.4px' }}>{title}</div>
          {sub && <div style={{ fontSize:'13px', color:'var(--text-muted)', marginTop:'5px' }}>{sub}</div>}
        </div>
        <div style={{ background:'var(--surface)', border:'1px solid var(--border)', borderRadius:'var(--r-2xl)', padding:'24px' }}>
          {children}
        </div>
      </div>
    </div>
  )
}

function AuthInput({ label, ...props }) {
  return (
    <div>
      <label style={{ fontSize:'11px', fontWeight:600, textTransform:'uppercase', letterSpacing:'0.07em', color:'var(--text-muted)', display:'block', marginBottom:'6px' }}>{label}</label>
      <input style={{ width:'100%', background:'var(--surface2)', border:'1px solid var(--border)', borderRadius:'var(--r-md)', color:'var(--text)', fontFamily:'var(--font-ui)', fontSize:'14px', padding:'10px 12px', outline:'none', transition:'border-color .15s' }}
        onFocus={e=>e.target.style.borderColor='var(--accent)'}
        onBlur={e=>e.target.style.borderColor='var(--border)'} {...props}/>
    </div>
  )
}

function AuthButton({ loading, children }) {
  return (
    <button type="submit" disabled={loading} style={{ padding:'11px', background:'var(--accent)', border:'none', borderRadius:'var(--r-lg)', color:'#fff', fontWeight:600, cursor:loading?'not-allowed':'pointer', fontSize:'14px', fontFamily:'var(--font-ui)', display:'flex', alignItems:'center', justifyContent:'center', gap:'8px', opacity:loading?.7:1, transition:'all .15s', marginTop:'4px' }}>
      {loading ? <><Spinner size="sm"/> Загрузка...</> : children}
    </button>
  )
}

function AuthError({ children }) {
  return (
    <div style={{ background:'var(--red-bg)', border:'1px solid rgba(239,68,68,.25)', borderRadius:'var(--r-md)', padding:'10px 12px', fontSize:'13px', color:'#f87171', display:'flex', gap:'8px' }}>
      <span>⚠</span>{children}
    </div>
  )
}

function AuthFooter({ children }) {
  return <div style={{ display:'flex', justifyContent:'center', gap:'10px', marginTop:'16px', fontSize:'12px', color:'var(--text-muted)' }}>{children}</div>
}

function AuthHint() {
  const { t } = useTranslation()
  const DEMO_ACCOUNTS = [
    { email:'admin@portfolio-os.local',    pw:'admin123',   role:t('auth.demo_admin'),              color:'var(--red)',          desc:t('auth.full_access') },
    { email:'portfolio@portfolio-os.local', pw:'portfolio1', role:t('auth.demo_portfolio'),  color:'var(--accent-hover)', desc:t('auth.products_releases') },
    { email:'product@portfolio-os.local',   pw:'product1',  role:t('auth.demo_product'),  color:'var(--green)',        desc:t('auth.tasks_approvals') },
    { email:'creator@portfolio-os.local',   pw:'creator1',  role:t('auth.demo_creator'),    color:'var(--yellow)',       desc:t('auth.create_tasks') },
    { email:'viewer@portfolio-os.local',    pw:'viewer123',  role:t('auth.demo_viewer'),        color:'var(--text-muted)',   desc:t('auth.view_only') },
  ]
  return (
    <div style={{ background:'var(--surface2)', border:'1px solid var(--border-subtle)', borderRadius:'var(--r-lg)', padding:'12px', fontSize:'11px', color:'var(--text-dim)', marginTop:'16px' }}>
      <div style={{ marginBottom:'8px', fontSize:'10px', textTransform:'uppercase', letterSpacing:'0.08em', fontWeight:600 }}>{t('auth.demo_accounts')}</div>
      <div style={{ display:'flex', flexDirection:'column', gap:'6px' }}>
        {DEMO_ACCOUNTS.map(a => (
          <div key={a.email} style={{ display:'flex', alignItems:'baseline', gap:'6px', lineHeight:1.4 }}>
            <span style={{ color:a.color, fontWeight:600, fontSize:'10px', minWidth:'120px', flexShrink:0 }}>{a.role}</span>
            <span style={{ fontFamily:'var(--font-mono)', fontSize:'10px', flex:1, minWidth:0 }}>
              {a.email} / <span style={{ color:a.color }}>{a.pw}</span>
            </span>
          </div>
        ))}
      </div>
      <div style={{ marginTop:'8px', paddingTop:'8px', borderTop:'1px solid var(--border-subtle)', fontSize:'10px', color:'var(--text-dim)', lineHeight:1.5 }}>
        <strong>{t('auth.demo_viewer')}</strong>{t('auth.viewer_desc')}
        <strong> {t('auth.hint_creator')}</strong>{t('auth.creator_desc')}
        <strong> {t('auth.hint_owner')}</strong>{t('auth.owner_desc')}
      </div>
    </div>
  )
}

const LINK = { background:'none', border:'none', cursor:'pointer', color:'var(--accent-hover)', fontSize:'12px', fontFamily:'var(--font-ui)', textDecoration:'underline', textUnderlineOffset:'3px' }
