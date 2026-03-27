import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api.js'
import { Input, Select, Btn, Textarea, toast } from '../components/ui.jsx'
import { canManage } from '../lib/score.js'

const PALETTE=['#6366f1','#22c55e','#38bdf8','#f59e0b','#f97316','#ef4444','#a78bfa','#ec4899','#14b8a6']

export function NewProductPage({onRefresh, user}) {
  const { t } = useTranslation()
  const navigate=useNavigate()
  useEffect(()=>{ if(!canManage(user?.role)) navigate('/portfolio') },[user,navigate])
  const [form,setForm]=useState({name:'',description:'',criticality:'medium',owner:'',roadmap_owner:'',color:PALETTE[0]})
  const [saving,setSaving]=useState(false)
  const [errors,setErrors]=useState({})
  const set=(k,v)=>setForm(f=>({...f,[k]:v}))

  const validate=()=>{ const e={}; if(!form.name.trim()) e.name=t('product_page.required_field'); setErrors(e); return !Object.keys(e).length }

  const submit=async()=>{
    if(!validate()) return
    setSaving(true)
    try{
      const r=await api.products.create(form)
      await onRefresh()
      toast(t('new_product.created'))
      navigate(`/products/${r.data.id}`)
    }catch(e){ toast(e.message,'error') }finally{ setSaving(false) }
  }

  const icon=form.name?form.name.slice(0,2).toUpperCase():'??'

  return(
    <div style={{flex:1,overflowY:'auto'}}>
      <div style={{padding:'20px 28px 16px',borderBottom:'1px solid var(--border)',display:'flex',alignItems:'center',gap:'12px',position:'sticky',top:0,background:'var(--bg)',zIndex:10}}>
        <button onClick={()=>navigate('/portfolio')} style={{background:'none',border:'none',color:'var(--text-muted)',cursor:'pointer',fontSize:'12px',fontFamily:'var(--font-ui)'}}>{t('new_product.back')}</button>
        <span style={{color:'var(--border)'}}>/</span>
        <div style={{fontSize:'15px',fontWeight:600}}>{t('new_product.title')}</div>
      </div>
      <div style={{padding:'40px 28px',maxWidth:'560px'}}>
        {/* Preview */}
        <div style={{background:'var(--surface)',border:'1px solid var(--border)',borderRadius:'var(--r-2xl)',padding:'20px 22px',marginBottom:'32px',display:'flex',alignItems:'center',gap:'16px'}}>
          <div style={{width:'46px',height:'46px',borderRadius:'var(--r-xl)',background:form.color+'20',color:form.color,display:'flex',alignItems:'center',justifyContent:'center',fontFamily:'var(--font-mono)',fontSize:'14px',fontWeight:700,border:`1px solid ${form.color}35`,flexShrink:0}}>{icon}</div>
          <div>
            <div style={{fontWeight:600,fontSize:'15px',color:form.name?'var(--text)':'var(--text-dim)'}}>{form.name||t('new_product.name_default')}</div>
            <div style={{fontSize:'12px',color:'var(--text-muted)',marginTop:'2px'}}>{form.roadmap_owner||t('new_product.owner_default')}</div>
          </div>
        </div>
        <div style={{display:'flex',flexDirection:'column',gap:'18px'}}>
          <Input label={t('new_product.product_name_label')} placeholder={t('new_product.name_placeholder')} value={form.name} onChange={e=>set('name',e.target.value)} error={errors.name}/>
          <Textarea label={t('product_page.product_desc')} placeholder={t('new_product.desc_placeholder')} value={form.description} onChange={e=>set('description',e.target.value)}/>
          <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:'16px'}}>
            <Select label={t('new_product.criticality_label')} value={form.criticality} onChange={e=>set('criticality',e.target.value)} options={[{value:'very-high',label:t('new_product.crit_very_high')},{value:'high',label:t('new_product.crit_high')},{value:'medium',label:t('new_product.crit_medium')},{value:'low',label:t('new_product.crit_low')}]}/>
            <Input label={t('new_product.customer_label')} placeholder={t('new_product.customer_placeholder')} value={form.owner} onChange={e=>set('owner',e.target.value)}/>
          </div>
          <Input label={t('new_product.roadmap_owner_label')} placeholder={t('new_product.roadmap_owner_placeholder')} value={form.roadmap_owner} onChange={e=>set('roadmap_owner',e.target.value)} hint={t('new_product.roadmap_owner_hint')}/>
          <div>
            <div style={{fontSize:'11px',fontWeight:600,textTransform:'uppercase',letterSpacing:'0.07em',color:'var(--text-muted)',marginBottom:'8px'}}>{t('product_page.color')}</div>
            <div style={{display:'flex',gap:'10px',flexWrap:'wrap'}}>
              {PALETTE.map(c=><div key={c} onClick={()=>set('color',c)} style={{width:'32px',height:'32px',borderRadius:'var(--r-md)',background:c,cursor:'pointer',border:form.color===c?'2px solid white':'2px solid transparent',transform:form.color===c?'scale(1.2)':'none',transition:'all .15s',boxShadow:form.color===c?`0 0 14px ${c}70`:'none'}}/>)}
            </div>
          </div>
          <div style={{display:'flex',gap:'12px',paddingTop:'8px'}}>
            <Btn onClick={()=>navigate('/portfolio')}>{t('common.cancel')}</Btn>
            <Btn variant="primary" onClick={submit} disabled={saving}>{saving?t('new_product.creating'):t('new_product.create')}</Btn>
          </div>
        </div>
      </div>
    </div>
  )
}
