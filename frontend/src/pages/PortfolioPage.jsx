import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { CritBadge, Empty, Btn, ScoreBar, Badge } from '../components/ui.jsx'
import { canManage } from '../lib/score.js'

const CRIT_ORDER = { 'very-high': 0, 'high': 1, 'medium': 2, 'low': 3 }

export function PortfolioPage({ products = [], user }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const sorted = [...products].sort((a, b) => CRIT_ORDER[a.criticality] - CRIT_ORDER[b.criticality])

  const totalTasks = products.reduce((s, p) => s + (p.task_count_product||0) + (p.task_count_tech||0) + (p.task_count_risk||0), 0)
  const critRisks  = products.reduce((s, p) => s + (p.top_risk_score > 5 ? 1 : 0), 0)
  const topScore   = Math.max(...products.map(p => p.top_score || 0), 0)

  return (
    <div style={{ flex: 1, overflowY: 'auto' }}>
      {/* Header */}
      <div style={{ padding: '20px 28px 16px', borderBottom: '1px solid var(--border)', position: 'sticky', top: 0, background: 'var(--bg)', zIndex: 10, display: 'flex', alignItems: 'center', gap: '16px' }}>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: '22px', fontWeight: 700, letterSpacing: '-0.4px' }}>{t('portfolio.title')}</div>
          <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px', fontFamily: 'var(--font-mono)' }}>
            {t('portfolio.subtitle', { count: products.length })}
          </div>
        </div>
        {canManage(user?.role) && (
          <Btn variant="primary" onClick={() => navigate('/products/new')}>
            <svg width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>
            {t('portfolio.new_product')}
          </Btn>
        )}
      </div>

      <div style={{ padding: '24px 28px' }}>
        {/* Stats */}
        <div style={{ display: 'flex', gap: '14px', flexWrap: 'wrap', marginBottom: '28px' }}>
          {[
            { label: t('portfolio.products_count'),    value: products.length, color: 'var(--text)',         sub: t('portfolio.in_portfolio') },
            { label: t('portfolio.total_tasks'),  value: totalTasks,      color: 'var(--text)',         sub: t('portfolio.in_all_backlogs') },
            { label: t('portfolio.top_rice'),     value: topScore > 0 ? topScore.toFixed(1) : '—', color: 'var(--accent-hover)', sub: t('portfolio.max_score') },
            { label: t('portfolio.critical_risks'), value: critRisks, color: critRisks > 0 ? 'var(--red)' : 'var(--green)', sub: critRisks > 0 ? t('portfolio.need_attention') : t('portfolio.all_ok') },
          ].map(s => (
            <div key={s.label} style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--r-lg)', padding: '16px 20px', minWidth: '130px' }}>
              <div style={{ fontSize: '10px', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: '6px', fontWeight: 600 }}>{s.label}</div>
              <div style={{ fontSize: '26px', fontWeight: 700, lineHeight: 1, letterSpacing: '-0.5px', color: s.color }}>{s.value}</div>
              <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '4px' }}>{s.sub}</div>
            </div>
          ))}
        </div>

        {/* Grid */}
        {products.length === 0 ? (
          <Empty icon="📦" title={t('portfolio.empty_title')} sub={canManage(user?.role) ? t('portfolio.empty_sub_manage') : t('portfolio.empty_sub_view')}
            action={canManage(user?.role) ? <Btn variant="primary" onClick={() => navigate('/products/new')}>{t('portfolio.add_product')}</Btn> : null} />
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))', gap: '14px' }}>
            {sorted.map(p => <ProductCard key={p.id} product={p} onClick={() => navigate(`/products/${p.id}`)} />)}
            {canManage(user?.role) && <AddCard onClick={() => navigate('/products/new')} />}
          </div>
        )}
      </div>
    </div>
  )
}

