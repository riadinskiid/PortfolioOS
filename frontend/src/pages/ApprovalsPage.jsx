import { useState, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api.js'
import { Spinner, Empty, Btn, Badge, toast } from '../components/ui.jsx'
import { TYPE_COLOR, TYPE_BG, TYPE_BORDER, TYPE_LABEL, canManage } from '../lib/score.js'

export function ApprovalsPage({ user }) {
  const { t } = useTranslation()
  const userCanManage = canManage(user?.role)
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)

  const load = () => { setLoading(true); api.approvals.list().then(r=>setItems(r.data)).finally(()=>setLoading(false)) }
  useEffect(()=>{load()},[])

  const resolve = async(id, action) => {
    await api.approvals.resolve(id, action)
    toast(action==='approved'?t('approvals.approved'):t('approvals.rejected'))
    load()
  }

  return(
    <div style={{flex:1,overflowY:'auto'}}>
      <div style={{padding:'20px 28px 16px',borderBottom:'1px solid var(--border)',position:'sticky',top:0,background:'var(--bg)',zIndex:10,display:'flex',alignItems:'center',gap:'16px'}}>
        <div style={{flex:1}}>
          <div style={{display:'flex',alignItems:'center',gap:'10px'}}>
            <div style={{fontSize:'22px',fontWeight:700,letterSpacing:'-.4px'}}>{t('approvals.title')}</div>
            {items.length>0&&<span style={{padding:'2px 8px',borderRadius:'4px',background:'var(--red-bg)',color:'var(--red)',border:'1px solid rgba(239,68,68,.25)',fontSize:'11px',fontFamily:'var(--font-mono)',fontWeight:600}}>{items.length}</span>}
          </div>
          <div style={{fontSize:'12px',color:'var(--text-muted)',marginTop:'2px',fontFamily:'var(--font-mono)'}}>{t('approvals.subtitle')}</div>
        </div>
        <Btn onClick={load} size="sm">{t('approvals.refresh')}</Btn>
      </div>
      <div style={{padding:'24px 28px'}}>
        {loading ? <div style={{display:'flex',justifyContent:'center',padding:'64px'}}><Spinner size="lg"/></div>
        : items.length===0 ? <Empty icon="✅" title={t('approvals.no_approvals')} sub={t('approvals.no_approvals_sub')}/>
        : (
          <div style={{display:'flex',flexDirection:'column',gap:'12px'}}>
            {items.map(item=>(
              <div key={item.id} style={{background:'var(--surface)',border:'1px solid var(--border)',borderRadius:'var(--r-xl)',padding:'18px 20px',display:'flex',alignItems:'flex-start',gap:'16px'}}>
                <div style={{flex:1}}>
                  <div style={{display:'flex',alignItems:'center',gap:'10px',marginBottom:'6px'}}>
                    <span style={{fontSize:'14px',fontWeight:600}}>{item.task_name}</span>
                    <span style={{fontSize:'10px',padding:'2px 7px',borderRadius:'4px',fontFamily:'var(--font-mono)',fontWeight:600,textTransform:'uppercase',background:TYPE_BG[item.task_type],color:TYPE_COLOR[item.task_type],border:`1px solid ${TYPE_BORDER[item.task_type]}`}}>{TYPE_LABEL[item.task_type]}</span>
                    <span style={{marginLeft:'auto',fontSize:'20px',fontWeight:700,fontFamily:'var(--font-mono)',color:'var(--yellow)'}}>★ {Number(item.score).toFixed(2)}</span>
                  </div>
                  <div style={{display:'flex',alignItems:'center',gap:'8px',fontSize:'12px',color:'var(--text-muted)'}}>
                    <div style={{width:'6px',height:'6px',borderRadius:'50%',background:item.product_color}}/>
                    {item.product_name}
                    <span style={{color:'var(--text-dim)'}}>· {t('approvals.request_created')} {item.created_at?.split('T')[0]}</span>
                  </div>
                </div>
                {userCanManage && (
                  <div style={{display:'flex',gap:'8px',flexShrink:0}}>
                    <Btn variant="danger" size="sm" onClick={()=>resolve(item.id,'rejected')}>{t('approvals.reject')}</Btn>
                    <Btn variant="success" size="sm" onClick={()=>resolve(item.id,'approved')}>{t('approvals.approve')}</Btn>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
