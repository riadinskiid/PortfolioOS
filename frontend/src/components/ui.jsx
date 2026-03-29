import { useState, useEffect, useRef, useCallback } from 'react'
import { useTranslation } from 'react-i18next'

export function Badge({ children, variant = 'default' }) {
  const styles = {
    default:  { background: 'rgba(100,116,139,0.12)', color: '#94a3b8', border: '1px solid rgba(100,116,139,0.25)' },
    accent:   { background: 'var(--accent-glow)', color: 'var(--accent-hover)', border: '1px solid rgba(99,102,241,0.3)' },
    success:  { background: 'var(--green-bg)', color: '#4ade80', border: '1px solid rgba(34,197,94,0.25)' },
    warning:  { background: 'var(--yellow-bg)', color: '#fbbf24', border: '1px solid rgba(245,158,11,0.25)' },
    danger:   { background: 'var(--red-bg)', color: '#f87171', border: '1px solid rgba(239,68,68,0.25)' },
    high:     { background: 'var(--orange-bg)', color: '#fb923c', border: '1px solid rgba(249,115,22,0.25)' },
    info:     { background: 'var(--blue-bg)', color: '#7dd3fc', border: '1px solid rgba(56,189,248,0.25)' },
  }
  return (
    <span style={{
      display: 'inline-block', fontSize: '11px', fontWeight: 600,
      padding: '2px 8px', borderRadius: '4px',
      textTransform: 'uppercase', letterSpacing: '0.05em',
      ...styles[variant],
    }}>{children}</span>
  )
}

const CRIT_VARIANT = { 'very-high': 'danger', 'high': 'high', 'medium': 'warning', 'low': 'default' }
const CRIT_I18N    = { 'very-high': 'score.crit_very_high', 'high': 'score.crit_high', 'medium': 'score.crit_medium', 'low': 'score.crit_low' }
export function CritBadge({ value }) {
  const { t } = useTranslation()
  return <Badge variant={CRIT_VARIANT[value] || 'default'}>{CRIT_I18N[value] ? t(CRIT_I18N[value]) : value}</Badge>
}

export function StatusDot({ status }) {
  const colors = { backlog: 'var(--text-dim)', 'in-progress': 'var(--blue)', done: 'var(--green)', archived: 'var(--text-dim)' }
  return <span style={{ width:'7px', height:'7px', borderRadius:'50%', background: colors[status]||'var(--text-dim)', display:'inline-block', flexShrink:0, animation: status==='in-progress' ? 'pulse 1.2s ease-in-out infinite' : 'none' }} />
}

export function ScoreChip({ score, type }) {
  const isRisk = type === 'risk'
  const color = (isRisk ? score > 5 : score > 100) ? 'var(--green)' : (isRisk ? score > 2 : score > 20) ? 'var(--yellow)' : 'var(--text-muted)'
  return <span style={{ fontFamily:'var(--font-mono)', fontSize:'13px', fontWeight:700, color }}>{score > 0 ? Number(score).toFixed(2) : '—'}</span>
}

export function ScoreBar({ score, max = 100, type }) {
  const pct = Math.min((score / Math.max(max, 1)) * 100, 100)
  const isRisk = type === 'risk'
  const hi  = isRisk ? score > 5 : score > 100
  const mid = isRisk ? score > 2 : score > 20
  const color = hi ? 'var(--green)' : mid ? 'var(--yellow)' : 'var(--red)'
  return (
    <div style={{ display:'flex', alignItems:'center', gap:'10px' }}>
      <div style={{ flex:1, height:'6px', background:'var(--surface2)', borderRadius:'3px', overflow:'hidden' }}>
        <div style={{ height:'100%', width:`${pct}%`, borderRadius:'3px', background:color, transition:'width .5s cubic-bezier(.4,0,.2,1)' }} />
      </div>
      <span style={{ minWidth:'38px', textAlign:'right', fontWeight:700, fontSize:'13px', fontFamily:'var(--font-mono)', color }}>{score > 0 ? Number(score).toFixed(1) : '—'}</span>
    </div>
  )
}

