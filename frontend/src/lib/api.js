const BASE = '/api'

// Token storage
let _token = localStorage.getItem('portfolio_token') || ''

export function saveToken(t) {
  _token = t || ''
  if (t) localStorage.setItem('portfolio_token', t)
  else   localStorage.removeItem('portfolio_token')
}
export function loadToken() {
  _token = localStorage.getItem('portfolio_token') || ''
  return _token
}

async function req(path, opts = {}) {
  const res = await fetch(BASE + path, {
    headers: {
      'Content-Type': 'application/json',
      ...(_token ? { Authorization: `Bearer ${_token}` } : {}),
      ...opts.headers,
    },
    ...opts,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  })
  if (res.status === 401 && path !== '/auth/login') {
    saveToken('')
    window.dispatchEvent(new Event('auth:logout'))
    throw new Error('Сессия истекла. Войдите снова.')
  }
  if (!res.ok) {
    const e = await res.json().catch(() => ({ error: { message: res.statusText } }))
    throw new Error(e.error?.message || 'Request failed')
  }
  return res.json()
}

export const api = {
  auth: {
    login:          (email, password)        => req('/auth/login',           { method:'POST', body:{email,password} }),
    register:       (name, email, password)  => req('/auth/register',        { method:'POST', body:{name,email,password} }),
    me:             ()                       => req('/auth/me'),
    forgotPassword: (email)                  => req('/auth/forgot-password', { method:'POST', body:{email} }),
    resetPassword:  (token, password)        => req('/auth/reset-password',  { method:'POST', body:{token,password} }),
    verifyEmail:    (token)                  => req(`/auth/verify-email?token=${token}`),
  },
  users: {
    list:   ()       => req('/users'),
    create: (d)      => req('/users',      { method:'POST',  body:d }),
    update: (id, d)  => req(`/users/${id}`,{ method:'PATCH', body:d }),
    delete: (id)     => req(`/users/${id}`,{ method:'DELETE' }),
  },
  products: {
    list:   ()       => req('/products'),
    get:    (id)     => req(`/products/${id}`),
    create: (d)      => req('/products',       { method:'POST',  body:d }),
    update: (id, d)  => req(`/products/${id}`, { method:'PATCH', body:d }),
    delete: (id)     => req(`/products/${id}`, { method:'DELETE' }),
  },
  tasks: {
    list:    (pid, p={}) => req(`/products/${pid}/tasks${Object.keys(p).length ? '?'+new URLSearchParams(p) : ''}`),
    get:     (pid, id)   => req(`/products/${pid}/tasks/${id}`),
    history: (pid, id)   => req(`/products/${pid}/tasks/${id}/history`),
    create:  (pid, d)    => req(`/products/${pid}/tasks`,     { method:'POST',  body:d }),
    update:  (pid, id, d)=> req(`/products/${pid}/tasks/${id}`,{ method:'PATCH', body:d }),
    delete:  (pid, id)   => req(`/products/${pid}/tasks/${id}`,{ method:'DELETE' }),
  },
  releases: {
    list:       (p={})         => req('/releases'+(Object.keys(p).length?'?'+new URLSearchParams(p):'')),
    get:        (id)           => req(`/releases/${id}`),
    create:     (d)            => req('/releases',                  { method:'POST',   body:d }),
    addTask:    (id, task_id)  => req(`/releases/${id}/tasks`,      { method:'POST',   body:{task_id} }),
    removeTask: (id, taskId)   => req(`/releases/${id}/tasks/${taskId}`,{ method:'DELETE' }),
  },
  approvals: {
    list:    ()                   => req('/approvals'),
    resolve: (id, action, note)   => req(`/approvals/${id}`, { method:'PATCH', body:{action,note} }),
  },
  settings: {
    get:    ()  => req('/settings'),
    update: (d) => req('/settings', { method:'PATCH', body:d }),
  },
  jira: {
    test:         ()  => req('/jira/test',          { method:'POST' }),
    import:       ()  => req('/jira/import',        { method:'POST' }),
    exportScores: ()  => req('/jira/export-scores', { method:'POST' }),
  },
  taskDirect: {
    get:    (id)     => req(`/tasks/${id}`),
    update: (id, d)  => req(`/tasks/${id}`, { method:'PATCH', body:d }),
  },
  quarterAdjustments: {
    list:   ()     => req('/quarter-adjustments'),
    create: (d)    => req('/quarter-adjustments', { method:'POST', body:d }),
    delete: (id)   => req(`/quarter-adjustments/${id}`, { method:'DELETE' }),
  },
  analytics:     () => req('/analytics'),
  calibration:   () => req('/analytics/calibration'),
  roadmap:       () => req('/roadmap'),
  justification: () => req('/roadmap/justification'),
  unified:       () => req('/unified'),
  health:        () => req('/health'),
}
