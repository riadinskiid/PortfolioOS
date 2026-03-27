import { useState, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api.js'
import { Spinner, Empty, Banner, Btn, Input, toast } from '../components/ui.jsx'

const TC  = { product:'#fb923c', tech:'#fbbf24', risk:'#f87171' }
const TB  = { product:'var(--orange-bg)', tech:'var(--yellow-bg)', risk:'var(--red-bg)' }
const TBR = { product:'rgba(249,115,22,.25)', tech:'rgba(245,158,11,.25)', risk:'rgba(239,68,68,.25)' }
const Q_COLORS = ['var(--accent-hover)','var(--blue)','var(--green)','var(--yellow)']

export function RoadmapPage({ user }) {
  const { t } = useTranslation()
  const [data, setData]           = useState(null)
  const [loading, setLoading]     = useState(true)
  const [capacity, setCapacity]   = useState('')
  const [editing, setEditing]     = useState(false)
  const [saving, setSaving]       = useState(false)
  const [adjForm, setAdjForm]     = useState(null)
  const [adjSaving, setAdjSaving] = useState(false)
  const isAdmin = user?.role === 'admin'

  const load = () => {
    setLoading(true)
    api.roadmap().then(r => {
      setData(r.data)
      setCapacity(String(r.data.capacity_per_quarter))
    }).finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [])

  const addAdjustment = async (quarter) => {
    if (!adjForm?.label?.trim() || !adjForm?.days_off) return toast(t('roadmap.fill_fields'), 'error')
    setAdjSaving(true)
    try {
      await api.quarterAdjustments.create({ quarter, label: adjForm.label.trim(), days_off: +adjForm.days_off })
      toast(t('roadmap.deduction_added'))
      setAdjForm(null)
      load()
    } catch (e) { toast(e.message, 'error') } finally { setAdjSaving(false) }
  }

  const deleteAdjustment = async (id) => {
    try {
      await api.quarterAdjustments.delete(id)
      toast(t('roadmap.deduction_deleted'))
      load()
    } catch (e) { toast(e.message, 'error') }
  }

  const saveCapacity = async () => {
    const val = parseInt(capacity, 10)
    if (!val || val < 1) return toast(t('roadmap.enter_valid'), 'error')
    setSaving(true)
    try {
      await api.settings.update({ quarter_capacity: val })
      toast(t('roadmap.capacity_updated'))
      setEditing(false)
      load()
    } catch(e) { toast(e.message, 'error') } finally { setSaving(false) }
  }

  return (
    <div style={{ flex:1, overflowY:'auto' }}>
      <div style={{ padding:'20px 28px 16px', borderBottom:'1px solid var(--border)', position:'sticky', top:0, background:'var(--bg)', zIndex:10 }}>
        <div style={{ display:'flex', alignItems:'center', gap:'16px' }}>
          <div style={{ flex:1 }}>
            <div style={{ fontSize:'22px', fontWeight:700, letterSpacing:'-.4px' }}>{t('roadmap.title')}</div>
            <div style={{ fontSize:'12px', color:'var(--text-muted)', marginTop:'2px', fontFamily:'var(--font-mono)' }}>
              {t('roadmap.subtitle')}
            </div>
          </div>
          {/* Capacity setting */}
          <div style={{ display:'flex', alignItems:'center', gap:'8px' }}>
            <span style={{ fontSize:'12px', color:'var(--text-muted)' }}>{t('roadmap.team_capacity')}</span>
            {editing ? (
              <>
                <input
                  type="number" min="1" max="500" value={capacity}
                  onChange={e => setCapacity(e.target.value)}
                  onKeyDown={e => { if (e.key==='Enter') saveCapacity(); if (e.key==='Escape') setEditing(false) }}
                  autoFocus
                  style={{ width:'64px', background:'var(--surface2)', border:'1px solid var(--accent)', borderRadius:'var(--r-md)', color:'var(--text)', fontSize:'13px', padding:'5px 8px', outline:'none', fontFamily:'var(--font-mono)', textAlign:'center' }}
                />
                <span style={{ fontSize:'12px', color:'var(--text-muted)' }}>{t('roadmap.man_days_quarter')}</span>
                <Btn size="sm" variant="primary" onClick={saveCapacity} disabled={saving}>{saving?'...':t('common.save')}</Btn>
                <Btn size="sm" onClick={() => setEditing(false)}>{t('common.cancel')}</Btn>
              </>
            ) : (
              <>
                <span style={{ fontSize:'14px', fontWeight:700, fontFamily:'var(--font-mono)', color:'var(--accent-hover)' }}>
                  {data?.capacity_per_quarter || '—'}
                </span>
                <span style={{ fontSize:'12px', color:'var(--text-muted)' }}>{t('roadmap.man_days_quarter')}</span>
                <Btn size="sm" onClick={() => setEditing(true)}>{t('roadmap.change')}</Btn>
              </>
            )}
          </div>
        </div>
      </div>

      <div style={{ padding:'24px 28px' }}>
        <Banner type="info">
          <span>ℹ</span>
          <span>{t('roadmap.banner')}</span>
        </Banner>

        <div style={{ marginTop:'20px' }}>
          {loading ? (
            <div style={{ display:'flex', justifyContent:'center', padding:'64px' }}><Spinner size="lg" /></div>
          ) : !data ? (
            <Empty icon="📅" title={t('common.no_data')} />
          ) : (
            <div style={{ display:'grid', gridTemplateColumns:'repeat(4,1fr)', gap:'14px' }}>
              {data.quarters.map((q, i) => (
                <QuarterCol key={q.quarter} q={q} idx={i} capacity={data.capacity_per_quarter} color={Q_COLORS[i]}
                  isAdmin={isAdmin} adjForm={adjForm} setAdjForm={setAdjForm} addAdjustment={addAdjustment}
                  deleteAdjustment={deleteAdjustment} adjSaving={adjSaving} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function QuarterCol({ q, idx, capacity, color, isAdmin, adjForm, setAdjForm, addAdjustment, deleteAdjustment, adjSaving }) {
  const { t } = useTranslation()
  const netCap = q.net_capacity ?? capacity
  const grossCap = q.gross_capacity ?? capacity
  const adjustments = q.adjustments || []
  const hasAdj = adjustments.length > 0 || grossCap !== netCap
  const pct = Math.round((q.load / netCap) * 100)
  const showAddForm = adjForm && adjForm._quarter === q.quarter

  return (
    <div style={{ background:'var(--surface)', border:'1px solid var(--border)', borderRadius:'var(--r-xl)', overflow:'hidden', animation:`fadeUp .2s ${idx*.05}s ease both` }}>
      <div style={{ padding:'12px 14px', borderBottom:'1px solid var(--border-subtle)' }}>
        <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', marginBottom:'4px' }}>
          <div style={{ fontWeight:600, fontSize:'13px' }}>{q.quarter}</div>
          {isAdmin && (
            <button onClick={() => setAdjForm(showAddForm ? null : { _quarter:q.quarter, label:'', days_off:'' })}
              title={t('roadmap.add_deduction')} style={{ background:'none', border:'none', cursor:'pointer', color:'var(--accent-hover)', fontSize:'14px', padding:'2px 4px', borderRadius:'var(--r-sm)', fontFamily:'var(--font-ui)' }}>+</button>
          )}
        </div>
        <div style={{ fontSize:'11px', fontFamily:'var(--font-mono)', color: hasAdj ? 'var(--yellow)' : 'var(--text-muted)', marginBottom:'6px' }}>
          {t('roadmap.available', { net: netCap, gross: grossCap })}
        </div>
        <div style={{ height:'3px', background:'var(--surface2)', borderRadius:'2px', overflow:'hidden' }}>
          <div style={{ height:'100%', width:`${Math.min(pct,100)}%`, background:pct>90?'var(--yellow)':color, borderRadius:'2px', transition:'width .6s ease' }} />
        </div>
        <div style={{ fontSize:'10px', color:'var(--text-dim)', marginTop:'4px', fontFamily:'var(--font-mono)' }}>{q.load}/{netCap}д · {pct}% · {q.tasks.length} задач</div>

        {adjustments.length > 0 && (
          <div style={{ marginTop:'6px' }}>
            {adjustments.map(a => (
              <div key={a.id} style={{ display:'flex', alignItems:'center', gap:'4px', fontSize:'10px', color:'var(--text-muted)', padding:'2px 0' }}>
                <span style={{ color:'var(--yellow)', fontFamily:'var(--font-mono)' }}>−{a.days_off}д</span>
                <span style={{ flex:1, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{a.label}</span>
                {isAdmin && (
                  <button onClick={() => deleteAdjustment(a.id)} style={{ background:'none', border:'none', cursor:'pointer', color:'var(--red)', fontSize:'10px', padding:'0 2px', fontFamily:'var(--font-ui)' }}>✕</button>
                )}
              </div>
            ))}
          </div>
        )}

        {showAddForm && (
          <div style={{ marginTop:'8px', padding:'8px', background:'var(--bg)', border:'1px solid var(--border)', borderRadius:'var(--r-md)' }}>
            <input placeholder={t('roadmap.deduction_placeholder')} value={adjForm.label || ''} onChange={e => setAdjForm(f => ({...f, label:e.target.value}))}
              style={{ width:'100%', background:'var(--surface2)', border:'1px solid var(--border)', borderRadius:'var(--r-sm)', color:'var(--text)', fontSize:'11px', padding:'4px 6px', marginBottom:'4px', outline:'none', boxSizing:'border-box', fontFamily:'var(--font-ui)' }} />
            <div style={{ display:'flex', gap:'4px' }}>
              <input type="number" min="0.5" step="0.5" placeholder={t('roadmap.days_placeholder')} value={adjForm.days_off || ''} onChange={e => setAdjForm(f => ({...f, days_off:e.target.value}))}
                style={{ flex:1, background:'var(--surface2)', border:'1px solid var(--border)', borderRadius:'var(--r-sm)', color:'var(--text)', fontSize:'11px', padding:'4px 6px', outline:'none', fontFamily:'var(--font-mono)' }} />
              <button onClick={() => addAdjustment(q.quarter)} disabled={adjSaving}
                style={{ background:'var(--accent)', border:'none', borderRadius:'var(--r-sm)', color:'white', fontSize:'10px', padding:'4px 8px', cursor:'pointer', fontFamily:'var(--font-ui)' }}>
                {adjSaving ? '...' : 'OK'}
              </button>
            </div>
          </div>
        )}
      </div>
      <div style={{ padding:'10px', minHeight:'180px' }}>
        {q.tasks.length === 0
          ? <div style={{ padding:'20px', textAlign:'center', color:'var(--text-dim)', fontSize:'12px' }}>{t('roadmap.no_tasks')}</div>
          : q.tasks.map(task => (
            <div key={task.id} style={{ background:'var(--surface2)', border:'1px solid var(--border-subtle)', borderLeft:`2px solid ${TC[task.type]}`, borderRadius:'var(--r-md)', padding:'9px 10px', marginBottom:'7px' }}>
              <div style={{ fontSize:'12px', fontWeight:500, marginBottom:'5px', lineHeight:1.4 }}>{task.name}</div>
              <div style={{ display:'flex', alignItems:'center', gap:'6px' }}>
                <span style={{ fontSize:'10px', padding:'1px 5px', borderRadius:'3px', fontFamily:'var(--font-mono)', background:TB[task.type], color:TC[task.type], border:`1px solid ${TBR[task.type]}` }}>
                  {task.type==='product'?'PROD':task.type==='tech'?'TECH':'RISK'}
                </span>
                {task.product_color && <div style={{ width:'5px', height:'5px', borderRadius:'50%', background:task.product_color }} />}
                <span style={{ fontSize:'11px', color:'var(--text-muted)', flex:1, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{task.product_name || '—'}</span>
                <span style={{ fontSize:'11px', fontFamily:'var(--font-mono)', color:'var(--text-dim)' }}>★{Number(task.score||0).toFixed(1)}</span>
              </div>
            </div>
          ))
        }
      </div>
    </div>
  )
}