export function Spinner({ size = 'md' }) {
  const sz = size === 'lg' ? 28 : 16, bw = size === 'lg' ? 3 : 2
  return <div style={{ width:sz, height:sz, border:`${bw}px solid var(--border)`, borderTopColor:'var(--accent)', borderRadius:'50%', animation:'spin .7s linear infinite', flexShrink:0 }} />
}

export function Btn({ children, onClick, variant='outline', size='md', disabled, style:s, type='button', title }) {
  const base = { display:'inline-flex', alignItems:'center', gap:'6px', borderRadius:'7px', border:'none', cursor:disabled?'not-allowed':'pointer', fontFamily:'var(--font-ui)', fontWeight:500, transition:'all .15s', whiteSpace:'nowrap', opacity:disabled?.42:1, fontSize: size==='sm'?'12px':size==='lg'?'14px':'13px', padding: size==='sm'?'5px 11px':size==='lg'?'11px 22px':size==='icon'?'7px':'8px 16px' }
  const V = { primary:{background:'var(--accent)',color:'#fff',border:'none'}, outline:{background:'transparent',border:'1px solid var(--border)',color:'var(--text-muted)'}, ghost:{background:'transparent',border:'none',color:'var(--text-muted)'}, danger:{background:'var(--red-bg)',color:'#f87171',border:'1px solid rgba(239,68,68,0.25)'}, success:{background:'var(--green-bg)',color:'#4ade80',border:'1px solid rgba(34,197,94,0.25)'} }
  const HE = { primary:e=>{e.currentTarget.style.background='var(--accent-hover)';e.currentTarget.style.boxShadow='0 0 0 3px var(--accent-glow)'}, outline:e=>{e.currentTarget.style.borderColor='var(--accent)';e.currentTarget.style.color='var(--accent-hover)';e.currentTarget.style.background='var(--accent-glow)'}, ghost:e=>{e.currentTarget.style.background='var(--surface2)';e.currentTarget.style.color='var(--text)'}, danger:e=>{e.currentTarget.style.background='rgba(239,68,68,.22)';e.currentTarget.style.borderColor='var(--red)'}, success:e=>{e.currentTarget.style.background='rgba(34,197,94,.22)';e.currentTarget.style.borderColor='var(--green)'} }
  return <button type={type} onClick={onClick} disabled={disabled} title={title} style={{...base,...V[variant],...s}} onMouseEnter={HE[variant]} onMouseLeave={e=>Object.assign(e.currentTarget.style,V[variant])} onMouseDown={e=>e.currentTarget.style.transform='translateY(1px)'} onMouseUp={e=>e.currentTarget.style.transform='none'}>{children}</button>
}

export function Input({ label, hint, error, mono, ...props }) {
  return (
    <div style={{ display:'flex', flexDirection:'column', gap:'5px' }}>
      {label && <label style={{ fontSize:'11px', fontWeight:600, textTransform:'uppercase', letterSpacing:'0.07em', color:'var(--text-muted)' }}>{label}</label>}
      <input style={{ background:'var(--surface2)', border:`1px solid ${error?'rgba(239,68,68,0.5)':'var(--border)'}`, borderRadius:'var(--r-md)', color:'var(--text)', fontFamily:mono?'var(--font-mono)':'var(--font-ui)', fontSize:mono?'12px':'13px', padding:'8px 12px', outline:'none', width:'100%', transition:'border-color .15s, box-shadow .15s' }} onFocus={e=>{e.target.style.borderColor='var(--accent)';e.target.style.boxShadow='0 0 0 3px var(--accent-glow)'}} onBlur={e=>{e.target.style.borderColor=error?'rgba(239,68,68,.5)':'var(--border)';e.target.style.boxShadow='none'}} {...props} />
      {hint&&!error&&<span style={{fontSize:'11px',color:'var(--text-muted)'}}>{hint}</span>}
      {error&&<span style={{fontSize:'11px',color:'#f87171'}}>{error}</span>}
    </div>
  )
}

