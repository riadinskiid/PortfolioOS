import { useState, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api.js'
import { calcProductScore, calcTechScore, calcRiskScore, canWrite, getEffectiveScore } from '../lib/score.js'
import { Spinner, Empty, ScoreChip, Banner, Modal, Input, Textarea, Select, Btn, toast } from '../components/ui.jsx'

const TC  = { product:'#fb923c', tech:'#fbbf24', risk:'#f87171' }
const TB  = { product:'var(--orange-bg)', tech:'var(--yellow-bg)', risk:'var(--red-bg)' }
const TBR = { product:'rgba(249,115,22,.25)', tech:'rgba(245,158,11,.25)', risk:'rgba(239,68,68,.25)' }
const TL  = { product:'ПРОДУКТ', tech:'ТЕХДОЛГ', risk:'РИСК' }

export function UnifiedPage({ user, products }) {
  const [tasks, setTasks]     = useState([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter]   = useState('all')
  const [prodFilter, setProdFilter] = useState('all')
  const [editTask, setEditTask]     = useState(null)
  const userCanWrite = canWrite(user?.role)
  const { t } = useTranslation()

  const load = () => {
    setLoading(true)
    api.unified().then(r => setTasks(r.data)).finally(() => setLoading(false))
  }
  useEffect(load, [])

  const filtered = tasks
    .filter(t => filter === 'all' || t.type === filter)
    .filter(t => prodFilter === 'all' || (prodFilter === 'none' ? !t.product_id : String(t.product_id) === prodFilter))

  const productList = [...new Map(tasks.filter(t => t.product_id).map(t => [t.product_id, { id: t.product_id, name: t.product_name, color: t.product_color }])).values()]

  return (
    <div style={{ flex:1, overflowY:'auto' }}>
      {/* Header */}
      <div style={{ padding:'20px 28px 16px', borderBottom:'1px solid var(--border)', position:'sticky', top:0, background:'var(--bg)', zIndex:10 }}>
        <div style={{ display:'flex', alignItems:'center', gap:'16px', flexWrap:'wrap' }}>
          <div style={{ flex:1, minWidth:'200px' }}>
            <div style={{ fontSize:'22px', fontWeight:700, letterSpacing:'-.4px' }}>{t('unified.title')}</div>
            <div style={{ fontSize:'12px', color:'var(--text-muted)', marginTop:'2px', fontFamily:'var(--font-mono)' }}>
              {t('unified.subtitle')}
            </div>
          </div>

          {/* Product filter */}
          <select value={prodFilter} onChange={e => setProdFilter(e.target.value)}
            style={{ background:'var(--surface2)', border:'1px solid var(--border)', borderRadius:'var(--r-md)', color:'var(--text)', fontSize:'12px', padding:'5px 28px 5px 10px', fontFamily:'var(--font-ui)', outline:'none', appearance:'none', cursor:'pointer', backgroundImage:`url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8' viewBox='0 0 12 8'%3E%3Cpath fill='%2364748b' d='M1 1l5 5 5-5'/%3E%3C/svg%3E")`, backgroundRepeat:'no-repeat', backgroundPosition:'right 8px center' }}>
            <option value="all">{t('unified.all_products')}</option>
            <option value="none">{t('unified.no_product')}</option>
            {productList.map(p => <option key={p.id} value={String(p.id)}>{p.name}</option>)}
          </select>

          {/* Type filter tabs */}
          <div style={{ display:'flex', gap:'2px', background:'var(--surface)', border:'1px solid var(--border)', borderRadius:'var(--r-lg)', padding:'3px' }}>
            {[['all',t('unified.type_all')],['product',t('unified.type_product')],['tech',t('unified.type_tech')],['risk',t('unified.type_risk')]].map(([v,l]) => (
              <button key={v} onClick={() => setFilter(v)} style={{ padding:'5px 12px', borderRadius:'var(--r-md)', border:'none', cursor:'pointer', background: filter===v ? 'var(--surface2)' : 'transparent', color: filter===v ? (v==='all' ? 'var(--text)' : TC[v]) : 'var(--text-muted)', fontSize:'12px', fontFamily:'var(--font-ui)', fontWeight:500, transition:'all .15s' }}>{l}</button>
            ))}
          </div>
        </div>
      </div>

      <div style={{ padding:'24px 28px' }}>
        <Banner type="warning">
          <span style={{ fontSize:'14px', flexShrink:0 }}>&#9881;</span>
          <span><strong style={{ color:'var(--yellow)' }}>{t('unified.manual_mode')}</strong> {t('unified.banner')}</span>
        </Banner>

        <div style={{ marginTop:'20px' }}>
          {loading ? (
            <div style={{ display:'flex', justifyContent:'center', padding:'64px' }}><Spinner size="lg" /></div>
          ) : filtered.length === 0 ? (
            <Empty icon="&#128237;" title={t('unified.no_tasks')} sub={t('unified.no_tasks_sub')} />
          ) : (
            <div style={{ border:'1px solid var(--border)', borderRadius:'var(--r-xl)', overflow:'hidden', animation:'fadeUp .2s ease' }}>
              <table style={{ width:'100%', borderCollapse:'collapse', fontSize:'13px' }}>
                <thead>
                  <tr style={{ background:'var(--surface2)' }}>
                    {[t('unified.headers.num'),t('unified.headers.jira'),t('unified.headers.task'),t('unified.headers.product'),t('unified.headers.lat'),t('unified.headers.version'),t('unified.headers.type'),t('unified.headers.links'),t('unified.headers.score')].map((h,i) => (
                      <th key={h} style={{ padding:'10px 12px', color:'var(--text-muted)', fontWeight:600, fontSize:'10.5px', textTransform:'uppercase', letterSpacing:'0.07em', textAlign: i===0 || i>=6 ? 'center' : 'left', borderBottom:'1px solid var(--border)', whiteSpace:'nowrap' }}>{h}</th>
                    ))}
                    {userCanWrite && <th style={{ padding:'10px 12px', borderBottom:'1px solid var(--border)' }}></th>}
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((t,i) => (
                    <TaskRow key={t.id} task={t} rank={i+1} onEdit={userCanWrite ? () => setEditTask(t) : null} />
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {editTask && (
        <UnifiedEditModal
          open={!!editTask}
          task={editTask}
          products={products}
          onClose={() => setEditTask(null)}
          onSaved={() => { setEditTask(null); load() }}
        />
      )}
    </div>
  )
}

function TaskRow({ task: t, rank, onEdit }) {
  const effectiveScore = t.effective_score ?? t.score ?? 0
  const hasBoost = t.blocker_boost > 0
  const hasBlocks = t.blocks?.length > 0
  const isBlocked = t.blocked_by?.length > 0

  return (
    <tr style={{ borderBottom:'1px solid var(--border-subtle)' }}
      onMouseEnter={e => e.currentTarget.style.background='var(--surface2)'}
      onMouseLeave={e => e.currentTarget.style.background='transparent'}>

      {/* # */}
      <td style={{ padding:'11px 12px', textAlign:'center', fontFamily:'var(--font-mono)', fontSize:'11px', color:'var(--text-dim)' }}>{rank}</td>

      {/* JIRA key */}
      <td style={{ padding:'11px 12px' }}>
        {t.jira_key ? (
          <a href={t.jira_url || '#'} target="_blank" rel="noopener noreferrer"
            style={{ fontSize:'11px', fontFamily:'var(--font-mono)', color:'var(--accent-hover)', textDecoration:'none', padding:'2px 6px', background:'var(--accent-glow)', borderRadius:'3px', border:'1px solid rgba(99,102,241,.25)' }}
            onMouseEnter={e => e.currentTarget.style.textDecoration='underline'}
            onMouseLeave={e => e.currentTarget.style.textDecoration='none'}>
            {t.jira_key}
          </a>
        ) : (
          <span style={{ fontSize:'11px', color:'var(--text-dim)' }}>—</span>
        )}
      </td>

      {/* Task name + description + JIRA type */}
      <td style={{ padding:'11px 12px', maxWidth:'280px' }}>
        <div style={{ fontWeight:500 }}>{t.name}</div>
        <div style={{ display:'flex', gap:'6px', marginTop:'2px', flexWrap:'wrap' }}>
          {t.jira_issue_type && (
            <span style={{ fontSize:'10px', padding:'1px 5px', borderRadius:'3px', background:'var(--surface2)', color:'var(--text-muted)', border:'1px solid var(--border-subtle)', fontFamily:'var(--font-mono)' }}>{t.jira_issue_type}</span>
          )}
          {t.description && <span style={{ fontSize:'12px', color:'var(--text-muted)' }}>{t.description.slice(0,60)}{t.description.length>60?'...':''}</span>}
        </div>
      </td>

      {/* Product */}
      <td style={{ padding:'11px 12px' }}>
        {t.product_name ? (
          <div style={{ display:'flex', alignItems:'center', gap:'6px' }}>
            <div style={{ width:'6px', height:'6px', borderRadius:'50%', background:t.product_color, flexShrink:0 }} />
            <span style={{ fontSize:'12px', color:'var(--text-muted)' }}>{t.product_name}</span>
          </div>
        ) : (
          <span style={{ fontSize:'11px', color:'var(--text-dim)', fontStyle:'italic' }}>—</span>
        )}
      </td>

      {/* LAT */}
      <td style={{ padding:'11px 12px' }}>
        {t.jira_lat ? (
          <span style={{ fontSize:'11px', color:'var(--text-muted)', fontFamily:'var(--font-mono)' }}>{t.jira_lat}</span>
        ) : <span style={{ fontSize:'11px', color:'var(--text-dim)' }}>—</span>}
      </td>

      {/* Fix Version */}
      <td style={{ padding:'11px 12px' }}>
        {t.jira_fix_version ? (
          <span style={{ fontSize:'11px', padding:'2px 6px', borderRadius:'3px', background:'rgba(56,189,248,.1)', color:'#7dd3fc', border:'1px solid rgba(56,189,248,.2)', fontFamily:'var(--font-mono)', fontWeight:500 }}>{t.jira_fix_version}</span>
        ) : (t.quarter ? (
          <span style={{ fontSize:'11px', color:'var(--text-muted)', fontFamily:'var(--font-mono)' }}>{t.quarter}</span>
        ) : <span style={{ fontSize:'11px', color:'var(--text-dim)' }}>—</span>)}
      </td>

      {/* Type */}
      <td style={{ padding:'11px 12px', textAlign:'center' }}>
        <span style={{ fontSize:'10px', padding:'2px 7px', borderRadius:'4px', fontFamily:'var(--font-mono)', fontWeight:600, textTransform:'uppercase', letterSpacing:'0.05em', background:TB[t.type], color:TC[t.type], border:`1px solid ${TBR[t.type]}` }}>
          {TL[t.type]}
        </span>
      </td>

      {/* Links / Blockers */}
      <td style={{ padding:'11px 12px', textAlign:'center' }}>
        <div style={{ display:'flex', gap:'4px', justifyContent:'center', flexWrap:'wrap' }}>
          {hasBlocks && (
            <span title={`Блокирует ${t.blocks.length} задач(у)`} style={{ fontSize:'10px', padding:'1px 5px', borderRadius:'3px', background:'rgba(239,68,68,.12)', color:'#f87171', border:'1px solid rgba(239,68,68,.25)', fontFamily:'var(--font-mono)', fontWeight:600, cursor:'default' }}>
              &#x25B6; {t.blocks.length}
            </span>
          )}
          {isBlocked && (
            <span title={`Заблокирована ${t.blocked_by.length} задач(ей)`} style={{ fontSize:'10px', padding:'1px 5px', borderRadius:'3px', background:'rgba(245,158,11,.12)', color:'#fbbf24', border:'1px solid rgba(245,158,11,.25)', fontFamily:'var(--font-mono)', fontWeight:600, cursor:'default' }}>
              &#x25C0; {t.blocked_by.length}
            </span>
          )}
          {!hasBlocks && !isBlocked && <span style={{ fontSize:'11px', color:'var(--text-dim)' }}>—</span>}
        </div>
      </td>

      {/* Score */}
      <td style={{ padding:'11px 12px', textAlign:'center' }}>
        <div style={{ display:'flex', flexDirection:'column', alignItems:'center', gap:'2px' }}>
          <ScoreChip score={effectiveScore} type={t.type} />
          {hasBoost && (
            <span title={`Буст от блокируемых задач: +${t.blocker_boost.toFixed(1)}`} style={{ fontSize:'9px', color:'var(--green)', fontFamily:'var(--font-mono)', fontWeight:600 }}>+{t.blocker_boost.toFixed(1)}</span>
          )}
        </div>
      </td>

      {/* Edit */}
      {onEdit && (
        <td style={{ padding:'11px 12px', textAlign:'right' }}>
          <button onClick={onEdit} title="Редактировать" style={{ background:'none', border:'none', cursor:'pointer', fontSize:'13px', padding:'4px 7px', borderRadius:'var(--r-sm)', transition:'background .1s', fontFamily:'var(--font-ui)', color:'var(--accent-hover)' }}>&#9998;</button>
        </td>
      )}
    </tr>
  )
}

/* ── Unified Edit Modal ───────────────────────────────────────────── */
function UnifiedEditModal({ open, task: initTask, products, onClose, onSaved }) {
  const { t } = useTranslation()
  const [form, setForm] = useState({})
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!initTask || !open) return
    setForm({
      name: initTask.name,
      description: initTask.description || '',
      product_id: initTask.product_id || '',
      confidence: initTask.confidence, money: initTask.money, audience: initTask.audience,
      reputation: initTask.reputation, impact: initTask.impact, effort: initTask.effort,
      frequency: initTask.frequency, applications: initTask.applications,
      tech_confidence: initTask.tech_confidence, tech_impact: initTask.tech_impact,
      product_score: initTask.product_score, tech_effort: initTask.tech_effort,
      damage: initTask.damage, risk_confidence: initTask.risk_confidence,
      risk_effort: initTask.risk_effort, time_to_trigger: initTask.time_to_trigger || 12,
      urgency_coeff: initTask.urgency_coeff || 1,
      actual_effort: initTask.actual_effort ?? '',
    })
  }, [initTask, open])

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }))
  const n = k => parseFloat(form[k]) || 0

  const previewScore = () => {
    if (!initTask) return 0
    if (initTask.type === 'product') return calcProductScore({ confidence:n('confidence'), money:n('money'), audience:n('audience'), reputation:n('reputation'), impact:n('impact'), effort:n('effort')||1 }).toFixed(2)
    if (initTask.type === 'tech') return calcTechScore({ frequency:n('frequency'), applications:n('applications'), tech_confidence:n('tech_confidence'), tech_impact:n('tech_impact'), tech_effort:n('tech_effort')||1 }).toFixed(2)
    return calcRiskScore({ damage:n('damage'), risk_confidence:n('risk_confidence'), risk_effort:n('risk_effort')||1, time_to_trigger:n('time_to_trigger')||12, urgency_coeff:n('urgency_coeff')||1 }).toFixed(2)
  }

  const save = async () => {
    setSaving(true)
    try {
      const body = { ...form, changed_by: 'user' }
      if (body.product_id === '' || body.product_id === 'none') body.product_id = null
      else body.product_id = parseInt(body.product_id, 10)
      if (body.actual_effort === '') body.actual_effort = null
      await api.taskDirect.update(initTask.id, body)
      toast(t('unified.task_updated'))
      onSaved()
    } catch (e) { toast(e.message, 'error') } finally { setSaving(false) }
  }

  if (!initTask) return null
  const type = initTask.type
  const scoreVal = parseFloat(previewScore())
  const scoreColor = scoreVal > 100 ? 'var(--green)' : scoreVal > 20 ? 'var(--yellow)' : 'var(--text-muted)'
  const FORMULAS = { product:'S = (C% x M x A x R x I) / E', tech:'S = (F x A x C x I) / E', risk:'S = (D x C x U) / (E x T)' }
  const jiraScore = initTask.jira_rice_score

  return (
    <Modal open={open} onClose={onClose} title={t('unified.edit_task')} subtitle={initTask.jira_key ? `${initTask.jira_key} — ${initTask.name}` : initTask.name} width={600}>
      {/* JIRA info bar */}
      {initTask.jira_key && (
        <div style={{ background:'rgba(99,102,241,.06)', border:'1px solid rgba(99,102,241,.2)', borderRadius:'var(--r-lg)', padding:'10px 14px', marginBottom:'16px', display:'flex', alignItems:'center', gap:'12px', fontSize:'12px', flexWrap:'wrap' }}>
          <a href={initTask.jira_url || '#'} target="_blank" rel="noopener noreferrer" style={{ color:'var(--accent-hover)', fontFamily:'var(--font-mono)', fontWeight:600, textDecoration:'none' }}>{initTask.jira_key}</a>
          {initTask.jira_issue_type && <span style={{ color:'var(--text-muted)' }}>{initTask.jira_issue_type}</span>}
          {initTask.jira_lat && <span style={{ color:'var(--text-muted)' }}>LAT: {initTask.jira_lat}</span>}
          {initTask.jira_fix_version && <span style={{ color:'#7dd3fc', fontFamily:'var(--font-mono)' }}>{initTask.jira_fix_version}</span>}
          {jiraScore != null && <span style={{ marginLeft:'auto', color:'var(--text-muted)' }}>JIRA RICE: <strong style={{ color:'var(--accent-hover)' }}>{jiraScore}</strong></span>}
        </div>
      )}

      {/* Score preview */}
      <div style={{ background:'var(--surface2)', border:'1px solid var(--border-subtle)', borderRadius:'var(--r-lg)', padding:'12px 16px', marginBottom:'18px', display:'flex', alignItems:'center', gap:'14px' }}>
        <div>
          <div style={{ fontSize:'10px', color:'var(--text-muted)', textTransform:'uppercase', letterSpacing:'0.07em', fontWeight:600, marginBottom:'3px' }}>{t('unified.rice_score')}</div>
          <div style={{ fontSize:'26px', fontWeight:700, fontFamily:'var(--font-mono)', color:scoreColor, letterSpacing:'-1px', lineHeight:1 }}>{scoreVal > 0 ? previewScore() : '—'}</div>
        </div>
        <div style={{ width:'1px', height:'36px', background:'var(--border)', flexShrink:0 }} />
        <div style={{ fontSize:'11px', color:'var(--text-muted)', lineHeight:1.6 }}>
          <div style={{ fontFamily:'var(--font-mono)', color:'var(--accent-hover)', marginBottom:'2px' }}>{FORMULAS[type]}</div>
          {initTask.manual_override === 1 && <span style={{ fontSize:'10px', padding:'1px 5px', borderRadius:'3px', background:'rgba(99,102,241,.15)', color:'var(--accent-hover)', border:'1px solid rgba(99,102,241,.3)', fontFamily:'var(--font-mono)' }}>{t('unified.manual_override')}</span>}
        </div>
        {initTask.blocker_boost > 0 && (
          <div style={{ marginLeft:'auto', textAlign:'right' }}>
            <div style={{ fontSize:'10px', color:'var(--text-muted)', textTransform:'uppercase', letterSpacing:'0.07em', fontWeight:600, marginBottom:'3px' }}>{t('unified.blocker_boost_label')}</div>
            <div style={{ fontSize:'18px', fontWeight:700, fontFamily:'var(--font-mono)', color:'var(--green)', lineHeight:1 }}>+{initTask.blocker_boost.toFixed(1)}</div>
          </div>
        )}
      </div>

      {/* Product assignment */}
      <div style={{ marginBottom:'16px' }}>
        <Select label={t('unified.product_label')} value={form.product_id || 'none'} onChange={e => set('product_id', e.target.value)}
          options={[{ value:'none', label:t('unified.no_product_option') }, ...(products || []).filter(p => !p.archived).map(p => ({ value:String(p.id), label:p.name }))]} />
      </div>

      <div style={{ display:'flex', flexDirection:'column', gap:'14px' }}>
        <Input label={t('unified.name')} value={form.name || ''} onChange={e => set('name', e.target.value)} />
        <Textarea label={t('unified.description')} rows={4} value={form.description || ''} onChange={e => set('description', e.target.value)} />
        {(initTask.status === 'done' || initTask.status === 'in-progress') && (
          <Input label={t('unified.actual_effort')} type="number" min="0" step="0.5" placeholder="—" value={form.actual_effort} onChange={e => set('actual_effort', e.target.value === '' ? '' : +e.target.value)} hint={t('unified.actual_effort_hint')} />
        )}
        {type === 'product' && <>
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr 1fr', gap:'10px' }}>
            <Select label="Confidence %" value={String(form.confidence)} onChange={e => set('confidence', +e.target.value)} options={[{value:'100',label:'100%'},{value:'80',label:'80%'},{value:'50',label:'50%'},{value:'10',label:'10%'}]} />
            <Input label="Money (M)" type="number" min="0" step="0.1" value={form.money || ''} onChange={e => set('money', +e.target.value)} />
            <Input label="Audience (A)" type="number" min="0" value={form.audience || ''} onChange={e => set('audience', +e.target.value)} />
          </div>
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr 1fr', gap:'10px' }}>
            <Select label="Reputation (R)" value={String(form.reputation)} onChange={e => set('reputation', +e.target.value)} options={[{value:'2',label:'2.0'},{value:'1.5',label:'1.5'},{value:'1',label:'1.0'},{value:'0.5',label:'0.5'}]} />
            <Select label="Impact (I)" value={String(form.impact)} onChange={e => set('impact', +e.target.value)} options={[{value:'3',label:'3'},{value:'2',label:'2'},{value:'1',label:'1'},{value:'0.25',label:'0.25'}]} />
            <Input label="Effort (E, дней)" type="number" min="0.1" value={form.effort || ''} onChange={e => set('effort', +e.target.value)} />
          </div>
        </>}
        {type === 'tech' && <>
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr 1fr', gap:'10px' }}>
            <Input label="Frequency (F)" type="number" min="0" value={form.frequency || ''} onChange={e => set('frequency', +e.target.value)} />
            <Input label="Applications (A)" type="number" min="0" value={form.applications || ''} onChange={e => set('applications', +e.target.value)} />
            <Select label="Confidence (C)" value={String(form.tech_confidence)} onChange={e => set('tech_confidence', +e.target.value)} options={[{value:'3',label:'3'},{value:'2',label:'2'},{value:'1',label:'1'}]} />
          </div>
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr 1fr', gap:'10px' }}>
            <Select label="Impact (I)" value={String(form.tech_impact)} onChange={e => set('tech_impact', +e.target.value)} options={[{value:'3',label:'3'},{value:'2',label:'2'},{value:'1',label:'1'}]} />
            <Input label="Product Score" type="number" min="0" value={form.product_score || ''} onChange={e => set('product_score', +e.target.value)} />
            <Input label="Effort (E, дней)" type="number" min="0.1" value={form.tech_effort || ''} onChange={e => set('tech_effort', +e.target.value)} />
          </div>
        </>}
        {type === 'risk' && <>
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr 1fr', gap:'10px' }}>
            <Select label="Damage (D)" value={String(form.damage)} onChange={e => set('damage', +e.target.value)} options={[{value:'10',label:'10 — Экзист.'},{value:'3',label:'3 — Большой'},{value:'2',label:'2 — Средний'},{value:'1',label:'1 — Небольшой'}]} />
            <Select label="Confidence (C)" value={String(form.risk_confidence)} onChange={e => set('risk_confidence', +e.target.value)} options={[{value:'3',label:'3 — Вопрос вр.'},{value:'1',label:'1 — 50/50'},{value:'0.5',label:'0.5 — Возможно'}]} />
            <Input label="Effort (E, дней)" type="number" min="0.1" value={form.risk_effort || ''} onChange={e => set('risk_effort', +e.target.value)} />
          </div>
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:'10px' }}>
            <Input label="Время до срабатывания T (мес.)" type="number" min="0.1" step="0.5" value={form.time_to_trigger || ''} onChange={e => set('time_to_trigger', +e.target.value)} />
            <Select label="Коэф. срочности U" value={String(form.urgency_coeff)} onChange={e => set('urgency_coeff', +e.target.value)} options={[{value:'2',label:'2.0 — Критически'},{value:'1.5',label:'1.5 — Срочно'},{value:'1',label:'1.0 — Стандарт'},{value:'0.5',label:'0.5 — Не срочно'}]} />
          </div>
        </>}
      </div>

      <div style={{ display:'flex', justifyContent:'flex-end', gap:'10px', marginTop:'24px', paddingTop:'20px', borderTop:'1px solid var(--border-subtle)' }}>
        <Btn onClick={onClose}>{t('common.cancel')}</Btn>
        <Btn variant="primary" onClick={save} disabled={saving}>{saving ? t('common.saving') : t('unified.save_changes')}</Btn>
      </div>
    </Modal>
  )
}
