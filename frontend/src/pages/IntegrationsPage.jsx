import { useState, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api.js'
import { Btn, Input, Banner, toast } from '../components/ui.jsx'
import { isAdmin } from '../lib/score.js'

export function IntegrationsPage({ user }) {
  const { t } = useTranslation()
  const userIsAdmin = isAdmin(user?.role)
  const [capacity, setCapacity] = useState('')
  const [saving, setSaving] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const [crUrl, setCrUrl] = useState('')
  const [crToken, setCrToken] = useState('')
  const [crStatus, setCrStatus] = useState(null)
  const [threshold, setThreshold] = useState('50')

  // JIRA state
  const [jiraUrl, setJiraUrl] = useState('')
  const [jiraEmail, setJiraEmail] = useState('')
  const [jiraToken, setJiraToken] = useState('')
  const [jiraAuthType, setJiraAuthType] = useState('basic')
  const [jiraProjectKey, setJiraProjectKey] = useState('')
  const [jiraFieldLat, setJiraFieldLat] = useState('')
  const [jiraFieldRice, setJiraFieldRice] = useState('')
  const [jiraTypeMapping, setJiraTypeMapping] = useState('{}')
  const [jiraStatus, setJiraStatus] = useState(null)
  const [importResult, setImportResult] = useState(null)
  const [exportResult, setExportResult] = useState(null)
  const [jiraWorking, setJiraWorking] = useState(false)

  useEffect(() => {
    api.settings.get().then(r => {
      setCapacity(r.data.quarter_capacity || '60')
      setThreshold(r.data.rice_high_threshold || '50')
      setCrUrl(r.data.coderadar_url || '')
      setCrToken(r.data.coderadar_token || '')
      setJiraUrl(r.data.jira_url || '')
      setJiraEmail(r.data.jira_email || '')
      setJiraToken(r.data.jira_token || '')
      setJiraAuthType(r.data.jira_auth_type || 'basic')
      setJiraProjectKey(r.data.jira_project_key || '')
      setJiraFieldLat(r.data.jira_field_lat || '')
      setJiraFieldRice(r.data.jira_field_rice || '')
      setJiraTypeMapping(r.data.jira_type_mapping || '{}')
      setLoaded(true)
    }).catch(() => setLoaded(true))
  }, [])

  const saveGeneral = async () => {
    const val = parseInt(capacity, 10)
    if (!val || val < 1) return toast(t('integrations.enter_valid'), 'error')
    setSaving(true)
    try {
      const thr = parseFloat(threshold)
      await api.settings.update({ quarter_capacity: val, rice_high_threshold: thr||50 })
      toast(t('integrations.settings_saved'))
    } catch(e) { toast(e.message,'error') } finally { setSaving(false) }
  }

  const testCodeRadar = async () => {
    if (!crUrl) return toast(t('integrations.specify_coderadar_url'), 'error')
    setCrStatus('checking')
    try {
      const res = await fetch(`${crUrl.replace(/\/$/, '')}/api/v1/projects`, {
        headers: { 'Authorization': `Bearer ${crToken}`, 'Accept': 'application/json' },
        signal: AbortSignal.timeout(5000)
      })
      if (res.ok) { setCrStatus('ok'); toast(t('integrations.coderadar_connected')) }
      else { setCrStatus('error'); toast(t('integrations.http_error', { status: res.status, statusText: res.statusText }), 'error') }
    } catch(e) {
      setCrStatus('error')
      toast(t('integrations.coderadar_error'), 'error')
    }
  }

  const saveCodeRadar = async () => {
    setSaving(true)
    try {
      await api.settings.update({ coderadar_url: crUrl, coderadar_token: crToken })
      toast(t('integrations.coderadar_saved'))
    } catch(e) { toast(e.message,'error') } finally { setSaving(false) }
  }

  // JIRA handlers
  const saveJira = async () => {
    setSaving(true)
    try {
      await api.settings.update({
        jira_url: jiraUrl, jira_email: jiraEmail, jira_token: jiraToken,
        jira_auth_type: jiraAuthType, jira_project_key: jiraProjectKey,
        jira_field_lat: jiraFieldLat, jira_field_rice: jiraFieldRice,
        jira_type_mapping: jiraTypeMapping,
      })
      toast(t('integrations.jira_saved'))
    } catch(e) { toast(e.message,'error') } finally { setSaving(false) }
  }

  const testJira = async () => {
    if (!jiraUrl || !jiraToken) return toast(t('integrations.specify_url_token'), 'error')
    setJiraStatus('checking')
    try {
      await saveJira()
      const r = await api.jira.test()
      setJiraStatus('ok')
      toast(t('integrations.jira_connected_toast', { user: r.data.user }))
    } catch(e) {
      setJiraStatus('error')
      toast(e.message, 'error')
    }
  }

  const importJira = async () => {
    if (!jiraProjectKey) return toast(t('integrations.specify_project_key'), 'error')
    setJiraWorking(true); setImportResult(null)
    try {
      await saveJira()
      const r = await api.jira.import()
      setImportResult(r.data)
      toast(t('integrations.import_toast', { created: r.data.created, updated: r.data.updated }))
    } catch(e) { toast(e.message, 'error') } finally { setJiraWorking(false) }
  }

  const exportJira = async () => {
    setJiraWorking(true); setExportResult(null)
    try {
      const r = await api.jira.exportScores()
      setExportResult(r.data)
      toast(t('integrations.export_toast', { updated: r.data.updated }))
    } catch(e) { toast(e.message, 'error') } finally { setJiraWorking(false) }
  }

  // Type mapping helpers
  let parsedMapping = {}
  try { parsedMapping = JSON.parse(jiraTypeMapping) } catch { /* empty */ }
  const DEFAULT_JIRA_TYPES = ['Story', 'User Story', 'Task', 'Sub-task', 'Bug', 'Epic', 'Improvement']
  const mappingTypes = [...new Set([...DEFAULT_JIRA_TYPES, ...Object.keys(parsedMapping)])]

  const setMapping = (jiraType, posType) => {
    const m = { ...parsedMapping }
    if (posType) m[jiraType] = posType
    else delete m[jiraType]
    setJiraTypeMapping(JSON.stringify(m))
  }

  return (
    <div style={{ flex:1, overflowY:'auto' }}>
      <div style={{ padding:'20px 28px 16px', borderBottom:'1px solid var(--border)', position:'sticky', top:0, background:'var(--bg)', zIndex:10 }}>
        <div style={{ fontSize:'22px', fontWeight:700, letterSpacing:'-.4px' }}>{t('integrations.title')}</div>
        <div style={{ fontSize:'12px', color:'var(--text-muted)', marginTop:'2px', fontFamily:'var(--font-mono)' }}>
          {t('integrations.subtitle')}
        </div>
      </div>

      <div style={{ padding:'28px', maxWidth:'700px', display:'flex', flexDirection:'column', gap:'28px' }}>

        {/* General settings */}
        <Section title={t('integrations.general')} icon="&#9881;&#65039;">
          <div style={{ display:'flex', flexDirection:'column', gap:'16px' }}>
            <div>
              <label style={LABEL}>{t('integrations.capacity_label')}</label>
              <div style={{ display:'flex', gap:'10px', alignItems:'flex-end', marginTop:'6px' }}>
                <div style={{ width:'160px' }}>
                  <input type="number" min="1" max="500" value={capacity} onChange={e=>setCapacity(e.target.value)}
                    style={{ background:'var(--surface2)', border:'1px solid var(--border)', borderRadius:'var(--r-md)', color:'var(--text)', fontFamily:'var(--font-mono)', fontSize:'16px', padding:'8px 12px', outline:'none', width:'100%', fontWeight:600 }}
                    onFocus={e=>{e.target.style.borderColor='var(--accent)';e.target.style.boxShadow='0 0 0 3px var(--accent-glow)'}}
                    onBlur={e=>{e.target.style.borderColor='var(--border)';e.target.style.boxShadow='none'}}
                  />
                </div>
                <span style={{ fontSize:'13px', color:'var(--text-muted)', paddingBottom:'10px' }}>{t('integrations.capacity_unit')}</span>
                {userIsAdmin && <Btn variant="primary" onClick={saveGeneral} disabled={saving || !loaded}>{saving?'...':t('common.save')}</Btn>}
              </div>
              <div style={{ fontSize:'12px', color:'var(--text-muted)', marginTop:'6px' }}>
                {t('integrations.capacity_hint')}
              </div>
            </div>
          </div>
        </Section>

        {/* JIRA Integration */}
        <Section title={t('integrations.jira_title')} icon="&#128279;" badge={t('integrations.jira_badge')}>
          <Banner type="info">
            <span style={{ fontSize:'14px' }}>&#8505;</span>
            <div>
              <div style={{ fontWeight:600, marginBottom:'4px' }}>{t('integrations.jira_desc_title')}</div>
              <div style={{ lineHeight:1.6 }}>
                {t('integrations.jira_desc')}
              </div>
            </div>
          </Banner>

          <div style={{ display:'flex', flexDirection:'column', gap:'14px', marginTop:'16px' }}>
            {/* Auth type toggle */}
            <div>
              <label style={LABEL}>{t('integrations.auth_type')}</label>
              <div style={{ display:'flex', gap:'4px', marginTop:'6px', background:'var(--bg)', border:'1px solid var(--border)', borderRadius:'var(--r-lg)', padding:'3px', width:'fit-content' }}>
                <button onClick={() => setJiraAuthType('basic')} style={{ padding:'5px 14px', borderRadius:'var(--r-md)', border:'none', cursor:'pointer', background: jiraAuthType==='basic' ? 'var(--surface2)' : 'transparent', color: jiraAuthType==='basic' ? 'var(--text)' : 'var(--text-muted)', fontSize:'12px', fontFamily:'var(--font-ui)', fontWeight:500 }}>{t('integrations.basic_auth')}</button>
                <button onClick={() => setJiraAuthType('pat')} style={{ padding:'5px 14px', borderRadius:'var(--r-md)', border:'none', cursor:'pointer', background: jiraAuthType==='pat' ? 'var(--surface2)' : 'transparent', color: jiraAuthType==='pat' ? 'var(--text)' : 'var(--text-muted)', fontSize:'12px', fontFamily:'var(--font-ui)', fontWeight:500 }}>{t('integrations.pat_auth')}</button>
              </div>
            </div>

            <Input label={t('integrations.jira_url')} placeholder={t('integrations.jira_url_placeholder')} value={jiraUrl} onChange={e => setJiraUrl(e.target.value)} hint={t('integrations.jira_url_hint')} />
            {jiraAuthType === 'basic' && (
              <Input label={t('integrations.jira_email')} placeholder={t('integrations.jira_email_placeholder')} value={jiraEmail} onChange={e => setJiraEmail(e.target.value)} hint={t('integrations.jira_email_hint')} />
            )}
            <Input label={jiraAuthType === 'pat' ? t('integrations.jira_token_pat') : t('integrations.jira_token_api')} placeholder={jiraAuthType === 'pat' ? t('integrations.jira_token_pat_placeholder') : t('integrations.jira_token_api_placeholder')} value={jiraToken} onChange={e => setJiraToken(e.target.value)} mono />
            <Input label={t('integrations.project_key')} placeholder={t('integrations.project_key_placeholder')} value={jiraProjectKey} onChange={e => setJiraProjectKey(e.target.value)} hint={t('integrations.project_key_hint')} />

            <div style={{ display:'flex', gap:'10px', alignItems:'center', flexWrap:'wrap' }}>
              {userIsAdmin && <>
                <Btn onClick={testJira} disabled={jiraStatus==='checking'}>
                  {jiraStatus==='checking' ? t('integrations.checking') : t('integrations.test_connection')}
                </Btn>
                <Btn variant="primary" onClick={saveJira} disabled={saving}>{t('common.save')}</Btn>
              </>}
              {jiraStatus === 'ok'    && <span style={{ fontSize:'12px', color:'var(--green)' }}>{t('integrations.connected')}</span>}
              {jiraStatus === 'error' && <span style={{ fontSize:'12px', color:'var(--red)' }}>{t('integrations.connection_error')}</span>}
            </div>
          </div>

          {/* Custom field IDs */}
          <div style={{ marginTop:'20px', paddingTop:'16px', borderTop:'1px solid var(--border-subtle)' }}>
            <div style={{ fontSize:'12px', fontWeight:600, textTransform:'uppercase', letterSpacing:'0.07em', color:'var(--text-muted)', marginBottom:'14px' }}>{t('integrations.custom_fields')}</div>
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:'12px' }}>
              <Input label={t('integrations.lat_field')} placeholder={t('integrations.lat_placeholder')} value={jiraFieldLat} onChange={e => setJiraFieldLat(e.target.value)} mono hint={t('integrations.lat_hint')} />
              <Input label={t('integrations.rice_field')} placeholder={t('integrations.rice_placeholder')} value={jiraFieldRice} onChange={e => setJiraFieldRice(e.target.value)} mono hint={t('integrations.rice_hint')} />
            </div>
          </div>

          {/* Type mapping */}
          <div style={{ marginTop:'20px', paddingTop:'16px', borderTop:'1px solid var(--border-subtle)' }}>
            <div style={{ fontSize:'12px', fontWeight:600, textTransform:'uppercase', letterSpacing:'0.07em', color:'var(--text-muted)', marginBottom:'14px' }}>{t('integrations.type_mapping')}</div>
            <div style={{ background:'var(--surface2)', border:'1px solid var(--border)', borderRadius:'var(--r-lg)', overflow:'hidden' }}>
              <table style={{ width:'100%', borderCollapse:'collapse', fontSize:'12px' }}>
                <thead>
                  <tr style={{ borderBottom:'1px solid var(--border-subtle)' }}>
                    <th style={{ padding:'8px 12px', textAlign:'left', color:'var(--text-muted)', fontWeight:600, fontSize:'10.5px', textTransform:'uppercase', letterSpacing:'0.06em' }}>{t('integrations.jira_type')}</th>
                    <th style={{ padding:'8px 12px', textAlign:'left', color:'var(--text-muted)', fontWeight:600, fontSize:'10.5px', textTransform:'uppercase', letterSpacing:'0.06em' }}>{t('integrations.pos_type')}</th>
                  </tr>
                </thead>
                <tbody>
                  {mappingTypes.map(jt => (
                    <tr key={jt} style={{ borderBottom:'1px solid var(--border-subtle)' }}>
                      <td style={{ padding:'6px 12px', fontFamily:'var(--font-mono)', color:'var(--accent-hover)' }}>{jt}</td>
                      <td style={{ padding:'6px 12px' }}>
                        <select value={parsedMapping[jt] || ''} onChange={e => setMapping(jt, e.target.value)}
                          style={{ background:'var(--bg)', border:'1px solid var(--border)', borderRadius:'var(--r-sm)', color:'var(--text)', fontSize:'12px', padding:'4px 8px', fontFamily:'var(--font-ui)', outline:'none', cursor:'pointer' }}>
                          <option value="">{t('integrations.not_set')}</option>
                          <option value="product">{t('common.product')}</option>
                          <option value="tech">{t('common.tech')}</option>
                          <option value="risk">{t('common.risk')}</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div style={{ display:'flex', gap:'8px', marginTop:'10px', alignItems:'center' }}>
              <input placeholder={t('integrations.add_jira_type')} id="jira-new-type"
                style={{ background:'var(--surface2)', border:'1px solid var(--border)', borderRadius:'var(--r-md)', color:'var(--text)', fontSize:'12px', padding:'6px 10px', fontFamily:'var(--font-mono)', outline:'none', width:'180px' }}
                onKeyDown={e => { if (e.key === 'Enter' && e.target.value.trim()) { setMapping(e.target.value.trim(), 'product'); e.target.value = '' } }} />
              <span style={{ fontSize:'11px', color:'var(--text-muted)' }}>{t('integrations.enter_to_add')}</span>
            </div>
          </div>

          {/* Import / Export buttons */}
          <div style={{ marginTop:'20px', paddingTop:'16px', borderTop:'1px solid var(--border-subtle)' }}>
            <div style={{ fontSize:'12px', fontWeight:600, textTransform:'uppercase', letterSpacing:'0.07em', color:'var(--text-muted)', marginBottom:'14px' }}>{t('integrations.import_export')}</div>
            <div style={{ display:'flex', gap:'10px', alignItems:'center', flexWrap:'wrap' }}>
              {userIsAdmin && <>
                <Btn variant="primary" onClick={importJira} disabled={jiraWorking}>
                  {jiraWorking ? t('common.loading') : t('integrations.import_jira')}
                </Btn>
                <Btn variant="outline" onClick={exportJira} disabled={jiraWorking}>
                  {jiraWorking ? t('common.loading') : t('integrations.export_rice')}
                </Btn>
              </>}
            </div>

            {importResult && (
              <div style={{ marginTop:'14px', background:'var(--surface2)', border:'1px solid var(--border)', borderRadius:'var(--r-lg)', padding:'14px' }}>
                <div style={{ fontSize:'12px', fontWeight:600, marginBottom:'8px' }}>{t('integrations.import_result')}</div>
                <div style={{ display:'grid', gridTemplateColumns:'repeat(4, 1fr)', gap:'10px', fontSize:'12px' }}>
                  <StatBox label={t('integrations.total')} value={importResult.total_issues} />
                  <StatBox label={t('integrations.created_label')} value={importResult.created} color="var(--green)" />
                  <StatBox label={t('integrations.updated_label')} value={importResult.updated} color="var(--yellow)" />
                  <StatBox label={t('integrations.links_created')} value={importResult.links_created} color="var(--accent-hover)" />
                </div>
                {importResult.errors?.length > 0 && (
                  <div style={{ marginTop:'10px', fontSize:'11px', color:'var(--red)' }}>
                    {t('integrations.import_errors_line', { list: importResult.errors.slice(0, 5).join('; ') })}
                    {importResult.errors.length > 5 && ` ${t('integrations.import_errors_more', { count: importResult.errors.length - 5 })}`}
                  </div>
                )}
              </div>
            )}

            {exportResult && (
              <div style={{ marginTop:'14px', background:'var(--surface2)', border:'1px solid var(--border)', borderRadius:'var(--r-lg)', padding:'14px' }}>
                <div style={{ fontSize:'12px', fontWeight:600, marginBottom:'8px' }}>{t('integrations.export_result')}</div>
                <div style={{ display:'grid', gridTemplateColumns:'repeat(3, 1fr)', gap:'10px', fontSize:'12px' }}>
                  <StatBox label={t('integrations.updated_label')} value={exportResult.updated} color="var(--green)" />
                  <StatBox label={t('integrations.failed')} value={exportResult.failed} color="var(--red)" />
                  <StatBox label={t('integrations.skipped')} value={exportResult.skipped} color="var(--text-muted)" />
                </div>
              </div>
            )}
          </div>
        </Section>

        {/* CodeRadar Integration */}
        <Section title={t('integrations.coderadar_title')} icon="&#128279;" badge={t('integrations.jira_badge')}>
          <Banner type="info">
            <span style={{ fontSize:'14px' }}>&#8505;</span>
            <div>
              <div style={{ fontWeight:600, marginBottom:'4px' }}>{t('integrations.coderadar_desc_title')}</div>
              <div style={{ lineHeight:1.6 }}>
                {t('integrations.coderadar_desc')}
              </div>
            </div>
          </Banner>

          <div style={{ display:'flex', flexDirection:'column', gap:'14px', marginTop:'16px' }}>
            <Input label={t('integrations.coderadar_url')} placeholder={t('integrations.coderadar_url_placeholder')} value={crUrl} onChange={e=>setCrUrl(e.target.value)} hint={t('integrations.coderadar_url_hint')} />
            <Input label={t('integrations.coderadar_token')} placeholder={t('integrations.coderadar_token_placeholder')} value={crToken} onChange={e=>setCrToken(e.target.value)} mono />

            <div style={{ display:'flex', gap:'10px', alignItems:'center' }}>
              {userIsAdmin && <>
                <Btn onClick={testCodeRadar} disabled={crStatus==='checking'}>
                  {crStatus==='checking' ? t('integrations.checking') : t('integrations.test_connection')}
                </Btn>
                <Btn variant="primary" onClick={saveCodeRadar} disabled={saving}>{t('common.save')}</Btn>
              </>}
              {crStatus === 'ok'    && <span style={{ fontSize:'12px', color:'var(--green)' }}>{t('integrations.connected')}</span>}
              {crStatus === 'error' && <span style={{ fontSize:'12px', color:'var(--red)' }}>{t('integrations.connection_error')}</span>}
            </div>
          </div>

          <div style={{ marginTop:'24px', padding:'0', borderTop:'1px solid var(--border-subtle)', paddingTop:'20px' }}>
            <div style={{ fontSize:'12px', fontWeight:600, textTransform:'uppercase', letterSpacing:'0.07em', color:'var(--text-muted)', marginBottom:'14px' }}>{t('integrations.coderadar_arch_title')}</div>
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:'10px' }}>
              {[
                { title: t('integrations.coderadar_card_risks_title'), desc: t('integrations.coderadar_card_risks_desc'), icon: '&#9888;&#65039;', status: 'planned' },
                { title: t('integrations.coderadar_card_tech_title'), desc: t('integrations.coderadar_card_tech_desc'), icon: '&#128295;', status: 'planned' },
                { title: t('integrations.coderadar_card_metrics_title'), desc: t('integrations.coderadar_card_metrics_desc'), icon: '&#128202;', status: 'planned' },
                { title: t('integrations.coderadar_card_sync_title'), desc: t('integrations.coderadar_card_sync_desc'), icon: '&#128260;', status: 'planned' },
              ].map(item => (
                <div key={item.title} style={{ background:'var(--surface2)', border:'1px solid var(--border)', borderRadius:'var(--r-lg)', padding:'14px' }}>
                  <div style={{ display:'flex', alignItems:'center', gap:'8px', marginBottom:'6px' }}>
                    <span style={{ fontSize:'16px' }} dangerouslySetInnerHTML={{__html: item.icon}} />
                    <div style={{ fontWeight:600, fontSize:'13px', flex:1 }}>{item.title}</div>
                    <span style={{ fontSize:'10px', padding:'2px 7px', borderRadius:'4px', background:'rgba(99,102,241,.12)', color:'var(--accent-hover)', border:'1px solid rgba(99,102,241,.25)', fontFamily:'var(--font-mono)', fontWeight:600 }}>
                      {t('integrations.coderadar_planned')}
                    </span>
                  </div>
                  <div style={{ fontSize:'12px', color:'var(--text-muted)', lineHeight:1.5 }}>{item.desc}</div>
                </div>
              ))}
            </div>
          </div>
        </Section>

        {/* RICE 2.0 Reference */}
        <Section title={t('integrations.rice_ref')} icon="&#128208;">
          {[
            {
              type: t('integrations.rice_formula_product'),
              formula: 'S = (C/100) x M x A x R x I / E',
              color: '#fb923c',
              params: [
                ['C', 'Confidence', t('integrations.rice_prod_c')],
                ['M', 'Money', t('integrations.rice_prod_m')],
                ['A', 'Audience', t('integrations.rice_prod_a')],
                ['R', 'Reputation', t('integrations.rice_prod_r')],
                ['I', 'Impact', t('integrations.rice_prod_i')],
                ['E', 'Effort', t('integrations.rice_prod_e')],
              ]
            },
            {
              type: t('integrations.rice_formula_tech'),
              formula: 'S = (F x A x C x I) / E',
              color: '#fbbf24',
              params: [
                ['F', 'Frequency', t('integrations.rice_tech_f')],
                ['A', 'Applications', t('integrations.rice_tech_a')],
                ['C', 'Confidence', t('integrations.rice_tech_c')],
                ['I', 'Impact', t('integrations.rice_tech_i')],
                ['E', 'Effort', t('integrations.rice_tech_e')],
              ]
            },
            {
              type: t('integrations.rice_formula_risk'),
              formula: 'S = (D x C) / E',
              color: '#f87171',
              params: [
                ['D', 'Damage', t('integrations.rice_risk_d')],
                ['C', 'Confidence', t('integrations.rice_risk_c')],
                ['E', 'Effort', t('integrations.rice_risk_e')],
              ]
            },
          ].map(s => (
            <div key={s.type} style={{ background:'var(--surface2)', border:'1px solid var(--border)', borderRadius:'var(--r-lg)', padding:'16px', marginBottom:'10px' }}>
              <div style={{ display:'flex', alignItems:'center', gap:'10px', marginBottom:'10px' }}>
                <div style={{ width:'8px', height:'8px', borderRadius:'50%', background:s.color, flexShrink:0 }} />
                <div style={{ fontWeight:600, fontSize:'13px' }}>{s.type}</div>
                <div style={{ fontFamily:'var(--font-mono)', fontSize:'12px', color:'var(--accent-hover)', marginLeft:'auto' }}>{s.formula}</div>
              </div>
              <table style={{ width:'100%', borderCollapse:'collapse', fontSize:'12px' }}>
                <tbody>
                  {s.params.map(([k, name, desc]) => (
                    <tr key={k} style={{ borderTop:'1px solid var(--border-subtle)' }}>
                      <td style={{ padding:'5px 8px', fontFamily:'var(--font-mono)', color:s.color, fontWeight:600, width:'20px' }}>{k}</td>
                      <td style={{ padding:'5px 8px', color:'var(--text)', fontWeight:500, width:'100px' }}>{name}</td>
                      <td style={{ padding:'5px 8px', color:'var(--text-muted)' }}>{desc}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </Section>

      </div>
    </div>
  )
}

function StatBox({ label, value, color }) {
  return (
    <div style={{ textAlign:'center', padding:'8px', background:'var(--bg)', borderRadius:'var(--r-md)', border:'1px solid var(--border-subtle)' }}>
      <div style={{ fontSize:'18px', fontWeight:700, fontFamily:'var(--font-mono)', color: color || 'var(--text)', lineHeight:1 }}>{value}</div>
      <div style={{ fontSize:'10px', color:'var(--text-muted)', marginTop:'4px', textTransform:'uppercase', letterSpacing:'0.06em' }}>{label}</div>
    </div>
  )
}

function Section({ title, icon, badge, children }) {
  return (
    <div>
      <div style={{ display:'flex', alignItems:'center', gap:'10px', marginBottom:'16px', paddingBottom:'12px', borderBottom:'1px solid var(--border-subtle)' }}>
        <span style={{ fontSize:'16px' }} dangerouslySetInnerHTML={{__html: icon}} />
        <div style={{ fontWeight:600, fontSize:'16px' }}>{title}</div>
        {badge && <span style={{ fontSize:'10px', padding:'2px 7px', borderRadius:'4px', background:'var(--surface2)', color:'var(--text-muted)', border:'1px solid var(--border)', fontFamily:'var(--font-mono)' }}>{badge}</span>}
      </div>
      {children}
    </div>
  )
}

const LABEL = { fontSize:'11px', fontWeight:600, textTransform:'uppercase', letterSpacing:'0.07em', color:'var(--text-muted)', display:'block' }