export function Select({ label, hint, options=[], ...props }) {
  return (
    <div style={{ display:'flex', flexDirection:'column', gap:'5px' }}>
      {label && <label style={{ fontSize:'11px', fontWeight:600, textTransform:'uppercase', letterSpacing:'0.07em', color:'var(--text-muted)' }}>{label}</label>}
      <select style={{ background:'var(--surface2)', border:'1px solid var(--border)', borderRadius:'var(--r-md)', color:'var(--text)', fontFamily:'var(--font-ui)', fontSize:'13px', padding:'8px 32px 8px 12px', outline:'none', width:'100%', appearance:'none', cursor:'pointer', backgroundImage:`url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8' viewBox='0 0 12 8'%3E%3Cpath fill='%2364748b' d='M1 1l5 5 5-5'/%3E%3C/svg%3E")`, backgroundRepeat:'no-repeat', backgroundPosition:'right 12px center', transition:'border-color .15s, box-shadow .15s' }} onFocus={e=>{e.target.style.borderColor='var(--accent)';e.target.style.boxShadow='0 0 0 3px var(--accent-glow)'}} onBlur={e=>{e.target.style.borderColor='var(--border)';e.target.style.boxShadow='none'}} {...props}>
        {options.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      {hint&&<span style={{fontSize:'11px',color:'var(--text-muted)'}}>{hint}</span>}
    </div>
  )
}

export function Textarea({ label, hint, rows=3, ...props }) {
  return (
    <div style={{ display:'flex', flexDirection:'column', gap:'5px' }}>
      {label && <label style={{ fontSize:'11px', fontWeight:600, textTransform:'uppercase', letterSpacing:'0.07em', color:'var(--text-muted)' }}>{label}</label>}
      <textarea rows={rows} style={{ background:'var(--surface2)', border:'1px solid var(--border)', borderRadius:'var(--r-md)', color:'var(--text)', fontFamily:'var(--font-ui)', fontSize:'13px', padding:'8px 12px', outline:'none', width:'100%', resize:'vertical', minHeight:'80px', transition:'border-color .15s, box-shadow .15s' }} onFocus={e=>{e.target.style.borderColor='var(--accent)';e.target.style.boxShadow='0 0 0 3px var(--accent-glow)'}} onBlur={e=>{e.target.style.borderColor='var(--border)';e.target.style.boxShadow='none'}} {...props} />
      {hint&&<span style={{fontSize:'11px',color:'var(--text-muted)'}}>{hint}</span>}
    </div>
  )
}

export function Banner({ type='info', children }) {
  const S = { info:{bg:'rgba(56,189,248,.08)',border:'rgba(56,189,248,.22)',color:'#7dd3fc'}, warning:{bg:'rgba(245,158,11,.08)',border:'rgba(245,158,11,.22)',color:'#fbbf24'}, error:{bg:'rgba(239,68,68,.08)',border:'rgba(239,68,68,.25)',color:'#f87171'}, success:{bg:'rgba(34,197,94,.08)',border:'rgba(34,197,94,.22)',color:'#4ade80'} }
  const s = S[type]
  return <div style={{ background:s.bg, border:`1px solid ${s.border}`, borderRadius:'var(--r-lg)', padding:'12px 16px', color:s.color, fontSize:'13px', display:'flex', alignItems:'flex-start', gap:'10px' }}>{children}</div>
}

export function Modal({ open, onClose, title, subtitle, children, width=520, danger }) {
  const panelRef = useRef(null)
  const previousFocusRef = useRef(null)

  useEffect(() => {
    if (!open) return
    previousFocusRef.current = document.activeElement
    const timer = setTimeout(() => panelRef.current?.focus(), 50)
    return () => clearTimeout(timer)
  }, [open])

  useEffect(() => {
    if (!open) return
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') { onClose(); return }
      if (e.key !== 'Tab') return
      const panel = panelRef.current
      if (!panel) return
      const focusable = panel.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')
      if (!focusable.length) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (e.shiftKey) {
        if (document.activeElement === first) { e.preventDefault(); last.focus() }
      } else {
        if (document.activeElement === last) { e.preventDefault(); first.focus() }
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      previousFocusRef.current?.focus()
    }
  }, [open, onClose])

  if (!open) return null
  return (
    <div className="modal-overlay" onClick={e=>e.target===e.currentTarget&&onClose()}>
      <div
        ref={panelRef}
        className={`modal-panel${danger?' danger':''}`}
        style={{ width }}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
      >
        <div style={{ marginBottom:'16px' }}>
          <div className="modal-title">{title}</div>
          {subtitle&&<div className="modal-subtitle">{subtitle}</div>}
        </div>
        {children}
      </div>
    </div>
  )
}

export function Empty({ icon='📋', title, sub, action }) {
  return (
    <div style={{ textAlign:'center', padding:'48px 20px', color:'var(--text-muted)' }}>
      <div style={{ fontSize:'36px', marginBottom:'12px' }}>{icon}</div>
      <div style={{ fontSize:'14px', fontWeight:600, color:'var(--text)', marginBottom:'4px' }}>{title}</div>
      {sub&&<div style={{ fontSize:'13px', marginBottom:'20px' }}>{sub}</div>}
      {action}
    </div>
  )
}

let _setToasts = null
export function initToasts(setter) { _setToasts = setter }
export function toast(msg, type='success') {
  if (!_setToasts) return
  const id = Date.now()
  _setToasts(ts => [...ts, { id, msg, type }])
  setTimeout(() => _setToasts(ts => ts.filter(t => t.id !== id)), 3000)
}

export function ToastContainer({ toasts }) {
  return (
    <div className="toast-container" role="status" aria-live="polite">
      {toasts.map(t => (
        <div key={t.id} className={`toast-item ${t.type==='error'?'toast-error':'toast-success'}`}>
          <span>{t.type==='error'?'✕':'✓'}</span>{t.msg}
        </div>
      ))}
    </div>
  )
}

export function useConfirm() {
  const [state, setState] = useState(null)
  const confirm = (msg) => new Promise(resolve => setState({ msg, resolve }))
  const ConfirmDialog = () => {
    const { t } = useTranslation()
    const panelRef = useRef(null)

    useEffect(() => {
      if (!state) return
      const timer = setTimeout(() => panelRef.current?.focus(), 50)
      const handleKey = (e) => { if (e.key === 'Escape') { state.resolve(false); setState(null) } }
      document.addEventListener('keydown', handleKey)
      return () => { clearTimeout(timer); document.removeEventListener('keydown', handleKey) }
    }, [state])

    if (!state) return null
    return (
      <div className="modal-overlay" style={{ zIndex:2000 }} onClick={()=>{state.resolve(false);setState(null)}}>
        <div ref={panelRef} onClick={e=>e.stopPropagation()} className="modal-panel danger" style={{ width:'360px' }} role="alertdialog" aria-modal="true" aria-label={t('common.confirm_action')} tabIndex={-1}>
          <div style={{ fontWeight:600, fontSize:'15px', marginBottom:'8px' }}>{t('common.confirm_action')}</div>
          <div style={{ fontSize:'13px', color:'var(--text-muted)', marginBottom:'20px', lineHeight:1.6 }}>{state.msg}</div>
          <div style={{ display:'flex', gap:'10px', justifyContent:'flex-end' }}>
            <Btn onClick={()=>{state.resolve(false);setState(null)}}>{t('common.cancel')}</Btn>
            <Btn variant="danger" onClick={()=>{state.resolve(true);setState(null)}}>{t('common.delete')}</Btn>
          </div>
        </div>
      </div>
    )
  }
  return { confirm, ConfirmDialog }
}
