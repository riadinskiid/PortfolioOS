import { useState, useEffect } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { api } from '../lib/api.js'
import { ROLE_LABEL, ROLE_COLOR } from '../lib/score.js'
import { useTheme } from '../contexts/ThemeContext.jsx'
import { useTranslation } from 'react-i18next'

const IC = {
  grid:  <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>,
  road:  <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24"><path d="M3 12h18M3 6h12M3 18h8"/></svg>,
  queue: <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24"><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/></svg>,
  chart: <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24"><path d="M3 3v18h18"/><path d="M7 16l4-4 4 4 5-5"/></svg>,
  doc:   <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>,
  check: <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>,
  gear:  <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>,
  users: <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>,
  plus:  <svg width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>,
  logout:<svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>,
}

function NavItem({ to, icon, children, end, badge }) {
  return (
    <NavLink to={to} end={end} style={{ textDecoration:'none' }}>
      {({ isActive }) => (
        <div style={{ display:'flex', alignItems:'center', gap:'8px', padding:'7px 10px', borderRadius:'var(--r-md)', fontSize:'13px', cursor:'pointer', transition:'all .1s', color:isActive?'#fff':'var(--text-muted)', background:isActive?'var(--accent)':'transparent' }}
          onMouseEnter={e=>{ if(!isActive){e.currentTarget.style.background='var(--surface2)';e.currentTarget.style.color='var(--text)'} }}
          onMouseLeave={e=>{ if(!isActive){e.currentTarget.style.background='transparent';e.currentTarget.style.color='var(--text-muted)'} }}
        >
          <span style={{ flexShrink:0, opacity:isActive?1:.7 }}>{icon}</span>
          <span style={{ flex:1 }}>{children}</span>
          {badge > 0 && <span style={{ fontSize:'10px', minWidth:'18px', textAlign:'center', padding:'1px 5px', borderRadius:'10px', background:isActive?'rgba(255,255,255,.25)':'var(--red-bg)', color:isActive?'#fff':'var(--red)', fontFamily:'var(--font-mono)', fontWeight:700 }}>{badge}</span>}
        </div>
      )}
    </NavLink>
  )
}

