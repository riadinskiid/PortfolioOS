import { useState, useEffect, useCallback } from 'react'
import { BrowserRouter, Routes, Route, useSearchParams, useNavigate } from 'react-router-dom'
import { Sidebar }          from './components/Sidebar.jsx'
import { PortfolioPage }    from './pages/PortfolioPage.jsx'
import { ProductPage }      from './pages/ProductPage.jsx'
import { NewProductPage }   from './pages/NewProductPage.jsx'
import { RoadmapPage }      from './pages/RoadmapPage.jsx'
import { AnalyticsPage }    from './pages/AnalyticsPage.jsx'
import { UnifiedPage }      from './pages/UnifiedPage.jsx'
import { JustificationPage } from './pages/JustificationPage.jsx'
import { IntegrationsPage } from './pages/IntegrationsPage.jsx'
import { ApprovalsPage }    from './pages/ApprovalsPage.jsx'
import { UsersPage }        from './pages/UsersPage.jsx'
import { UIKitPage }        from './pages/UIKitPage.jsx'
import { ApiDocsPage }      from './pages/ApiDocsPage.jsx'
import { LoginPage, RegisterPage, ForgotPasswordPage, ResetPasswordPage, VerifyEmailPage } from './pages/LoginPage.jsx'
import { ToastContainer, initToasts, Spinner } from './components/ui.jsx'
import { api, loadToken, saveToken } from './lib/api.js'
import './styles/global.css'

// Detect auth pages from URL hash or query
function getAuthScreen() {
  const params = new URLSearchParams(window.location.search)
  const hash   = window.location.pathname
  if (hash.includes('verify-email'))    return { screen:'verify',  token: params.get('token') }
  if (hash.includes('reset-password'))  return { screen:'reset',   token: params.get('token') }
  return null
}

