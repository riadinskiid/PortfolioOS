import { useState, useEffect, useCallback } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api.js'
import { calcProductScore, calcTechScore, calcRiskScore, canWrite, canManage } from '../lib/score.js'
import { CritBadge, ScoreBar, Btn, Input, Select, Textarea, Modal, Empty, Spinner, StatusDot, Banner, toast, useConfirm } from '../components/ui.jsx'

const TAB_LABEL_KEYS={product:'product_tasks',tech:'tech_tasks',risk:'risk_tasks'}
const TABS=[{key:'product',icon:'📋',color:'#fb923c'},{key:'tech',icon:'🔧',color:'#fbbf24'},{key:'risk',icon:'⚠️',color:'#f87171'}]
const TC={product:'#fb923c',tech:'#fbbf24',risk:'#f87171'}
const TB={product:'var(--orange-bg)',tech:'var(--yellow-bg)',risk:'var(--red-bg)'}
const TBR={product:'rgba(249,115,22,.25)',tech:'rgba(245,158,11,.25)',risk:'rgba(239,68,68,.25)'}
const IBTN={background:'none',border:'none',cursor:'pointer',fontSize:'13px',padding:'4px 7px',borderRadius:'var(--r-sm)',transition:'background .1s',fontFamily:'var(--font-ui)'}

export function ProductPage({products,onRefresh,user}) {
  const { t } = useTranslation()
  const {id}=useParams(); const navigate=useNavigate()
  const product=products.find(p=>String(p.id)===id)
  const role=user?.role||'viewer'
  const userCanWrite=canWrite(role)
  const userCanManage=canManage(role)
  const [tab,setTab]=useState('product')
  const [tasks,setTasks]=useState([])
  const [loading,setLoading]=useState(true)
  const [taskModal,setTaskModal]=useState(false)
  const [editModal,setEditModal]=useState(false)
  const [editTask,setEditTask]=useState(null)
  const {confirm,ConfirmDialog}=useConfirm()

  const loadTasks=useCallback(async()=>{
    if(!id) return; setLoading(true)
    try{const r=await api.tasks.list(id);setTasks(r.data)}finally{setLoading(false)}
  },[id])
  useEffect(()=>{loadTasks()},[loadTasks])

  const tabTasks=tasks.filter(task=>task.type===tab).sort((a,b)=>(b.score||0)-(a.score||0))

  const handleDelete=async(task)=>{
    const ok=await confirm(t('product_page.delete_confirm',{name:task.name})); if(!ok) return
    await api.tasks.delete(id,task.id); toast(t('product_page.task_deleted')); loadTasks(); onRefresh()
  }
  const handleStatus=async(task,status)=>{
    await api.tasks.update(id,task.id,{status}); toast(status==='done'?`✅ ${t('common.done')}`:t('product_page.status_updated')); loadTasks(); onRefresh()
  }

  if(!product) return <div style={{flex:1,display:'flex',alignItems:'center',justifyContent:'center'}}><Empty icon="🔍" title={t('product_page.product_not_found')} action={<Btn onClick={()=>navigate('/portfolio')}>{t('product_page.to_portfolio')}</Btn>}/></div>

  return (
    <div style={{flex:1,overflowY:'auto',display:'flex',flexDirection:'column'}}>
      <div style={{padding:'16px 28px 0',borderBottom:'1px solid var(--border)',position:'sticky',top:0,background:'var(--bg)',zIndex:10}}>
        <div style={{display:'flex',alignItems:'center',gap:'12px',marginBottom:'14px'}}>
          <button onClick={()=>navigate('/portfolio')} style={{background:'none',border:'none',color:'var(--text-muted)',cursor:'pointer',fontSize:'12px',fontFamily:'var(--font-ui)'}}>{t('product_page.portfolio')}</button>
          <span style={{color:'var(--border)'}}>/</span>
          <div style={{width:'26px',height:'26px',borderRadius:'var(--r-md)',background:product.color+'20',color:product.color,display:'flex',alignItems:'center',justifyContent:'center',fontFamily:'var(--font-mono)',fontSize:'10px',fontWeight:700}}>{product.icon}</div>
          <div style={{flex:1,fontWeight:700,fontSize:'16px',letterSpacing:'-.3px'}}>{product.name}</div>
          {product.roadmap_owner&&<span style={{fontSize:'11px',color:'var(--text-muted)',fontFamily:'var(--font-mono)'}}>👤 {product.roadmap_owner}</span>}
          <CritBadge value={product.criticality}/>
          {userCanManage && <Btn size="sm" onClick={()=>setEditModal(true)}>{t('common.edit')}</Btn>}
          {userCanWrite && <Btn variant="primary" size="sm" onClick={()=>setTaskModal(true)}>{t('product_page.add_task')}</Btn>}
        </div>
        <div style={{display:'flex',gap:'2px'}}>
          {TABS.map(tabItem=>{
            const cnt=tasks.filter(tk=>tk.type===tabItem.key).length
            const active=tab===tabItem.key
            return(
              <button key={tabItem.key} onClick={()=>setTab(tabItem.key)} style={{padding:'10px 18px',fontSize:'13px',cursor:'pointer',color:active?TC[tabItem.key]:'var(--text-muted)',borderBottom:active?`2px solid ${TC[tabItem.key]}`:'2px solid transparent',marginBottom:'-1px',background:'transparent',border:'none',fontFamily:'var(--font-ui)',fontWeight:500,borderRadius:'var(--r-sm) var(--r-sm) 0 0',display:'flex',alignItems:'center',gap:'7px',transition:'all .15s'}}
                onMouseEnter={e=>{if(!active){e.currentTarget.style.color='var(--text)';e.currentTarget.style.background='var(--surface2)'}}}
                onMouseLeave={e=>{if(!active){e.currentTarget.style.color='var(--text-muted)';e.currentTarget.style.background='transparent'}}}
              >
                {tabItem.icon} {t(`product_page.${TAB_LABEL_KEYS[tabItem.key]}`)}
                <span style={{fontSize:'11px',padding:'1px 6px',borderRadius:'4px',background:active?TB[tabItem.key]:'var(--surface2)',color:active?TC[tabItem.key]:'var(--text-muted)',border:active?`1px solid ${TBR[tabItem.key]}`:'1px solid var(--border-subtle)'}}>{cnt}</span>
              </button>
            )
          })}
        </div>
      </div>

      <div style={{padding:'24px 28px',flex:1}}>
        {loading?<div style={{display:'flex',justifyContent:'center',padding:'64px'}}><Spinner size="lg"/></div>
        :tabTasks.length===0?<Empty icon={tab==='product'?'📋':tab==='tech'?'🔧':'⚠️'} title={t('product_page.backlog_empty',{label:t(`product_page.${TAB_LABEL_KEYS[tab]}`)})} sub={userCanWrite?t('product_page.add_first'):t('product_page.no_tasks_yet')} action={userCanWrite?<Btn variant="primary" onClick={()=>setTaskModal(true)}>{t('product_page.add_task_btn')}</Btn>:null}/>
        :<TaskTable t={t} tasks={tabTasks} type={tab} onDelete={userCanManage?handleDelete:null} onStatus={userCanWrite?handleStatus:null} onEdit={userCanWrite?(taskRow=>{setEditTask(taskRow);setEditModal(true)}):null}/>}
      </div>

      {taskModal&&<TaskFormModal open={taskModal} onClose={()=>setTaskModal(false)} productId={id} defaultType={tab} onSaved={()=>{setTaskModal(false);loadTasks();onRefresh()}}/>}
      {editModal&&!editTask&&<EditProductModal open={editModal} onClose={()=>{setEditModal(false)}} product={product} onSaved={()=>{setEditModal(false);onRefresh()}}/>}
      {editModal&&editTask&&<EditTaskModal open={editModal} onClose={()=>{setEditModal(false);setEditTask(null)}} task={editTask} productId={id} onSaved={()=>{setEditModal(false);setEditTask(null);loadTasks();onRefresh()}}/>}
      <ConfirmDialog/>
    </div>
  )
}