export function Sidebar({ products=[], user, onLogout }) {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const { theme, toggle: toggleTheme } = useTheme()
  const [pendingCount, setPendingCount] = useState(0)

  const role = user?.role || 'viewer'
  const canManage = ['admin','portfolio_owner','product_owner'].includes(role)
  const isAdmin   = role === 'admin'

  useEffect(() => {
    if (canManage) {
      api.approvals.list().then(r => setPendingCount(r.data.length)).catch(() => {})
      const interval = setInterval(() => {
        api.approvals.list().then(r => setPendingCount(r.data.length)).catch(() => {})
      }, 30000)
      return () => clearInterval(interval)
    }
  }, [canManage])

  const ROLE_BG = { admin:'var(--accent-glow)', portfolio_owner:'var(--green-bg)', product_owner:'var(--blue-bg)', task_creator:'var(--yellow-bg)', viewer:'rgba(100,116,139,.1)' }

  return (
    <aside style={{ width:'220px', minWidth:'220px', background:'var(--surface)', borderRight:'1px solid var(--border)', display:'flex', flexDirection:'column', height:'100vh', overflow:'hidden' }}>
      {/* Brand */}
      <div style={{ padding:'16px 16px 12px', borderBottom:'1px solid var(--border-subtle)' }}>
        <div style={{ fontSize:'16px', fontWeight:700, color:'var(--accent-hover)', letterSpacing:'-.4px', marginBottom:'2px' }}>
          Portfolio<span style={{ color:'var(--text-muted)', fontWeight:400 }}>OS</span>
        </div>
        <div style={{ fontSize:'10px', color:'var(--text-dim)', textTransform:'uppercase', letterSpacing:'.1em' }}>RICE 2.0 · v2.0</div>
      </div>

      {/* User card */}
      {user && (
        <div style={{ padding:'10px 12px', borderBottom:'1px solid var(--border-subtle)', display:'flex', alignItems:'center', gap:'8px' }}>
          <div style={{ width:'28px', height:'28px', borderRadius:'50%', background:ROLE_BG[role], display:'flex', alignItems:'center', justifyContent:'center', fontSize:'12px', fontWeight:700, color:ROLE_COLOR[role]||'var(--text-muted)', flexShrink:0 }}>
            {user.name?.[0]?.toUpperCase()||'?'}
          </div>
          <div style={{ flex:1, minWidth:0 }}>
            <div style={{ fontSize:'12px', fontWeight:500, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{user.name}</div>
            <div style={{ fontSize:'10px', color:ROLE_COLOR[role]||'var(--text-muted)' }}>{ROLE_LABEL[role]||role}</div>
          </div>
          <button onClick={onLogout} title={t('sidebar.logout')} style={{ background:'none', border:'none', cursor:'pointer', color:'var(--text-dim)', padding:'4px', borderRadius:'var(--r-sm)', flexShrink:0 }}
            onMouseEnter={e=>e.currentTarget.style.color='var(--red)'}
            onMouseLeave={e=>e.currentTarget.style.color='var(--text-dim)'}
          >{IC.logout}</button>
        </div>
      )}

      <div style={{ flex:1, overflowY:'auto', padding:'10px' }}>
        {/* Nav */}
        <div style={{ marginBottom:'16px' }}>
          <div style={{ fontSize:'9.5px', fontWeight:600, textTransform:'uppercase', letterSpacing:'.09em', color:'var(--text-dim)', padding:'0 8px', marginBottom:'4px' }}>{t('sidebar.navigation')}</div>
          <NavItem to="/" end icon={IC.queue}>{t('sidebar.unified_queue')}</NavItem>
          <NavItem to="/portfolio" icon={IC.grid}>{t('sidebar.all_products')}</NavItem>
          <NavItem to="/roadmap" icon={IC.road}>{t('sidebar.roadmap')}</NavItem>
          <NavItem to="/justification" icon={IC.doc}>{t('sidebar.justification')}</NavItem>
          <NavItem to="/analytics" icon={IC.chart}>{t('sidebar.analytics')}</NavItem>
          {canManage && <NavItem to="/approvals" icon={IC.check} badge={pendingCount}>{t('sidebar.approvals')}</NavItem>}
          {isAdmin   && <NavItem to="/users" icon={IC.users}>{t('sidebar.users')}</NavItem>}
          <NavItem to="/integrations" icon={IC.gear}>{t('sidebar.settings')}</NavItem>
        </div>

        <div style={{ height:'1px', background:'var(--border-subtle)', margin:'4px 0 10px' }}/>

        {/* Docs */}
        <div style={{ marginBottom:'16px' }}>
          <div style={{ fontSize:'9.5px', fontWeight:600, textTransform:'uppercase', letterSpacing:'.09em', color:'var(--text-dim)', padding:'0 8px', marginBottom:'4px' }}>{t('sidebar.docs')}</div>
          <NavItem to="/docs/ui-kit" icon={IC.grid}>UI Kit</NavItem>
          <NavItem to="/docs/api" icon={IC.doc}>API</NavItem>
        </div>

        <div style={{ height:'1px', background:'var(--border-subtle)', margin:'4px 0 10px' }}/>

        {/* Products */}
        <div>
          <div style={{ fontSize:'9.5px', fontWeight:600, textTransform:'uppercase', letterSpacing:'.09em', color:'var(--text-dim)', padding:'0 8px', marginBottom:'4px' }}>{t('sidebar.products')}</div>
          {products.map(p => (
            <NavLink key={p.id} to={`/products/${p.id}`} style={{ textDecoration:'none' }}>
              {({ isActive }) => (
                <div style={{ display:'flex', alignItems:'center', gap:'8px', padding:'7px 10px', borderRadius:'var(--r-md)', fontSize:'13px', cursor:'pointer', transition:'all .1s', color:isActive?'var(--text)':'var(--text-muted)', background:isActive?'var(--surface2)':'transparent' }}
                  onMouseEnter={e=>{ if(!isActive){e.currentTarget.style.background='var(--surface2)';e.currentTarget.style.color='var(--text)'} }}
                  onMouseLeave={e=>{ if(!isActive){e.currentTarget.style.background='transparent';e.currentTarget.style.color='var(--text-muted)'} }}
                >
                  <div style={{ width:'6px', height:'6px', borderRadius:'50%', background:p.color, flexShrink:0 }}/>
                  <span style={{ flex:1, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{p.name}</span>
                  <span style={{ fontSize:'11px', color:'var(--text-dim)', fontFamily:'var(--font-mono)' }}>{(p.task_count_product||0)+(p.task_count_tech||0)+(p.task_count_risk||0)}</span>
                </div>
              )}
            </NavLink>
          ))}
        </div>
      </div>

      {/* Theme & Language toggles */}
      <div style={{ padding:'6px 10px', borderTop:'1px solid var(--border-subtle)', display:'flex', alignItems:'center', gap:'6px' }}>
        <button onClick={toggleTheme} title={theme === 'dark' ? t('sidebar.light_theme') : t('sidebar.dark_theme')} style={{ flex:1, display:'flex', alignItems:'center', justifyContent:'center', gap:'6px', padding:'6px', borderRadius:'var(--r-md)', border:'1px solid var(--border)', background:'transparent', color:'var(--text-muted)', cursor:'pointer', fontSize:'12px', fontFamily:'var(--font-ui)', transition:'all .15s' }}
          onMouseEnter={e=>{ e.currentTarget.style.borderColor='var(--accent)'; e.currentTarget.style.color='var(--accent-hover)'; e.currentTarget.style.background='var(--accent-glow)' }}
          onMouseLeave={e=>{ e.currentTarget.style.borderColor='var(--border)'; e.currentTarget.style.color='var(--text-muted)'; e.currentTarget.style.background='transparent' }}
        >
          {theme === 'dark' ? (
            <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24"><circle cx="12" cy="12" r="5"/><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/></svg>
          ) : (
            <svg width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
          )}
          {theme === 'dark' ? t('sidebar.light_theme') : t('sidebar.dark_theme')}
        </button>
        <button onClick={() => { const next = i18n.language === 'ru' ? 'en' : 'ru'; i18n.changeLanguage(next); try { localStorage.setItem('portfolioos-lang', next) } catch {} }} style={{ display:'flex', alignItems:'center', justifyContent:'center', gap:'4px', padding:'6px 10px', borderRadius:'var(--r-md)', border:'1px solid var(--border)', background:'transparent', color:'var(--text-muted)', cursor:'pointer', fontSize:'11px', fontFamily:'var(--font-mono)', fontWeight:600, transition:'all .15s', flexShrink:0 }}
          onMouseEnter={e=>{ e.currentTarget.style.borderColor='var(--accent)'; e.currentTarget.style.color='var(--accent-hover)'; e.currentTarget.style.background='var(--accent-glow)' }}
          onMouseLeave={e=>{ e.currentTarget.style.borderColor='var(--border)'; e.currentTarget.style.color='var(--text-muted)'; e.currentTarget.style.background='transparent' }}
        >
          {i18n.language === 'ru' ? 'EN' : 'RU'}
        </button>
      </div>

      {/* Add product */}
      {canManage && (
        <div style={{ padding:'6px 10px', borderTop:'1px solid var(--border-subtle)' }}>
          <div onClick={()=>navigate('/products/new')} style={{ display:'flex', alignItems:'center', gap:'8px', padding:'7px 10px', borderRadius:'var(--r-md)', fontSize:'13px', cursor:'pointer', color:'var(--text-muted)', border:'1px dashed var(--border)', transition:'all .15s' }}
            onMouseEnter={e=>{ e.currentTarget.style.borderColor='var(--accent)'; e.currentTarget.style.color='var(--accent-hover)'; e.currentTarget.style.background='var(--accent-glow)' }}
            onMouseLeave={e=>{ e.currentTarget.style.borderColor='var(--border)'; e.currentTarget.style.color='var(--text-muted)'; e.currentTarget.style.background='transparent' }}
          >{IC.plus} {t('sidebar.add_product')}</div>
        </div>
      )}
    </aside>
  )
}
