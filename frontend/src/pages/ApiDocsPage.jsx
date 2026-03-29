const SECTIONS = [
  {
    title: 'Health',
    description: 'Server health check (public)',
    endpoints: [
      { method:'GET', path:'/api/health', desc:'Health check, product count, timestamp', auth:false },
    ]
  },
  {
    title: 'Auth',
    description: 'Authentication and registration',
    endpoints: [
      { method:'POST', path:'/api/auth/register', desc:'Register new user (viewer role)', body:'email, password (>=8), name', auth:false },
      { method:'GET',  path:'/api/auth/verify-email', desc:'Verify email by token', params:'token (query)', auth:false },
      { method:'POST', path:'/api/auth/login', desc:'Login, returns JWT + user', body:'email, password', auth:false },
      { method:'POST', path:'/api/auth/forgot-password', desc:'Send password reset', body:'email', auth:false },
      { method:'POST', path:'/api/auth/reset-password', desc:'Reset password with token', body:'token, password (>=8)', auth:false },
      { method:'GET',  path:'/api/auth/me', desc:'Current user profile', auth:true },
    ]
  },
  {
    title: 'Users',
    description: 'User management (admin only)',
    endpoints: [
      { method:'GET',    path:'/api/users', desc:'List all users', role:'admin' },
      { method:'POST',   path:'/api/users', desc:'Create user', body:'email, password, name, role', role:'admin' },
      { method:'PATCH',  path:'/api/users/:id', desc:'Update user (name, role, active, password)', role:'admin' },
      { method:'DELETE', path:'/api/users/:id', desc:'Deactivate user', role:'admin' },
    ]
  },
  {
    title: 'Products',
    description: 'Product portfolio management',
    endpoints: [
      { method:'GET',    path:'/api/products', desc:'List non-archived products with task counts', auth:true },
      { method:'GET',    path:'/api/products/:id', desc:'Single product details', auth:true },
      { method:'POST',   path:'/api/products', desc:'Create product', body:'name, description?, criticality?, owner?, roadmap_owner?, color?', role:'manage' },
      { method:'PATCH',  path:'/api/products/:id', desc:'Update product', body:'name?, description?, criticality?, owner?, roadmap_owner?, color?', role:'manage' },
      { method:'DELETE', path:'/api/products/:id', desc:'Archive product', role:'manage' },
    ]
  },
  {
    title: 'Tasks (Product-scoped)',
    description: 'CRUD for tasks within a product',
    endpoints: [
      { method:'GET',    path:'/api/products/:productId/tasks', desc:'List tasks for product', params:'type?, status?', auth:true },
      { method:'GET',    path:'/api/products/:productId/tasks/:id', desc:'Task details + history + approval', auth:true },
      { method:'POST',   path:'/api/products/:productId/tasks', desc:'Create task (may trigger approval)', body:'type, name, + RICE fields', role:'write' },
      { method:'PATCH',  path:'/api/products/:productId/tasks/:id', desc:'Update task, logs history', body:'name?, status?, RICE fields?, actual_effort?', role:'write' },
      { method:'DELETE', path:'/api/products/:productId/tasks/:id', desc:'Archive task', role:'manage' },
      { method:'GET',    path:'/api/products/:productId/tasks/:id/history', desc:'Full change history for task', auth:true },
    ]
  },
  {
    title: 'Unified Queue',
    description: 'Cross-product task operations',
    endpoints: [
      { method:'GET',   path:'/api/unified', desc:'Unified backlog with 5:2:1 interleave, blocker boost, effective_score', auth:true },
      { method:'GET',   path:'/api/tasks/:id', desc:'Get any task by ID with product join', auth:true },
      { method:'PATCH', path:'/api/tasks/:id', desc:'Update any task by ID (unified queue edit)', body:'name?, status?, RICE fields?, product_id?', role:'write' },
    ]
  },
  {
    title: 'Roadmap',
    description: 'Quarter planning and capacity',
    endpoints: [
      { method:'GET', path:'/api/roadmap', desc:'Next 4 quarters with tasks, capacity, adjustments', auth:true },
      { method:'GET', path:'/api/roadmap/justification', desc:'Human-readable roadmap justification for management', auth:true },
    ]
  },
  {
    title: 'Analytics',
    description: 'Dashboard statistics and calibration',
    endpoints: [
      { method:'GET', path:'/api/analytics', desc:'Dashboard: product count, task stats, per-product counts, top tasks', auth:true },
      { method:'GET', path:'/api/analytics/calibration', desc:'Plan/fact effort calibration for done tasks', auth:true },
    ]
  },
  {
    title: 'Quarter Adjustments',
    description: 'Capacity deductions (vacations, other projects)',
    endpoints: [
      { method:'GET',    path:'/api/quarter-adjustments', desc:'List all quarter adjustments', auth:true },
      { method:'POST',   path:'/api/quarter-adjustments', desc:'Create/upsert adjustment', body:'quarter, label, days_off', role:'admin' },
      { method:'DELETE', path:'/api/quarter-adjustments/:id', desc:'Delete adjustment', role:'admin' },
    ]
  },
  {
    title: 'Approvals',
    description: 'Task approval workflow',
    endpoints: [
      { method:'GET',   path:'/api/approvals', desc:'List pending approvals with task/product info', auth:true },
      { method:'PATCH', path:'/api/approvals/:id', desc:'Approve or reject', body:'action (approved|rejected), note?', role:'manage' },
    ]
  },
  {
    title: 'Releases',
    description: 'Release management',
    endpoints: [
      { method:'GET',    path:'/api/releases', desc:'List releases with task counts', params:'product_id?', auth:true },
      { method:'GET',    path:'/api/releases/:id', desc:'Release with tasks', auth:true },
      { method:'POST',   path:'/api/releases', desc:'Create release', body:'product_id, name, quarter, capacity?', role:'manage' },
      { method:'POST',   path:'/api/releases/:id/tasks', desc:'Add task to release', body:'task_id', role:'manage' },
      { method:'DELETE', path:'/api/releases/:id/tasks/:taskId', desc:'Remove task from release', role:'manage' },
    ]
  },
  {
    title: 'Settings',
    description: 'Application configuration',
    endpoints: [
      { method:'GET',   path:'/api/settings', desc:'Get all settings as key-value object', auth:true },
      { method:'PATCH', path:'/api/settings', desc:'Update settings', body:'quarter_capacity?, rice_high_threshold?, jira_url?, jira_token?, ...', role:'admin' },
    ]
  },
  {
    title: 'JIRA Integration',
    description: 'Import/export with JIRA (admin only)',
    endpoints: [
      { method:'POST', path:'/api/jira/test', desc:'Test JIRA connection', role:'admin' },
      { method:'POST', path:'/api/jira/import', desc:'Import/update tasks from JIRA project', role:'admin' },
      { method:'POST', path:'/api/jira/export-scores', desc:'Export RICE scores back to JIRA', role:'admin' },
    ]
  },
]