/* ── Task Table ─────────────────────────────────────────────────────── */
function TaskTable({t,tasks,type,onDelete,onStatus,onEdit}) {
  const maxScore=Math.max(...tasks.map(task=>task.score||0),1)
  const hdrs={product:['Conf%','Money','Audience','Reput.','Impact','Effort'],tech:['Freq','Apps','Conf','Impact','ΣP','Effort'],risk:['Damage','Conf','T(мес)','U-коэф','Effort']}
  const hasActions=!!(onEdit||onStatus||onDelete)
  return(
    <div style={{border:'1px solid var(--border)',borderRadius:'var(--r-xl)',overflow:'hidden',animation:'fadeUp .2s ease'}}>
      <table style={{width:'100%',borderCollapse:'collapse',fontSize:'13px'}}>
        <thead>
          <tr style={{background:'var(--surface2)'}}>
            <th style={TH}>№</th>
            <th style={{...TH,textAlign:'left'}}>Задача</th>
            {hdrs[type].map(c=><th key={c} style={{...TH,textAlign:'right'}}>{c}</th>)}
            <th style={{...TH,textAlign:'right',minWidth:'130px'}}>Score ↓</th>
            {hasActions && <th style={TH}></th>}
          </tr>
        </thead>
        <tbody>
          {tasks.map((task,i)=>(
            <TaskRow key={task.id} t={t} task={task} rank={i+1} type={type} maxScore={maxScore} onDelete={onDelete} onStatus={onStatus} onEdit={onEdit}/>
          ))}
        </tbody>
      </table>
    </div>
  )
}
const TH={padding:'10px 14px',color:'var(--text-muted)',fontWeight:600,fontSize:'10.5px',textTransform:'uppercase',letterSpacing:'0.07em',textAlign:'center',borderBottom:'1px solid var(--border)'}
const M=({children})=><span style={{fontFamily:'var(--font-mono)',fontSize:'12px',color:'var(--text-muted)'}}>{children}</span>

