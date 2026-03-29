import { useState, useEffect, useCallback } from 'react'
import { BrowserRouter, Routes, Route, Navigate, useSearchParams } from 'react-router-dom'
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
import { ErrorBoundary }                        from './components/ErrorBoundary.jsx'
import { ToastContainer, initToasts, Spinner } from './components/ui.jsx'
import { api, loadToken, saveToken } from './lib/api.js'
import { useTranslation } from 'react-i18next'
import './styles/global.css'

function VerifyEmailRoute({ onDone }) {
  const [params] = useSearchParams()
  const token = params.get('token') || ''
  const [status, setStatus] = useState('loading')
  useEffect(() => {
    api.auth.verifyEmail(token)
      .then(() => setStatus('ok'))
      .catch(() => setStatus('error'))
  }, [token])
  if (status === 'loading') return (
    <div className="screen-center"><Spinner size="lg"/></div>
  )
  return <VerifyEmailPage status={status} onDone={onDone}/>
}

function ResetPasswordRoute({ onSuccess }) {
  const [params] = useSearchParams()
  return <ResetPasswordPage token={params.get('token') || ''} onSuccess={onSuccess}/>
}

function AppInner() {
  const { t } = useTranslation()
  const [user,      setUser]      = useState(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [products, setProducts]   = useState([])
  const [appLoading, setAppLoading] = useState(true)
  const [toasts,   setToasts]     = useState([])
  const [error,    setError]      = useState(null)

  initToasts(setToasts)

  useEffect(() => {
    const token = loadToken()
    if (!token) { setAuthLoading(false); return }
    api.auth.me()
      .then(r => setUser(r.data))
      .catch(() => saveToken(''))
      .finally(() => setAuthLoading(false))
  }, [])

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
  const handleLogout = () => { saveToken(''); setUser(null); setProducts([]) }

  if (authLoading) return (
    <div className="screen-center gap-lg">
      <div className="brand-logo">Portfolio<span>OS</span></div>
      <Spinner size="lg"/>
    </div>
  )

  if (!user) {
    return (
      <>
        <Routes>
          <Route path="/register"       element={<RegisterPage onGotoLogin={() => window.location.href = '/login'}/>}/>
          <Route path="/forgot-password" element={<ForgotPasswordPage onGotoLogin={() => window.location.href = '/login'}/>}/>
          <Route path="/reset-password"  element={<ResetPasswordRoute onSuccess={() => window.location.href = '/login'}/>}/>
          <Route path="/verify-email"    element={<VerifyEmailRoute onDone={() => window.location.href = '/login'}/>}/>
          <Route path="*"               element={<LoginPage onLogin={handleLogin} onGotoRegister={() => window.location.href = '/register'} onGotoForgot={() => window.location.href = '/forgot-password'}/>}/>
        </Routes>
        <ToastContainer toasts={toasts}/>
      </>
    )
  }

  if (appLoading) return (
    <div className="screen-center gap-xl">
      <div className="brand-logo">Portfolio<span>OS</span></div>
      <Spinner size="lg"/>
    </div>
  )

  if (error) return (
    <div className="screen-center gap-lg" style={{ padding:'24px' }}>
      <div style={{ fontSize:'28px' }}>🔌</div>
      <div style={{ fontSize:'16px', fontWeight:700 }}>{t('common.connection_error')}</div>
      <div style={{ fontSize:'11px', color:'var(--text-dim)', fontFamily:'var(--font-mono)' }}>{error}</div>
      <button onClick={loadProducts} style={{ padding:'9px 22px', background:'var(--accent)', border:'none', borderRadius:'var(--r-lg)', color:'#fff', fontWeight:600, cursor:'pointer', fontSize:'13px', fontFamily:'var(--font-ui)' }}>{t('common.retry')}</button>
    </div>
  )

  return (
    <div className="app-shell">
      <Sidebar products={products} user={user} onLogout={handleLogout}/>
      <main className="app-main">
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
          <Route path="*"             element={<Navigate to="/" replace/>}/>
        </Routes>
      </main>
      <ToastContainer toasts={toasts}/>
    </div>
  )
}

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <AppInner/>
      </BrowserRouter>
    </ErrorBoundary>
  )
}
