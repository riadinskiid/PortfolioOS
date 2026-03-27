import { useState, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api.js'
import { Spinner, Empty, Btn } from '../components/ui.jsx'

const TC  = { product:'#fb923c', tech:'#fbbf24', risk:'#f87171' }
const TL  = { product:'ПРОДУКТ', tech:'ТЕХДОЛГ', risk:'РИСК' }

export function JustificationPage() {
  const { t } = useTranslation()
  const [data, setData]       = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.justification()
      .then(r => setData(r.data))
      .finally(() => setLoading(false))
  }, [])

  if (loading) return <div style={{ flex:1, display:'flex', alignItems:'center', justifyContent:'center' }}><Spinner size="lg" /></div>
  if (!data) return <Empty icon="📄" title={t('common.no_data')} />

  return (
    <div style={{ flex:1, overflowY:'auto' }}>
      <style>{`
        @media print {
          aside, [data-no-print] { display: none !important; }
          main { margin: 0 !important; }
          .justification-page { padding: 0 !important; }
          .justification-page * { break-inside: avoid; }
        }
      `}</style>

      <div data-no-print style={{ padding:'20px 28px 16px', borderBottom:'1px solid var(--border)', position:'sticky', top:0, background:'var(--bg)', zIndex:10 }}>
        <div style={{ display:'flex', alignItems:'center', gap:'16px' }}>
          <div style={{ flex:1 }}>
            <div style={{ fontSize:'22px', fontWeight:700, letterSpacing:'-.4px' }}>{t('justification.title')}</div>
            <div style={{ fontSize:'12px', color:'var(--text-muted)', marginTop:'2px', fontFamily:'var(--font-mono)' }}>
              {t('justification.subtitle')}
            </div>
          </div>
          <Btn onClick={() => window.print()}>{t('justification.print')}</Btn>
        </div>
      </div>

      <div className="justification-page" style={{ padding:'24px 28px', maxWidth:'900px' }}>
        {data.quarters.map((q, qi) => (
          <div key={q.quarter} style={{ marginBottom:'32px' }}>
            <div style={{ fontSize:'18px', fontWeight:700, marginBottom:'4px', color:'var(--text)' }}>{q.quarter}</div>
            <div style={{ fontSize:'12px', color:'var(--text-muted)', fontFamily:'var(--font-mono)', marginBottom:'16px' }}>
              {t('justification.load', { load: q.load, capacity: q.net_capacity, count: q.tasks.length })}
            </div>

            {q.tasks.length === 0 ? (
              <div style={{ padding:'16px 0', color:'var(--text-dim)', fontSize:'13px', fontStyle:'italic' }}>{t('justification.no_tasks_quarter')}</div>
            ) : (
              <div style={{ display:'flex', flexDirection:'column', gap:'10px' }}>
                {q.tasks.map((t, ti) => (
                  <JustificationCard key={t.id} task={t} rank={ti + 1} />
                ))}
              </div>
            )}
          </div>
        ))}

        {data.deferred && data.deferred.length > 0 && (
          <div style={{ marginTop:'40px', paddingTop:'24px', borderTop:'2px solid var(--border)' }}>
            <div style={{ fontSize:'18px', fontWeight:700, marginBottom:'4px', color:'var(--text-muted)' }}>{t('justification.deferred_title')}</div>
            <div style={{ fontSize:'12px', color:'var(--text-dim)', fontFamily:'var(--font-mono)', marginBottom:'16px' }}>
              {t('justification.deferred_sub')}
            </div>
            <div style={{ display:'flex', flexDirection:'column', gap:'10px' }}>
              {data.deferred.map((t, ti) => (
                <JustificationCard key={t.id} task={t} rank={ti + 1} deferred />
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function JustificationCard({ task, rank, deferred }) {
  const { t } = useTranslation()
  const typeColor = TC[task.type] || 'var(--text-muted)'

  return (
    <div style={{
      background: deferred ? 'var(--surface)' : 'var(--surface)',
      border: `1px solid ${deferred ? 'var(--border)' : 'var(--border)'}`,
      borderLeft: `3px solid ${typeColor}`,
      borderRadius: 'var(--r-lg)',
      padding: '14px 18px',
      opacity: deferred ? 0.75 : 1,
    }}>
      <div style={{ display:'flex', alignItems:'flex-start', gap:'10px', marginBottom:'8px' }}>
        <span style={{ fontSize:'14px', fontWeight:700, fontFamily:'var(--font-mono)', color:'var(--text-dim)', width:'24px', flexShrink:0 }}>{rank}</span>
        <div style={{ flex:1 }}>
          <div style={{ display:'flex', alignItems:'center', gap:'8px', flexWrap:'wrap' }}>
            <span style={{ fontWeight:600, fontSize:'14px' }}>{task.name}</span>
            <span style={{ fontSize:'10px', padding:'2px 6px', borderRadius:'3px', fontFamily:'var(--font-mono)', fontWeight:600, textTransform:'uppercase', background:`${typeColor}18`, color:typeColor, border:`1px solid ${typeColor}40` }}>
              {TL[task.type]}
            </span>
            {task.jira_key && (
              <span style={{ fontSize:'10px', fontFamily:'var(--font-mono)', color:'var(--accent-hover)', padding:'1px 5px', background:'var(--accent-glow)', borderRadius:'3px', border:'1px solid rgba(99,102,241,.25)' }}>
                {task.jira_key}
              </span>
            )}
          </div>
          {task.product_name && (
            <div style={{ fontSize:'11px', color:'var(--text-muted)', marginTop:'2px' }}>{t('justification.product_label')} {task.product_name}</div>
          )}
        </div>
        <div style={{ textAlign:'right', flexShrink:0 }}>
          <div style={{ fontSize:'11px', fontFamily:'var(--font-mono)', color:'var(--text-dim)' }}>{task.effort} чел-дней</div>
          {task.score != null && <div style={{ fontSize:'11px', fontFamily:'var(--font-mono)', color:'var(--text-muted)' }}>RICE: {Number(task.score).toFixed(1)}</div>}
        </div>
      </div>

      <div style={{ fontSize:'13px', lineHeight:1.6, color:'var(--text)', paddingLeft:'34px' }}>
        {deferred ? (
          <span>
            <strong style={{ color:'var(--red)' }}>{t('justification.deferring')}</strong> {t('justification.because')} {task.reason}.
            {task.justification && <span style={{ color:'var(--text-muted)' }}> {task.justification}</span>}
          </span>
        ) : (
          <span>
            <strong style={{ color:'var(--green)' }}>{t('justification.taking')}</strong> {t('justification.because')} {task.justification}
          </span>
        )}
      </div>
    </div>
  )
}
