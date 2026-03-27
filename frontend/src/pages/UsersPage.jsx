import { useState, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api.js'
import { Btn, Input, Select, Modal, Spinner, Empty, Badge, toast, useConfirm } from '../components/ui.jsx'
import { ROLE_LABEL, ROLE_COLOR } from '../lib/score.js'

const ROLES = ['admin','portfolio_owner','product_owner','task_creator','viewer']

export function UsersPage({ currentUser }) {
  const { t } = useTranslation()
  const [users, setUsers]     = useState([])
  const [loading, setLoading] = useState(true)
  const [modal, setModal]     = useState(false)
  const [editUser, setEditUser] = useState(null)
  const { confirm, ConfirmDialog } = useConfirm()

  const load = () => { setLoading(true); api.users.list().then(r=>setUsers(r.data)).finally(()=>setLoading(false)) }
  useEffect(()=>{ load() },[])

  const deactivate = async (user) => {
    const ok = await confirm(t('users.deactivate_confirm', { name: user.name })); if (!ok) return
    await api.users.delete(user.id); toast(t('users.deactivated_toast')); load()
  }

  const ROLE_BG = { admin:'var(--accent-glow)', portfolio_owner:'var(--green-bg)', product_owner:'var(--blue-bg)', task_creator:'var(--yellow-bg)', viewer:'rgba(100,116,139,.1)' }

  return (
    <div style={{ flex:1, overflowY:'auto' }}>
      <div style={{ padding:'20px 28px 16px', borderBottom:'1px solid var(--border)', position:'sticky', top:0, background:'var(--bg)', zIndex:10, display:'flex', alignItems:'center', gap:'16px' }}>
        <div style={{ flex:1 }}>
          <div style={{ fontSize:'22px', fontWeight:700, letterSpacing:'-.4px' }}>{t('users.title')}</div>
          <div style={{ fontSize:'12px', color:'var(--text-muted)', marginTop:'2px', fontFamily:'var(--font-mono)' }}>{t('users.subtitle')}</div>
        </div>
        <Btn variant="primary" onClick={()=>{ setEditUser(null); setModal(true) }}>{t('users.add_user')}</Btn>
      </div>
      <div style={{ padding:'24px 28px' }}>
        {loading ? <div style={{ display:'flex', justifyContent:'center', padding:'64px' }}><Spinner size="lg"/></div>
        : users.length===0 ? <Empty icon="👥" title="Нет пользователей"/>
        : (
          <div style={{ border:'1px solid var(--border)', borderRadius:'var(--r-xl)', overflow:'hidden' }}>
            <table style={{ width:'100%', borderCollapse:'collapse', fontSize:'13px' }}>
              <thead>
                <tr style={{ background:'var(--surface2)' }}>
                  {[t('users.headers.name'),t('users.headers.email'),t('users.headers.role'),t('users.headers.last_login'),''].map(h=>(
                    <th key={h||'actions'} style={{ padding:'10px 14px', color:'var(--text-muted)', fontWeight:600, fontSize:'10.5px', textTransform:'uppercase', letterSpacing:'0.07em', textAlign:'left', borderBottom:'1px solid var(--border)' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {users.map(u=>(
                  <tr key={u.id} style={{ borderBottom:'1px solid var(--border-subtle)', opacity:u.active?1:.4 }}
                    onMouseEnter={e=>e.currentTarget.style.background='var(--surface2)'}
                    onMouseLeave={e=>e.currentTarget.style.background='transparent'}
                  >
                    <td style={{ padding:'12px 14px' }}>
                      <div style={{ display:'flex', alignItems:'center', gap:'10px' }}>
                        <div style={{ width:'32px', height:'32px', borderRadius:'50%', background:ROLE_BG[u.role]||'var(--bg4)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:'13px', fontWeight:600, color:ROLE_COLOR[u.role]||'var(--text-muted)', flexShrink:0 }}>
                          {u.name?.[0]?.toUpperCase()||'?'}
                        </div>
                        <div>
                          <div style={{ fontWeight:500 }}>{u.name}</div>
                          {!u.active && <div style={{ fontSize:'11px', color:'var(--red)' }}>{t('users.deactivated')}</div>}
                        </div>
                      </div>
                    </td>
                    <td style={{ padding:'12px 14px', color:'var(--text-muted)', fontFamily:'var(--font-mono)', fontSize:'12px' }}>{u.email}</td>
                    <td style={{ padding:'12px 14px' }}>
                      <span style={{ fontSize:'11px', padding:'2px 8px', borderRadius:'4px', background:ROLE_BG[u.role], color:ROLE_COLOR[u.role]||'var(--text-muted)', fontWeight:600, border:`1px solid ${ROLE_COLOR[u.role]||'var(--border)'}33` }}>
                        {ROLE_LABEL[u.role]||u.role}
                      </span>
                    </td>
                    <td style={{ padding:'12px 14px', color:'var(--text-muted)', fontSize:'12px', fontFamily:'var(--font-mono)' }}>{u.last_login?.split('T')[0]||t('users.never')}</td>
                    <td style={{ padding:'12px 14px', textAlign:'right' }}>
                      <div style={{ display:'flex', gap:'6px', justifyContent:'flex-end' }}>
                        <Btn size="sm" onClick={()=>{ setEditUser(u); setModal(true) }}>✎</Btn>
                        {u.id !== currentUser?.id && <Btn size="sm" variant="danger" onClick={()=>deactivate(u)}>✕</Btn>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {modal && <UserModal open={modal} onClose={()=>setModal(false)} user={editUser} onSaved={()=>{ setModal(false); load() }}/>}
      <ConfirmDialog/>
    </div>
  )
}

function UserModal({ open, onClose, user, onSaved }) {
  const { t } = useTranslation()
  const roleOptions = ROLES.map(r => ({ value: r, label: t(`users.roles.${r}`) }))
  const isEdit = !!user
  const [form, setForm] = useState({ email:'', name:'', role:'viewer', password:'' })
  const [saving, setSaving] = useState(false)
  useEffect(() => {
    if (user) {
      setForm({ email: user.email, name: user.name, role: user.role, password: '' })
    } else {
      setForm({ email: '', name: '', role: 'viewer', password: '' })
    }
  }, [user, open])
  const save = async () => {
    setSaving(true)
    try {
      if (isEdit) await api.users.update(user.id, { name:form.name, role:form.role, ...(form.password?{password:form.password}:{}) })
      else await api.users.create(form)
      toast(isEdit?t('users.updated'):t('users.created'))
      onSaved()
    } catch(e) { toast(e.message,'error') } finally { setSaving(false) }
  }
  return (
    <Modal open={open} onClose={onClose} title={isEdit?t('users.edit_user'):t('users.new_user')} width={440}>
      <div style={{ display:'flex', flexDirection:'column', gap:'14px' }}>
        <Input label={t('users.name_label')} value={form.name} onChange={e=>setForm(f=>({...f,name:e.target.value}))} placeholder={t('users.name_placeholder')}/>
        <Input label={t('users.email_label')} type="email" value={form.email} onChange={e=>setForm(f=>({...f,email:e.target.value}))} disabled={isEdit} placeholder={t('users.email_placeholder')}/>
        <Select label={t('users.role_label')} value={form.role} onChange={e=>setForm(f=>({...f,role:e.target.value}))} options={roleOptions}/>
        <Input label={isEdit?t('users.password_label_edit'):t('users.password_label_new')} type="password" value={form.password} onChange={e=>setForm(f=>({...f,password:e.target.value}))} placeholder={t('users.password_placeholder')}/>
      </div>
      <div style={{ display:'flex', justifyContent:'flex-end', gap:'10px', marginTop:'24px', paddingTop:'20px', borderTop:'1px solid var(--border-subtle)' }}>
        <Btn onClick={onClose}>{t('common.cancel')}</Btn>
        <Btn variant="primary" onClick={save} disabled={saving}>{saving?'...':isEdit?t('common.save'):t('users.create')}</Btn>
      </div>
    </Modal>
  )
}