export default function App() {
  const [user,      setUser]      = useState(null)
  const [authView,  setAuthView]  = useState('login')   // login | register | forgot | reset | verify
  const [authToken, setAuthToken] = useState('')
  const [authLoading, setAuthLoading] = useState(true)
  const [products, setProducts]   = useState([])
  const [appLoading, setAppLoading] = useState(true)
  const [toasts,   setToasts]     = useState([])
  const [error,    setError]      = useState(null)

  initToasts(setToasts)

  // Handle verify/reset links
  useEffect(() => {
    const detected = getAuthScreen()
    if (detected) { setAuthView(detected.screen); setAuthToken(detected.token || '') }
  }, [])

  // Check saved token
  useEffect(() => {
    const token = loadToken()
    if (!token) { setAuthLoading(false); return }
    api.auth.me()
      .then(r => setUser(r.data))
      .catch(() => saveToken(''))
      .finally(() => setAuthLoading(false))
  }, [])

  // Auto-logout
  useEffect(() => {
    const h = () => { setUser(null); setProducts([]) }
    window.addEventListener('auth:logout', h)
    return () => window.removeEventListener('auth:logout', h)
  }, [])

  const loadProducts = useCallback(async () => {
    try { const r = await api.products.list(); setProducts(r.data); setError(null) }
    catch(e) { setError(e.message) }
    finally { setAppLoading(false) }
  }, [])

  useEffect(() => { if (user) loadProducts() }, [user, loadProducts])

  const handleLogin = (u) => { setUser(u); setAppLoading(true) }
  const handleLogout = () => { saveToken(''); setUser(null); setProducts([]); setAuthView('login') }

  // ── Auth loading ────────────────────────────────────────────────────
  if (authLoading) return (
    <div style={{ height:'100vh', display:'flex', alignItems:'center', justifyContent:'center', flexDirection:'column', gap:'16px' }}>
      <div style={{ fontSize:'22px', fontWeight:700, color:'var(--accent-hover)' }}>Portfolio<span style={{ color:'var(--text-muted)', fontWeight:400 }}>OS</span></div>
      <Spinner size="lg"/>
    </div>
  )

  // ── Not logged in — auth screens ────────────────────────────────────
  if (!user) {
    const authContent = () => {
      switch(authView) {
        case 'register': return <RegisterPage onGotoLogin={()=>setAuthView('login')}/>
        case 'forgot':   return <ForgotPasswordPage onGotoLogin={()=>setAuthView('login')}/>
        case 'reset':    return <ResetPasswordPage token={authToken} onSuccess={()=>setAuthView('login')}/>
        case 'verify':   return <VerifyEmailChecker token={authToken} onDone={()=>setAuthView('login')}/>
        default:         return <LoginPage onLogin={handleLogin} onGotoRegister={()=>setAuthView('register')} onGotoForgot={()=>setAuthView('forgot')}/>
      }
    }
    return <>{authContent()}<ToastContainer toasts={toasts}/></>
  }

  // ── App loading ─────────────────────────────────────────────────────
  if (appLoading) return (
    <div style={{ height:'100vh', display:'flex', alignItems:'center', justifyContent:'center', flexDirection:'column', gap:'20px' }}>
      <div style={{ fontSize:'22px', fontWeight:700, color:'var(--accent-hover)' }}>Portfolio<span style={{ color:'var(--text-muted)', fontWeight:400 }}>OS</span></div>
      <Spinner size="lg"/>
    </div>
  )

  if (error) return (
    <div style={{ height:'100vh', display:'flex', alignItems:'center', justifyContent:'center', flexDirection:'column', gap:'16px', padding:'24px' }}>
      <div style={{ fontSize:'28px' }}>🔌</div>
      <div style={{ fontSize:'16px', fontWeight:700 }}>Ошибка подключения</div>
      <code style={{ background:'var(--surface)', padding:'4px 10px', borderRadius:'var(--r-md)', fontFamily:'var(--font-mono)', fontSize:'12px', border:'1px solid var(--border)' }}>http://localhost:3001</code>
      <div style={{ fontSize:'11px', color:'var(--text-dim)', fontFamily:'var(--font-mono)' }}>{error}</div>
      <button onClick={loadProducts} style={{ padding:'9px 22px', background:'var(--accent)', border:'none', borderRadius:'var(--r-lg)', color:'#fff', fontWeight:600, cursor:'pointer', fontSize:'13px', fontFamily:'var(--font-ui)' }}>Повторить</button>
    </div>
  )

  // ── Main app ────────────────────────────────────────────────────────
  return (
    <BrowserRouter>
      <div style={{ display:'flex', height:'100vh', overflow:'hidden' }}>
        <Sidebar products={products} user={user} onLogout={handleLogout}/>
        <main style={{ flex:1, display:'flex', overflow:'hidden' }}>
          <Routes>
            <Route path="/"             element={<UnifiedPage user={user} products={products}/>}/>
            <Route path="/portfolio"    element={<PortfolioPage products={products} onRefresh={loadProducts} user={user}/>}/>
            <Route path="/products/new" element={<NewProductPage onRefresh={loadProducts} user={user}/>}/>
            <Route path="/products/:id" element={<ProductPage products={products} onRefresh={loadProducts} user={user}/>}/>
            <Route path="/roadmap"      element={<RoadmapPage user={user}/>}/>
            <Route path="/justification" element={<JustificationPage/>}/>
            <Route path="/analytics"    element={<AnalyticsPage/>}/>
            <Route path="/unified"      element={<UnifiedPage user={user} products={products}/>}/>
            <Route path="/approvals"    element={<ApprovalsPage user={user}/>}/>
            <Route path="/integrations" element={<IntegrationsPage user={user}/>}/>
            <Route path="/users"        element={<UsersPage currentUser={user}/>}/>
            <Route path="/docs/ui-kit"  element={<UIKitPage/>}/>
            <Route path="/docs/api"     element={<ApiDocsPage/>}/>
          </Routes>
        </main>
        <ToastContainer toasts={toasts}/>
      </div>
    </BrowserRouter>
  )
}

// Handles /verify-email and /reset-password routes
function VerifyEmailChecker({ token, onDone }) {
  const [status, setStatus] = useState('loading')
  useEffect(() => {
    api.auth.verifyEmail(token)
      .then(() => setStatus('ok'))
      .catch(() => setStatus('error'))
  }, [token])
  if (status === 'loading') return (
    <div style={{ height:'100vh', display:'flex', alignItems:'center', justifyContent:'center' }}><Spinner size="lg"/></div>
  )
  return <VerifyEmailPage status={status} onDone={onDone}/>
}