const MC = { GET:'#22c55e', POST:'#6366f1', PATCH:'#f59e0b', DELETE:'#ef4444', PUT:'#38bdf8' }

function EndpointRow({ ep }) {
  return (
    <div style={{ display:'flex', alignItems:'flex-start', gap:'12px', padding:'10px 14px', borderBottom:'1px solid var(--border-subtle)' }}>
      <span style={{ fontSize:'10px', fontWeight:700, fontFamily:'var(--font-mono)', padding:'2px 8px', borderRadius:'4px', background:`${MC[ep.method]}18`, color:MC[ep.method], border:`1px solid ${MC[ep.method]}30`, minWidth:'52px', textAlign:'center', flexShrink:0 }}>{ep.method}</span>
      <div style={{ flex:1, minWidth:0 }}>
        <code style={{ fontFamily:'var(--font-mono)', fontSize:'12px', color:'var(--text)', wordBreak:'break-all' }}>{ep.path}</code>
        <div style={{ fontSize:'12px', color:'var(--text-muted)', marginTop:'2px' }}>{ep.desc}</div>
        {ep.body && (
          <div style={{ fontSize:'11px', marginTop:'4px' }}>
            <span style={{ color:'var(--text-dim)', fontWeight:600 }}>Body: </span>
            <span style={{ fontFamily:'var(--font-mono)', color:'var(--text-muted)' }}>{ep.body}</span>
          </div>
        )}
        {ep.params && (
          <div style={{ fontSize:'11px', marginTop:'2px' }}>
            <span style={{ color:'var(--text-dim)', fontWeight:600 }}>Params: </span>
            <span style={{ fontFamily:'var(--font-mono)', color:'var(--text-muted)' }}>{ep.params}</span>
          </div>
        )}
      </div>
      <div style={{ flexShrink:0 }}>
        {ep.role ? (
          <span style={{ fontSize:'9px', fontWeight:600, fontFamily:'var(--font-mono)', padding:'1px 6px', borderRadius:'3px', background:'var(--accent-glow)', color:'var(--accent-hover)', border:'1px solid rgba(99,102,241,.3)', textTransform:'uppercase' }}>{ep.role}</span>
        ) : ep.auth ? (
          <span style={{ fontSize:'9px', fontWeight:600, fontFamily:'var(--font-mono)', padding:'1px 6px', borderRadius:'3px', background:'var(--green-bg)', color:'var(--green)', border:'1px solid rgba(34,197,94,.25)', textTransform:'uppercase' }}>auth</span>
        ) : (
          <span style={{ fontSize:'9px', fontWeight:600, fontFamily:'var(--font-mono)', padding:'1px 6px', borderRadius:'3px', background:'rgba(100,116,139,.1)', color:'var(--text-dim)', textTransform:'uppercase' }}>public</span>
        )}
      </div>
    </div>
  )
}