function TaskRow({t,task,rank,type,maxScore,onDelete,onStatus,onEdit}) {
  const score=task.score||0; const isDone=task.status==='done'; const isPending=task.status==='pending_approval'
  const cells={
    product:[<M key="c">{task.confidence}%</M>,<M key="m">{task.money}M</M>,<M key="a">{task.audience}K</M>,<RepL key="r" v={task.reputation}/>,<ImpL key="i" v={task.impact}/>,<M key="e">{task.effort}д</M>],
    tech:[<M key="f">{task.frequency}</M>,<M key="a">{task.applications}</M>,<TcL key="c" v={task.tech_confidence}/>,<TiL key="i" v={task.tech_impact}/>,<M key="p">{task.product_score||0}</M>,<M key="e">{task.tech_effort}д</M>],
    risk:[<DmgL key="d" v={task.damage}/>,<RcL key="c" v={task.risk_confidence}/>,<M key="t">{task.time_to_trigger||12}</M>,<UcL key="u" v={task.urgency_coeff||1}/>,<M key="e">{task.risk_effort}д</M>],
  }
  return(
    <tr style={{borderBottom:'1px solid var(--border-subtle)',opacity:isDone?.45:1}}
      onMouseEnter={e=>e.currentTarget.style.background='var(--surface2)'}
      onMouseLeave={e=>e.currentTarget.style.background='transparent'}
    >
      <td style={{padding:'11px 14px',textAlign:'center',fontFamily:'var(--font-mono)',fontSize:'11px',color:'var(--text-dim)'}}>{rank}</td>
      <td style={{padding:'11px 14px',maxWidth:'250px'}}>
        <div style={{display:'flex',alignItems:'flex-start',gap:'8px'}}>
          <div style={{marginTop:'5px',flexShrink:0}}><StatusDot status={task.status}/></div>
          <div>
            <div style={{display:'flex',alignItems:'center',gap:'6px'}}>
              <span style={{fontWeight:500,textDecoration:isDone?'line-through':'none'}}>{task.name}</span>
              {task.manual_override===1&&<span title="Параметры отредактированы вручную" style={{fontSize:'10px',padding:'1px 5px',borderRadius:'3px',background:'rgba(99,102,241,.15)',color:'var(--accent-hover)',border:'1px solid rgba(99,102,241,.3)',fontFamily:'var(--font-mono)',cursor:'default'}}>{t('product_page.manual_tag')}</span>}
              {isPending&&<span style={{fontSize:'10px',padding:'1px 5px',borderRadius:'3px',background:'var(--yellow-bg)',color:'var(--yellow)',border:'1px solid rgba(245,158,11,.3)',fontFamily:'var(--font-mono)'}}>{t('product_page.approval_tag')}</span>}
            </div>
            {task.description&&<div style={{fontSize:'12px',color:'var(--text-muted)',marginTop:'1px'}}>{task.description}</div>}
          </div>
        </div>
      </td>
      {cells[type].map((c,i)=><td key={i} style={{padding:'11px 14px',textAlign:'right'}}>{c}</td>)}
      <td style={{padding:'11px 14px',minWidth:'130px'}}><ScoreBar score={score} max={maxScore*1.1} type={type}/></td>
      {(onEdit||onStatus||onDelete) && (
        <td style={{padding:'11px 14px',textAlign:'right'}}>
          <div style={{display:'flex',gap:'3px',justifyContent:'flex-end'}}>
            {onEdit && <button onClick={()=>onEdit(task)} title="Редактировать" style={{...IBTN,color:'var(--accent-hover)'}}>✎</button>}
            {onStatus && (!isDone
              ?<button onClick={()=>onStatus(task,'done')} title="Выполнено" style={{...IBTN,color:'var(--green)'}}>✓</button>
              :<button onClick={()=>onStatus(task,'backlog')} title="Вернуть" style={{...IBTN,color:'var(--text-dim)'}}>↩</button>)}
            {onDelete && <button onClick={()=>onDelete(task)} title="Удалить" style={{...IBTN,color:'var(--red)'}}>✕</button>}
          </div>
        </td>
      )}
    </tr>
  )
}

const RepL=({v})=>{const L={0.5:'0.5',1:'1.0',1.5:'1.5',2:'2.0'},C={0.5:'var(--red)',1:'var(--text-muted)',1.5:'var(--green)',2:'#4ade80'};return<span style={{fontSize:'12px',color:C[v]||'var(--text-muted)',fontFamily:'var(--font-mono)',fontWeight:600}}>{L[v]||v}</span>}
const ImpL=({v})=>{const L={3:'Выс.',2:'Сред.',1:'Низ.',0.25:'Мин.'},C={3:'var(--green)',2:'var(--yellow)',1:'var(--text-muted)',0.25:'var(--text-dim)'};return<span style={{fontSize:'12px',color:C[v]||'var(--text-muted)'}}>{L[v]||v}</span>}
const TcL=({v})=>{const L={3:'Подтв.',2:'Данные',1:'Гипот.'},C={3:'var(--green)',2:'var(--yellow)',1:'var(--red)'};return<span style={{fontSize:'12px',color:C[v]||'var(--text-muted)'}}>{L[v]||v}</span>}
const TiL=({v})=>{const L={3:'Выс.',2:'Сред.',1:'Низ.'},C={3:'var(--green)',2:'var(--yellow)',1:'var(--text-muted)'};return<span style={{fontSize:'12px',color:C[v]||'var(--text-muted)'}}>{L[v]||v}</span>}
const DmgL=({v})=>{const L={10:'Экзист.',3:'Большой',2:'Средний',1:'Небольшой'},C={10:'var(--red)',3:'#fb923c',2:'var(--yellow)',1:'var(--text-muted)'};return<span style={{fontSize:'12px',color:C[v]||'var(--text-muted)'}}>{L[v]||v}</span>}
const RcL=({v})=>{const s=String(v),L={'3':'Вопрос вр.','1':'50/50','0.5':'Возможно'},C={'3':'var(--red)','1':'var(--yellow)','0.5':'var(--text-muted)'};return<span style={{fontSize:'12px',color:C[s]||'var(--text-muted)'}}>{L[s]||v}</span>}
const UcL=({v})=>{const c=v>=2?'var(--red)':v>=1.5?'var(--orange)':v>=1?'var(--text-muted)':'var(--green)';return<span style={{fontSize:'12px',color:c,fontFamily:'var(--font-mono)',fontWeight:600}}>×{v}</span>}

