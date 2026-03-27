import { useState, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api.js'
import { Spinner, Empty, ScoreChip, ScoreBar } from '../components/ui.jsx'

export function AnalyticsPage() {
  const { t } = useTranslation()
  const [data, setData]     = useState(null)
  const [calibration, setCalibration] = useState(null)
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    Promise.all([
      api.analytics().then(r => setData(r.data)),
      api.calibration().then(r => setCalibration(r.data)).catch(() => {}),
    ]).finally(() => setLoading(false))
  }, [])

  if (loading) return <div style={{ flex:1, display:'flex', alignItems:'center', justifyContent:'center' }}><Spinner size="lg" /></div>
  if (!data) return <Empty icon="📊" title={t('common.no_data')} />

  const { summary, by_product, critical_risks, top_tasks } = data
  const total = Object.values(summary.task_counts||{}).reduce((a,b)=>a+b,0)
  const maxScore = Math.max(...by_product.map(p=>p.top_product_score||0), 1)
  const maxTasks = Math.max(...by_product.map(p=>(p.cnt_product||0)+(p.cnt_tech||0)+(p.cnt_risk||0)), 1)

  return (
    <div style={{ flex:1, overflowY:'auto' }}>
      <div style={{ padding:'20px 28px 16px', borderBottom:'1px solid var(--border)', position:'sticky', top:0, background:'var(--bg)', zIndex:10 }}>
        <div style={{ fontSize:'22px', fontWeight:700, letterSpacing:'-.4px' }}>{t('analytics.title')}</div>
        <div style={{ fontSize:'12px', color:'var(--text-muted)', marginTop:'2px', fontFamily:'var(--font-mono)' }}>
          {t('analytics.subtitle', { productCount: summary.product_count, taskTotal: total })}
        </div>
      </div>

      <div style={{ padding:'24px 28px', display:'flex', flexDirection:'column', gap:'20px' }}>
        {/* Summary */}
        <div style={{ display:'flex', gap:'14px', flexWrap:'wrap' }}>
          {[
            { key:'product', label:t('analytics.product_tasks'), value:summary.task_counts?.product||0, color:'#fb923c' },
            { key:'tech', label:t('analytics.tech_tasks'),    value:summary.task_counts?.tech||0,    color:'#fbbf24' },
            { key:'risk', label:t('analytics.risks'),            value:summary.task_counts?.risk||0,    color:'#f87171' },
          ].map(s => (
            <div key={s.key} style={{ background:'var(--surface)', border:'1px solid var(--border)', borderRadius:'var(--r-lg)', padding:'16px 20px', minWidth:'150px' }}>
              <div style={{ fontSize:'10px', color:'var(--text-muted)', textTransform:'uppercase', letterSpacing:'0.07em', marginBottom:'6px', fontWeight:600 }}>{s.label}</div>
              <div style={{ fontSize:'26px', fontWeight:700, color:s.color, fontFamily:'var(--font-mono)', letterSpacing:'-.5px' }}>{s.value}</div>
            </div>
          ))}
        </div>

        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:'14px' }}>
          {/* Top RICE */}
          <ChartCard title={t('analytics.top_rice_by_product')} sub={t('analytics.max_score_sub')}>
            {by_product.map(p => (
              <div key={p.id} style={{ display:'flex', alignItems:'center', gap:'10px', marginBottom:'10px' }}>
                <div style={{ width:'6px', height:'6px', borderRadius:'50%', background:p.color, flexShrink:0 }} />
                <div style={{ fontSize:'12px', color:'var(--text-muted)', width:'90px', flexShrink:0, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{p.name}</div>
                <div style={{ flex:1, height:'6px', background:'var(--surface2)', borderRadius:'3px', overflow:'hidden' }}>
                  <div style={{ height:'100%', width:`${((p.top_product_score||0)/maxScore)*100}%`, background:p.color, borderRadius:'3px', transition:'width .5s ease' }} />
                </div>
                <span style={{ fontSize:'11px', fontFamily:'var(--font-mono)', color:'var(--text-muted)', width:'36px', textAlign:'right', flexShrink:0 }}>
                  {p.top_product_score ? Number(p.top_product_score).toFixed(1) : '—'}
                </span>
              </div>
            ))}
          </ChartCard>

          {/* Tasks by product */}
          <ChartCard title={t('analytics.tasks_by_product')} sub={t('analytics.tasks_sum_sub')}>
            {by_product.map(p => {
              const taskSum = (p.cnt_product||0)+(p.cnt_tech||0)+(p.cnt_risk||0)
              return (
                <div key={p.id} style={{ display:'flex', alignItems:'center', gap:'10px', marginBottom:'10px' }}>
                  <div style={{ width:'6px', height:'6px', borderRadius:'50%', background:p.color, flexShrink:0 }} />
                  <div style={{ fontSize:'12px', color:'var(--text-muted)', width:'90px', flexShrink:0, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{p.name}</div>
                  <div style={{ flex:1, height:'6px', background:'var(--surface2)', borderRadius:'3px', overflow:'hidden' }}>
                    <div style={{ height:'100%', width:`${(taskSum/maxTasks)*100}%`, background:p.color+'aa', borderRadius:'3px', transition:'width .5s ease' }} />
                  </div>
                  <span style={{ fontSize:'11px', fontFamily:'var(--font-mono)', color:'var(--text-muted)', width:'24px', textAlign:'right', flexShrink:0 }}>{taskSum}</span>
                </div>
              )
            })}
          </ChartCard>

          {/* Critical risks */}
          <ChartCard title={t('analytics.critical_risks')} sub={t('analytics.critical_risks_sub')}>
            {critical_risks.length === 0 ? (
              <div style={{ padding:'16px 0', textAlign:'center', color:'var(--green)', fontSize:'13px' }}>{t('analytics.no_critical_risks')}</div>
            ) : critical_risks.map(risk => (
              <div key={risk.id} style={{ display:'flex', alignItems:'flex-start', gap:'10px', padding:'8px 0', borderBottom:'1px solid var(--border-subtle)' }}>
                <div style={{ width:'6px', height:'6px', borderRadius:'50%', background:'var(--red)', flexShrink:0, marginTop:'5px' }} />
                <div style={{ flex:1, minWidth:0 }}>
                  <div style={{ fontSize:'13px', fontWeight:500, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{risk.name}</div>
                  <div style={{ fontSize:'11px', color:'var(--text-muted)', display:'flex', gap:'4px', alignItems:'center', marginTop:'1px' }}>
                    <div style={{ width:'5px', height:'5px', borderRadius:'50%', background:risk.product_color }} />
                    {risk.product_name}
                  </div>
                </div>
                <ScoreChip score={risk.score} type="risk" />
              </div>
            ))}
          </ChartCard>

          {/* Top tasks */}
          <ChartCard title={t('analytics.top_product_tasks')} sub={t('analytics.top_score_sub')}>
            {top_tasks.map((task, i) => (
              <div key={task.id} style={{ display:'flex', alignItems:'center', gap:'10px', padding:'8px 0', borderBottom:'1px solid var(--border-subtle)' }}>
                <span style={{ fontSize:'15px', fontWeight:700, fontFamily:'var(--font-mono)', color:'var(--text-dim)', width:'18px', flexShrink:0 }}>{i+1}</span>
                <div style={{ flex:1, minWidth:0 }}>
                  <div style={{ fontSize:'13px', fontWeight:500, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{task.name}</div>
                  <div style={{ fontSize:'11px', color:'var(--text-muted)', display:'flex', gap:'4px', alignItems:'center', marginTop:'1px' }}>
                    <div style={{ width:'5px', height:'5px', borderRadius:'50%', background:task.product_color }} />
                    {task.product_name}
                  </div>
                </div>
                <ScoreChip score={task.score} type="product" />
              </div>
            ))}
          </ChartCard>
        </div>

        {/* Calibration: Plan vs Fact */}
        {calibration && calibration.overall.task_count > 0 && (
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:'14px' }}>
            <ChartCard title={t('analytics.calibration_title')} sub={t('analytics.calibration_tasks', { count: calibration.overall.task_count, ratio: calibration.overall.ratio ?? '—' })}>
              <div style={{ marginBottom:'12px' }}>
                <CalibrationIndicator ratio={calibration.overall.ratio} />
              </div>
              {calibration.by_quarter.map(q => (
                <div key={q.quarter} style={{ display:'flex', alignItems:'center', gap:'10px', marginBottom:'8px' }}>
                  <div style={{ fontSize:'12px', color:'var(--text-muted)', width:'70px', flexShrink:0, fontFamily:'var(--font-mono)' }}>{q.quarter}</div>
                  <div style={{ flex:1, display:'flex', gap:'4px', alignItems:'center' }}>
                    <div style={{ flex:1, height:'16px', background:'var(--surface2)', borderRadius:'4px', overflow:'hidden', position:'relative', display:'flex' }}>
                      <div style={{ height:'100%', width:`${Math.min((q.planned / Math.max(q.planned, q.actual)) * 100, 100)}%`, background:'rgba(99,102,241,.5)', borderRadius:'4px 0 0 4px' }} title={`План: ${q.planned} дней`} />
                      <div style={{ position:'absolute', top:0, left:0, height:'100%', width:`${Math.min((q.actual / Math.max(q.planned, q.actual)) * 100, 100)}%`, background: q.ratio > 1.2 ? 'rgba(239,68,68,.45)' : q.ratio < 0.8 ? 'rgba(34,197,94,.45)' : 'rgba(245,158,11,.45)', borderRadius:'4px' }} title={`Факт: ${q.actual} дней`} />
                    </div>
                  </div>
                  <span style={{ fontSize:'11px', fontFamily:'var(--font-mono)', color: q.ratio > 1.2 ? 'var(--red)' : q.ratio < 0.8 ? 'var(--green)' : 'var(--yellow)', width:'36px', textAlign:'right', flexShrink:0, fontWeight:600 }}>
                    x{q.ratio}
                  </span>
                </div>
              ))}
              <div style={{ fontSize:'10px', color:'var(--text-dim)', marginTop:'8px', fontFamily:'var(--font-mono)' }}>
                {t('analytics.calibration_legend')}
              </div>
            </ChartCard>

            <ChartCard title={t('analytics.calibration_by_product')} sub={t('analytics.calibration_by_product_sub')}>
              {calibration.by_product.map(p => (
                <div key={p.product} style={{ display:'flex', alignItems:'center', gap:'10px', marginBottom:'8px' }}>
                  <div style={{ fontSize:'12px', color:'var(--text-muted)', width:'90px', flexShrink:0, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{p.product}</div>
                  <div style={{ flex:1, height:'6px', background:'var(--surface2)', borderRadius:'3px', overflow:'hidden' }}>
                    <div style={{ height:'100%', width:`${Math.min(p.ratio * 50, 100)}%`, background: p.ratio > 1.2 ? '#f87171' : p.ratio < 0.8 ? '#22c55e' : '#fbbf24', borderRadius:'3px', transition:'width .5s ease' }} />
                  </div>
                  <span style={{ fontSize:'11px', fontFamily:'var(--font-mono)', color:'var(--text-muted)', width:'36px', textAlign:'right', flexShrink:0 }}>
                    x{p.ratio}
                  </span>
                </div>
              ))}
            </ChartCard>
          </div>
        )}
      </div>
    </div>
  )
}

function CalibrationIndicator({ ratio }) {
  const { t } = useTranslation()
  if (ratio == null) return null
  const label =
    ratio > 1.2 ? t('analytics.underestimate') : ratio < 0.8 ? t('analytics.overestimate') : t('analytics.within_norm')
  const color = ratio > 1.2 ? 'var(--red)' : ratio < 0.8 ? 'var(--green)' : 'var(--yellow)'
  const bg = ratio > 1.2 ? 'rgba(239,68,68,.1)' : ratio < 0.8 ? 'rgba(34,197,94,.1)' : 'rgba(245,158,11,.1)'
  return (
    <div style={{ display:'inline-flex', alignItems:'center', gap:'6px', padding:'4px 10px', borderRadius:'var(--r-md)', background:bg, border:`1px solid ${color}30`, fontSize:'12px', color, fontWeight:600 }}>
      <span style={{ fontSize:'16px' }}>{ratio > 1.2 ? '▲' : ratio < 0.8 ? '▼' : '●'}</span>
      {label}: x{ratio}
    </div>
  )
}

function ChartCard({ title, sub, children }) {
  return (
    <div style={{ background:'var(--surface)', border:'1px solid var(--border)', borderRadius:'var(--r-xl)', padding:'20px' }}>
      <div style={{ fontWeight:600, fontSize:'14px', marginBottom:'3px' }}>{title}</div>
      <div style={{ fontSize:'11px', color:'var(--text-muted)', fontFamily:'var(--font-mono)', marginBottom:'16px' }}>{sub}</div>
      {children}
    </div>
  )
}