export function ApiDocsPage() {
  return (
    <div style={{ flex:1, overflowY:'auto' }}>
      <div style={{ padding:'20px 28px 16px', borderBottom:'1px solid var(--border)', position:'sticky', top:0, background:'var(--bg)', zIndex:10 }}>
        <div style={{ fontSize:'22px', fontWeight:700, letterSpacing:'-.4px' }}>API Documentation</div>
        <div style={{ fontSize:'12px', color:'var(--text-muted)', marginTop:'2px' }}>
          Base URL: <code style={{ fontFamily:'var(--font-mono)', background:'var(--surface2)', padding:'1px 6px', borderRadius:'3px' }}>http://localhost:3001</code>
          &nbsp;&middot;&nbsp;Auth: <code style={{ fontFamily:'var(--font-mono)', background:'var(--surface2)', padding:'1px 6px', borderRadius:'3px' }}>Authorization: Bearer &lt;jwt&gt;</code>
        </div>
      </div>

      <div style={{ padding:'24px 28px', maxWidth:'900px' }}>

        <div style={{ background:'var(--surface2)', border:'1px solid var(--border-subtle)', borderRadius:'var(--r-lg)', padding:'14px 16px', marginBottom:'24px', fontSize:'12px', color:'var(--text-muted)', lineHeight:1.7 }}>
          <strong style={{ color:'var(--text)' }}>Authentication:</strong> All endpoints except those marked <em>public</em> require a JWT token.
          Obtain a token via <code style={{ fontFamily:'var(--font-mono)', fontSize:'11px' }}>POST /api/auth/login</code>.
          Role-based access is enforced server-side: <code style={{ fontFamily:'var(--font-mono)', fontSize:'11px' }}>admin</code>, <code style={{ fontFamily:'var(--font-mono)', fontSize:'11px' }}>manage</code> (admin + portfolio_owner + product_owner), <code style={{ fontFamily:'var(--font-mono)', fontSize:'11px' }}>write</code> (manage + task_creator).
        </div>

        {SECTIONS.map(section => (
          <div key={section.title} style={{ marginBottom:'28px' }}>
            <div style={{ display:'flex', alignItems:'baseline', gap:'12px', marginBottom:'10px' }}>
              <h2 style={{ fontSize:'15px', fontWeight:700, color:'var(--accent-hover)' }}>{section.title}</h2>
              <span style={{ fontSize:'11px', color:'var(--text-dim)' }}>{section.description}</span>
            </div>
            <div style={{ border:'1px solid var(--border)', borderRadius:'var(--r-xl)', overflow:'hidden' }}>
              {section.endpoints.map((ep,i) => <EndpointRow key={i} ep={ep} />)}
            </div>
          </div>
        ))}

      </div>
    </div>
  )
}