/* ── Task Form Modal (create) ────────────────────────────────────────── */
function defForm(){return{name:'',description:'',confidence:'50',money:'',audience:'',reputation:'1',impact:'1',effort:'',frequency:'',applications:'',tech_confidence:'1',tech_impact:'1',product_score:'',tech_effort:'',damage:'3',risk_confidence:'3',risk_effort:'',time_to_trigger:'12',urgency_coeff:'1'}}

function TaskFormModal({open,onClose,productId,defaultType,onSaved}){
  const { t } = useTranslation()
  const [type,setType]=useState(defaultType)
  const [form,setForm]=useState(defForm())
  const [saving,setSaving]=useState(false)
  const [errors,setErrors]=useState({})
  useEffect(()=>{setType(defaultType)},[defaultType])
  useEffect(()=>{if(!open){setForm(defForm());setErrors({})}},[open])
  const set=(k,v)=>setForm(f=>({...f,[k]:v}))
  const n=k=>parseFloat(form[k])||0

  const preview=()=>{
    if(type==='product') return calcProductScore({confidence:n('confidence'),money:n('money'),audience:n('audience'),reputation:n('reputation'),impact:n('impact'),effort:n('effort')||1}).toFixed(2)
    if(type==='tech')    return calcTechScore({frequency:n('frequency'),applications:n('applications'),tech_confidence:n('tech_confidence'),tech_impact:n('tech_impact'),tech_effort:n('tech_effort')||1}).toFixed(2)
    return calcRiskScore({damage:n('damage'),risk_confidence:n('risk_confidence'),risk_effort:n('risk_effort')||1,time_to_trigger:n('time_to_trigger')||12,urgency_coeff:n('urgency_coeff')||1}).toFixed(2)
  }

  const validate=()=>{
    const e={}
    if(!form.name.trim()) e.name=t('product_page.required_field')
    if(type==='product'&&!form.effort) e.effort=t('product_page.specify_effort')
    if(type==='tech'&&!form.tech_effort) e.tech_effort=t('product_page.specify_effort')
    if(type==='risk'&&!form.risk_effort) e.risk_effort=t('product_page.specify_effort')
    setErrors(e); return !Object.keys(e).length
  }

  const submit=async()=>{
    if(!validate()) return; setSaving(true)
    try{
      const body={type,name:form.name.trim(),description:form.description}
      if(type==='product') Object.assign(body,{confidence:+form.confidence,money:+form.money||0,audience:+form.audience||0,reputation:+form.reputation,impact:+form.impact,effort:+form.effort})
      if(type==='tech')    Object.assign(body,{frequency:+form.frequency||0,applications:+form.applications||0,tech_confidence:+form.tech_confidence,tech_impact:+form.tech_impact,product_score:+form.product_score||0,tech_effort:+form.tech_effort})
      if(type==='risk')    Object.assign(body,{damage:+form.damage,risk_confidence:+form.risk_confidence,risk_effort:+form.risk_effort,time_to_trigger:+form.time_to_trigger||12,urgency_coeff:+form.urgency_coeff||1})
      const res=await api.tasks.create(productId,body)
      if(res.needs_approval) toast(t('product_page.needs_approval'),'warning')
      else toast(t('product_page.task_added'))
      onSaved()
    }catch(e){toast(e.message,'error')}finally{setSaving(false)}
  }

  const scoreVal=parseFloat(preview())
  const scoreColor=scoreVal>100?'var(--green)':scoreVal>20?'var(--yellow)':'var(--text-muted)'
  const FORMULAS={product:'S = (C% × M × A × R × I) / E',tech:'S = (F × A × C × I) / E',risk:'S = (D × C × U) / (E × T)'}

  return(
    <Modal open={open} onClose={onClose} title={t('product_page.new_task')} subtitle={FORMULAS[type]} width={580}>
      <div style={{display:'flex',gap:'4px',background:'var(--bg)',border:'1px solid var(--border)',borderRadius:'var(--r-lg)',padding:'3px',marginBottom:'20px'}}>
        {TABS.map(tabItem=><button key={tabItem.key} onClick={()=>setType(tabItem.key)} style={{flex:1,padding:'6px',borderRadius:'var(--r-md)',border:'none',background:type===tabItem.key?'var(--surface2)':'transparent',color:type===tabItem.key?TC[tabItem.key]:'var(--text-muted)',fontSize:'12px',cursor:'pointer',fontFamily:'var(--font-ui)',fontWeight:500,transition:'all .15s'}}>{tabItem.icon} {t(`product_page.${TAB_LABEL_KEYS[tabItem.key]}`)}</button>)}
      </div>
      <div style={{background:'var(--surface2)',border:'1px solid var(--border-subtle)',borderRadius:'var(--r-lg)',padding:'14px 16px',marginBottom:'20px',display:'flex',alignItems:'center',gap:'16px'}}>
        <div>
          <div style={{fontSize:'10px',color:'var(--text-muted)',textTransform:'uppercase',letterSpacing:'0.07em',fontWeight:600,marginBottom:'4px'}}>{t('product_page.score_preview')}</div>
          <div style={{fontSize:'30px',fontWeight:700,fontFamily:'var(--font-mono)',color:scoreVal>0?scoreColor:'var(--text-dim)',letterSpacing:'-1px',lineHeight:1}}>{scoreVal>0?preview():'—'}</div>
        </div>
        <div style={{width:'1px',height:'44px',background:'var(--border)',flexShrink:0}}/>
        <div style={{fontSize:'11px',color:'var(--text-muted)',lineHeight:1.6}}>
          <div style={{fontFamily:'var(--font-mono)',color:'var(--accent-hover)',marginBottom:'3px'}}>{FORMULAS[type]}</div>
          {t('product_page.realtime_update')}
        </div>
      </div>
      <div style={{display:'flex',flexDirection:'column',gap:'14px'}}>
        <Input label={t('product_page.task_name')} placeholder={t('product_page.task_name_placeholder')} value={form.name} onChange={e=>set('name',e.target.value)} error={errors.name}/>
        <Textarea label={t('product_page.task_desc')} rows={4} placeholder={t('product_page.task_desc_placeholder')} value={form.description} onChange={e=>set('description',e.target.value)}/>
        {type==='product'&&<>
          <div style={{display:'grid',gridTemplateColumns:'1fr 1fr 1fr',gap:'12px'}}>
            <Select label="Confidence (C%)" value={form.confidence} onChange={e=>set('confidence',e.target.value)} options={[{value:'100',label:'100% — Подтверждено'},{value:'80',label:'80% — Косвенно'},{value:'50',label:'50% — Гипотеза'},{value:'10',label:'10% — Предположение'}]}/>
            <Input label="Money (M, млн/мес)" type="number" min="0" step="0.1" placeholder="0" value={form.money} onChange={e=>set('money',e.target.value)}/>
            <Input label="Audience (A, тыс. MAU)" type="number" min="0" placeholder="0" value={form.audience} onChange={e=>set('audience',e.target.value)}/>
          </div>
          <div style={{display:'grid',gridTemplateColumns:'1fr 1fr 1fr',gap:'12px'}}>
            <Select label="Reputation (R)" value={form.reputation} onChange={e=>set('reputation',e.target.value)} options={[{value:'2',label:'2.0 — Прорыв в другой'},{value:'1.5',label:'1.5 — Прорыв в своей'},{value:'1',label:'1.0 — Поддержание'},{value:'0.5',label:'0.5 — Негативно'}]}/>
            <Select label="Impact (I)" value={form.impact} onChange={e=>set('impact',e.target.value)} options={[{value:'3',label:'3 — Высокое'},{value:'2',label:'2 — Среднее'},{value:'1',label:'1 — Низкое'},{value:'0.25',label:'0.25 — Мин.'}]}/>
            <Input label="Effort (E, дней) *" type="number" min="0.1" step="0.5" placeholder="10" value={form.effort} onChange={e=>set('effort',e.target.value)} error={errors.effort}/>
          </div>
        </>}
        {type==='tech'&&<>
          <div style={{display:'grid',gridTemplateColumns:'1fr 1fr 1fr',gap:'12px'}}>
            <Input label="Frequency (F)" type="number" min="0" placeholder="0" value={form.frequency} onChange={e=>set('frequency',e.target.value)} hint="PR за 6 месяцев"/>
            <Input label="Applications (A)" type="number" min="0" placeholder="0" value={form.applications} onChange={e=>set('applications',e.target.value)} hint="Страдающих сервисов"/>
            <Select label="Confidence (C)" value={form.tech_confidence} onChange={e=>set('tech_confidence',e.target.value)} options={[{value:'3',label:'3 — Экспериментально'},{value:'2',label:'2 — Есть данные'},{value:'1',label:'1 — Гипотеза'}]}/>
          </div>
          <div style={{display:'grid',gridTemplateColumns:'1fr 1fr 1fr',gap:'12px'}}>
            <Select label="Impact (I)" value={form.tech_impact} onChange={e=>set('tech_impact',e.target.value)} options={[{value:'3',label:'3 — Высокое'},{value:'2',label:'2 — Среднее'},{value:'1',label:'1 — Низкое'}]}/>
            <Input label="Product Score (ΣP)" type="number" min="0" placeholder="0" value={form.product_score} onChange={e=>set('product_score',e.target.value)} hint="Справочно: блок. фичи"/>
            <Input label="Effort (E, дней) *" type="number" min="0.1" placeholder="10" value={form.tech_effort} onChange={e=>set('tech_effort',e.target.value)} error={errors.tech_effort}/>
          </div>
        </>}
        {type==='risk'&&<>
          <Banner type="info"><span>ℹ</span><span>{t('product_page.risk_formula_info')}</span></Banner>
          <div style={{display:'grid',gridTemplateColumns:'1fr 1fr 1fr',gap:'12px'}}>
            <Select label="Damage (D)" value={form.damage} onChange={e=>set('damage',e.target.value)} options={[{value:'10',label:'10 — Экзистенциальный'},{value:'3',label:'3 — Большой'},{value:'2',label:'2 — Средний'},{value:'1',label:'1 — Небольшой'}]}/>
            <Select label="Confidence (C)" value={form.risk_confidence} onChange={e=>set('risk_confidence',e.target.value)} options={[{value:'3',label:'3 — Вопрос времени'},{value:'1',label:'1 — 50 на 50'},{value:'0.5',label:'0.5 — Возможно'}]}/>
            <Input label="Effort (E, дней) *" type="number" min="0.1" placeholder="5" value={form.risk_effort} onChange={e=>set('risk_effort',e.target.value)} error={errors.risk_effort}/>
          </div>
          <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:'12px'}}>
            <Input label="Время до срабатывания T (месяцев)" type="number" min="0.1" step="0.5" placeholder="12" value={form.time_to_trigger} onChange={e=>set('time_to_trigger',e.target.value)} hint={t('product_page.time_trigger_hint')}/>
            <Select label="Коэффициент срочности U" value={form.urgency_coeff} onChange={e=>set('urgency_coeff',e.target.value)} hint={t('product_page.urgency_hint')} options={[{value:'2',label:'2.0 — Критически срочно'},{value:'1.5',label:'1.5 — Срочно'},{value:'1',label:'1.0 — Стандартный'},{value:'0.5',label:'0.5 — Не срочно'}]}/>
          </div>
        </>}
      </div>
      <div style={{display:'flex',justifyContent:'flex-end',gap:'10px',marginTop:'24px',paddingTop:'20px',borderTop:'1px solid var(--border-subtle)'}}>
        <Btn onClick={onClose}>{t('common.cancel')}</Btn>
        <Btn variant="primary" onClick={submit} disabled={saving}>{saving?t('common.saving'):t('product_page.add_task_submit')}</Btn>
      </div>
    </Modal>
  )
}