function ProductCard({ product: p, onClick }) {
  const { t } = useTranslation()
  const total = (p.task_count_product||0) + (p.task_count_tech||0) + (p.task_count_risk||0)
  const hasRisk = p.top_risk_score > 5
  const maxScore = p.top_score || 0

  return (
    <div onClick={onClick}
      style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 'var(--r-2xl)', padding: '20px 22px', cursor: 'pointer', transition: 'border-color .15s, box-shadow .15s' }}
      onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--accent)'; e.currentTarget.style.boxShadow = '0 0 0 1px var(--accent-glow), 0 4px 20px rgba(0,0,0,.3)' }}
      onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.boxShadow = 'none' }}
    >
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '12px', marginBottom: '12px' }}>
        <div style={{ width: '36px', height: '36px', borderRadius: 'var(--r-lg)', flexShrink: 0, background: p.color + '20', color: p.color, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'var(--font-mono)', fontSize: '12px', fontWeight: 700, border: `1px solid ${p.color}35` }}>
          {p.icon}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 600, fontSize: '15px', marginBottom: '3px' }}>{p.name}</div>
          <div style={{ fontSize: '12px', color: 'var(--text-muted)', lineHeight: 1.5, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>{p.description}</div>
        </div>
        <CritBadge value={p.criticality} />
      </div>

      {/* Owner */}
      <div style={{ fontSize: '11px', color: 'var(--text-dim)', marginBottom: '14px', fontFamily: 'var(--font-mono)' }}>
        {p.owner || '—'}
      </div>

      {/* Backlog counts */}
      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '14px' }}>
        <TypePill color="#fb923c" bg="var(--orange-bg)" border="rgba(249,115,22,.25)" label={`📋 ${p.task_count_product||0}`} />
        <TypePill color="#fbbf24" bg="var(--yellow-bg)" border="rgba(245,158,11,.25)" label={`🔧 ${p.task_count_tech||0}`} />
        <TypePill color={hasRisk?'#f87171':'#64748b'} bg={hasRisk?'var(--red-bg)':'rgba(100,116,139,.1)'} border={hasRisk?'rgba(239,68,68,.25)':'rgba(100,116,139,.2)'} label={`⚠️ ${p.task_count_risk||0}${hasRisk?' !':''}`} />
      </div>

      {/* Score bar */}
      {maxScore > 0 && (
        <div style={{ marginBottom: '12px' }}>
          <div style={{ fontSize: '10px', color: 'var(--text-dim)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.07em', marginBottom: '6px' }}>{t('portfolio.top_rice')}</div>
          <ScoreBar score={maxScore} max={Math.max(maxScore * 1.2, 100)} type="product" />
        </div>
      )}

      {/* Footer */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: '12px', borderTop: '1px solid var(--border-subtle)', fontSize: '12px', color: 'var(--text-muted)' }}>
        <span>{t('portfolio.tasks_count', { count: total })}</span>
        <span style={{ color: 'var(--accent-hover)', fontFamily: 'var(--font-mono)', fontSize: '11px' }}>{t('common.open')}</span>
      </div>
    </div>
  )
}

function TypePill({ color, bg, border, label }) {
  return (
    <span style={{ display: 'inline-block', fontSize: '11px', padding: '2px 8px', borderRadius: '4px', background: bg, color, border: `1px solid ${border}`, fontWeight: 500 }}>{label}</span>
  )
}

function AddCard({ onClick }) {
  const { t } = useTranslation()
  return (
    <div onClick={onClick}
      style={{ background: 'transparent', border: '1px dashed var(--border)', borderRadius: 'var(--r-2xl)', padding: '20px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '200px', transition: 'all .15s', color: 'var(--text-muted)' }}
      onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--accent)'; e.currentTarget.style.color = 'var(--accent-hover)'; e.currentTarget.style.background = 'var(--accent-glow)' }}
      onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.color = 'var(--text-muted)'; e.currentTarget.style.background = 'transparent' }}
    >
      <div style={{ textAlign: 'center' }}>
        <div style={{ fontSize: '28px', marginBottom: '8px', opacity: .5 }}>+</div>
        <div style={{ fontSize: '13px' }}>{t('portfolio.add_product')}</div>
      </div>
    </div>
  )
}