/* ── Edit Task Modal ────────────────────────────────────────────────── */
function EditTaskModal({open,onClose,task:initTask,productId,onSaved}){
  const { t } = useTranslation()
  const [form,setForm]=useState({})
  const [history,setHistory]=useState([])
  const [saving,setSaving]=useState(false)
  const [showHistory,setShowHistory]=useState(false)

  useEffect(()=>{
    if(!initTask||!open) return
    setForm({
      name:initTask.name,description:initTask.description||'',
      confidence:initTask.confidence,money:initTask.money,audience:initTask.audience,reputation:initTask.reputation,impact:initTask.impact,effort:initTask.effort,
      frequency:initTask.frequency,applications:initTask.applications,tech_confidence:initTask.tech_confidence,tech_impact:initTask.tech_impact,product_score:initTask.product_score,tech_effort:initTask.tech_effort,
      damage:initTask.damage,risk_confidence:initTask.risk_confidence,risk_effort:initTask.risk_effort,time_to_trigger:initTask.time_to_trigger||12,urgency_coeff:initTask.urgency_coeff||1,
      actual_effort:initTask.actual_effort??''
    })
    api.tasks.history(productId,initTask.id).then(r=>setHistory(r.data)).catch(()=>{})
  },[initTask,open])

  const set=(k,v)=>setForm(f=>({...f,[k]:v}))
  const n=k=>parseFloat(form[k])||0

  const previewScore=()=>{
    if(!initTask) return 0
    if(initTask.type==='product') return calcProductScore({confidence:n('confidence'),money:n('money'),audience:n('audience'),reputation:n('reputation'),impact:n('impact'),effort:n('effort')||1}).toFixed(2)
    if(initTask.type==='tech')    return calcTechScore({frequency:n('frequency'),applications:n('applications'),tech_confidence:n('tech_confidence'),tech_impact:n('tech_impact'),tech_effort:n('tech_effort')||1}).toFixed(2)
    return calcRiskScore({damage:n('damage'),risk_confidence:n('risk_confidence'),risk_effort:n('risk_effort')||1,time_to_trigger:n('time_to_trigger')||12,urgency_coeff:n('urgency_coeff')||1}).toFixed(2)
  }

  const save=async()=>{
    setSaving(true)
    try{
      const body={...form,changed_by:'user'}
      if(body.actual_effort==='') body.actual_effort=null
      await api.tasks.update(productId,initTask.id,body);toast(t('unified.task_updated'));onSaved()
    }
    catch(e){toast(e.message,'error')}finally{setSaving(false)}
  }

  if(!initTask) return null
  const type=initTask.type
  const scoreVal=parseFloat(previewScore())
  const scoreColor=scoreVal>100?'var(--green)':scoreVal>20?'var(--yellow)':'var(--text-muted)'

  return(
    <Modal open={open} onClose={onClose} title={t('product_page.edit_task')} subtitle={initTask.name} width={580}>
      {/* Score preview */}
      <div style={{background:'var(--surface2)',border:'1px solid var(--border-subtle)',borderRadius:'var(--r-lg)',padding:'12px 16px',marginBottom:'18px',display:'flex',alignItems:'center',gap:'14px'}}>
        <div>
          <div style={{fontSize:'10px',color:'var(--text-muted)',textTransform:'uppercase',letterSpacing:'0.07em',fontWeight:600,marginBottom:'3px'}}>{t('product_page.score_after_changes')}</div>
          <div style={{fontSize:'26px',fontWeight:700,fontFamily:'var(--font-mono)',color:scoreColor,letterSpacing:'-1px',lineHeight:1}}>{scoreVal>0?previewScore():'—'}</div>
        </div>
        {initTask.manual_override===1&&<div style={{marginLeft:'auto',fontSize:'11px',padding:'3px 8px',borderRadius:'4px',background:'rgba(99,102,241,.12)',color:'var(--accent-hover)',border:'1px solid rgba(99,102,241,.3)',fontFamily:'var(--font-mono)'}}>✏ {t('unified.manual_override')}</div>}
      </div>

      <div style={{display:'flex',flexDirection:'column',gap:'14px'}}>
        <Input label={t('unified.name')} value={form.name||''} onChange={e=>set('name',e.target.value)}/>
        <Textarea label={t('unified.description')} rows={4} value={form.description||''} onChange={e=>set('description',e.target.value)}/>
        {(initTask.status==='done'||initTask.status==='in-progress')&&(
          <Input label={t('unified.actual_effort')} type="number" min="0" step="0.5" placeholder="—" value={form.actual_effort} onChange={e=>set('actual_effort',e.target.value===''?'':+e.target.value)} hint={t('unified.actual_effort_hint')}/>
        )}
        {type==='product'&&<>
          <div style={{display:'grid',gridTemplateColumns:'1fr 1fr 1fr',gap:'10px'}}>
            <Select label="Confidence %" value={String(form.confidence)} onChange={e=>set('confidence',+e.target.value)} options={[{value:'100',label:'100%'},{value:'80',label:'80%'},{value:'50',label:'50%'},{value:'10',label:'10%'}]}/>
            <Input label="Money (M)" type="number" min="0" step="0.1" value={form.money||''} onChange={e=>set('money',+e.target.value)}/>
            <Input label="Audience (A)" type="number" min="0" value={form.audience||''} onChange={e=>set('audience',+e.target.value)}/>
          </div>
          <div style={{display:'grid',gridTemplateColumns:'1fr 1fr 1fr',gap:'10px'}}>
            <Select label="Reputation (R)" value={String(form.reputation)} onChange={e=>set('reputation',+e.target.value)} options={[{value:'2',label:'2.0'},{value:'1.5',label:'1.5'},{value:'1',label:'1.0'},{value:'0.5',label:'0.5'}]}/>
            <Select label="Impact (I)" value={String(form.impact)} onChange={e=>set('impact',+e.target.value)} options={[{value:'3',label:'3'},{value:'2',label:'2'},{value:'1',label:'1'},{value:'0.25',label:'0.25'}]}/>
            <Input label="Effort (E, дней)" type="number" min="0.1" value={form.effort||''} onChange={e=>set('effort',+e.target.value)}/>
          </div>
        </>}
        {type==='tech'&&<>
          <div style={{display:'grid',gridTemplateColumns:'1fr 1fr 1fr',gap:'10px'}}>
            <Input label="Frequency (F)" type="number" min="0" value={form.frequency||''} onChange={e=>set('frequency',+e.target.value)}/>
            <Input label="Applications (A)" type="number" min="0" value={form.applications||''} onChange={e=>set('applications',+e.target.value)}/>
            <Select label="Confidence (C)" value={String(form.tech_confidence)} onChange={e=>set('tech_confidence',+e.target.value)} options={[{value:'3',label:'3'},{value:'2',label:'2'},{value:'1',label:'1'}]}/>
          </div>
          <div style={{display:'grid',gridTemplateColumns:'1fr 1fr 1fr',gap:'10px'}}>
            <Select label="Impact (I)" value={String(form.tech_impact)} onChange={e=>set('tech_impact',+e.target.value)} options={[{value:'3',label:'3'},{value:'2',label:'2'},{value:'1',label:'1'}]}/>
            <Input label="Product Score (ΣP)" type="number" min="0" value={form.product_score||''} onChange={e=>set('product_score',+e.target.value)}/>
            <Input label="Effort (E, дней)" type="number" min="0.1" value={form.tech_effort||''} onChange={e=>set('tech_effort',+e.target.value)}/>
          </div>
        </>}
        {type==='risk'&&<>
          <div style={{display:'grid',gridTemplateColumns:'1fr 1fr 1fr',gap:'10px'}}>
            <Select label="Damage (D)" value={String(form.damage)} onChange={e=>set('damage',+e.target.value)} options={[{value:'10',label:'10 — Экзист.'},{value:'3',label:'3 — Большой'},{value:'2',label:'2 — Средний'},{value:'1',label:'1 — Небольшой'}]}/>
            <Select label="Confidence (C)" value={String(form.risk_confidence)} onChange={e=>set('risk_confidence',+e.target.value)} options={[{value:'3',label:'3 — Вопрос вр.'},{value:'1',label:'1 — 50/50'},{value:'0.5',label:'0.5 — Возможно'}]}/>
            <Input label="Effort (E, дней)" type="number" min="0.1" value={form.risk_effort||''} onChange={e=>set('risk_effort',+e.target.value)}/>
          </div>
          <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:'10px'}}>
            <Input label="Время до срабатывания T (мес.)" type="number" min="0.1" step="0.5" value={form.time_to_trigger||''} onChange={e=>set('time_to_trigger',+e.target.value)} hint={t('product_page.time_trigger_hint')}/>
            <Select label="Коэффициент срочности U" value={String(form.urgency_coeff)} onChange={e=>set('urgency_coeff',+e.target.value)} options={[{value:'2',label:'2.0 — Критически'},{value:'1.5',label:'1.5 — Срочно'},{value:'1',label:'1.0 — Стандарт'},{value:'0.5',label:'0.5 — Не срочно'}]}/>
          </div>
        </>}
      </div>

      {/* History */}
      {history.length>0&&(
        <div style={{marginTop:'20px'}}>
          <button onClick={()=>setShowHistory(h=>!h)} style={{background:'none',border:'none',cursor:'pointer',color:'var(--text-muted)',fontSize:'12px',fontFamily:'var(--font-ui)',display:'flex',alignItems:'center',gap:'5px'}}>
            {showHistory?'▾':'▸'} {t('product_page.history')} ({history.length})
          </button>
          {showHistory&&(
            <div style={{marginTop:'10px',background:'var(--bg)',border:'1px solid var(--border)',borderRadius:'var(--r-md)',overflow:'hidden'}}>
              {history.slice(0,10).map((h,i)=>(
                <div key={h.id} style={{display:'flex',alignItems:'center',gap:'12px',padding:'8px 12px',borderBottom:i<history.length-1?'1px solid var(--border-subtle)':'none',fontSize:'12px'}}>
                  <span style={{color:'var(--text-dim)',fontFamily:'var(--font-mono)',fontSize:'10px',flexShrink:0}}>{h.created_at?.split('T')[0]||'—'}</span>
                  <span style={{color:'var(--accent-hover)',fontFamily:'var(--font-mono)',width:'120px',flexShrink:0}}>{h.field}</span>
                  <span style={{color:'var(--red)',flex:1}}>{h.value_from}</span>
                  <span style={{color:'var(--text-dim)'}}>→</span>
                  <span style={{color:'var(--green)',flex:1}}>{h.value_to}</span>
                  <span style={{color:'var(--text-dim)',fontSize:'11px'}}>{h.changed_by}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <div style={{display:'flex',justifyContent:'flex-end',gap:'10px',marginTop:'24px',paddingTop:'20px',borderTop:'1px solid var(--border-subtle)'}}>
        <Btn onClick={onClose}>{t('common.cancel')}</Btn>
        <Btn variant="primary" onClick={save} disabled={saving}>{saving?t('common.saving'):t('unified.save_changes')}</Btn>
      </div>
    </Modal>
  )
}

/* ── Edit Product Modal ───────────────────────────────────────────────── */
const PALETTE=['#6366f1','#22c55e','#38bdf8','#f59e0b','#f97316','#ef4444','#a78bfa','#ec4899','#14b8a6']
function EditProductModal({open,onClose,product,onSaved}){
  const { t } = useTranslation()
  const navigate=useNavigate()
  const [form,setForm]=useState({})
  const [saving,setSaving]=useState(false)
  const {confirm,ConfirmDialog}=useConfirm()
  useEffect(()=>{if(product&&open) setForm({name:product.name,description:product.description||'',criticality:product.criticality,owner:product.owner||'',roadmap_owner:product.roadmap_owner||'',color:product.color})},[product,open])
  const save=async()=>{
    if(!form.name?.trim()) return toast(t('product_page.task_name_label'),'error')
    setSaving(true)
    try{await api.products.update(product.id,form);toast(t('product_page.saved'));onSaved()}
    catch(e){toast(e.message,'error')}finally{setSaving(false)}
  }
  const del=async()=>{
    const ok=await confirm(t('product_page.delete_product_confirm',{name:product.name})); if(!ok) return
    await api.products.delete(product.id); toast(t('product_page.product_deleted')); onSaved(); navigate('/portfolio'); onClose()
  }
  return(
    <Modal open={open} onClose={onClose} title={t('product_page.edit_product')} width={500}>
      <div style={{display:'flex',flexDirection:'column',gap:'14px'}}>
        <Input label={t('product_page.product_name')} value={form.name||''} onChange={e=>setForm(f=>({...f,name:e.target.value}))}/>
        <Textarea label={t('product_page.product_desc')} value={form.description||''} onChange={e=>setForm(f=>({...f,description:e.target.value}))}/>
        <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:'12px'}}>
          <Select label={t('product_page.criticality')} value={form.criticality||'medium'} onChange={e=>setForm(f=>({...f,criticality:e.target.value}))} options={[{value:'very-high',label:'Very High'},{value:'high',label:'High'},{value:'medium',label:'Medium'},{value:'low',label:'Low'}]}/>
          <Input label={t('product_page.customer')} value={form.owner||''} onChange={e=>setForm(f=>({...f,owner:e.target.value}))}/>
        </div>
        <Input label={t('product_page.roadmap_owner')} placeholder={t('new_product.roadmap_owner_placeholder')} value={form.roadmap_owner||''} onChange={e=>setForm(f=>({...f,roadmap_owner:e.target.value}))} hint={t('product_page.roadmap_owner_hint')}/>
        <div>
          <div style={{fontSize:'11px',fontWeight:600,textTransform:'uppercase',letterSpacing:'0.07em',color:'var(--text-muted)',marginBottom:'8px'}}>{t('product_page.color')}</div>
          <div style={{display:'flex',gap:'8px',flexWrap:'wrap'}}>
            {PALETTE.map(c=><div key={c} onClick={()=>setForm(f=>({...f,color:c}))} style={{width:'28px',height:'28px',borderRadius:'var(--r-md)',background:c,cursor:'pointer',border:form.color===c?'2px solid white':'2px solid transparent',transform:form.color===c?'scale(1.18)':'none',transition:'all .15s',boxShadow:form.color===c?`0 0 10px ${c}80`:'none'}}/>)}
          </div>
        </div>
      </div>
      <div style={{display:'flex',justifyContent:'space-between',marginTop:'24px',paddingTop:'20px',borderTop:'1px solid var(--border-subtle)'}}>
        <Btn variant="danger" onClick={del}>{t('product_page.delete_product')}</Btn>
        <div style={{display:'flex',gap:'10px'}}>
          <Btn onClick={onClose}>{t('common.cancel')}</Btn>
          <Btn variant="primary" onClick={save} disabled={saving}>{saving?t('common.saving'):t('common.save')}</Btn>
        </div>
      </div>
      <ConfirmDialog/>
    </Modal>
  )
}
