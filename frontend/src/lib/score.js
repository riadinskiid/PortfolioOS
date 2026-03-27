// RICE 2.0 scoring formulas

// Product: S = (C/100) * M * A * R * I / E
export function calcProductScore({confidence=50,money=0,audience=0,reputation=1,impact=1,effort=1}={}) {
  return Math.round((confidence/100)*money*audience*reputation*impact/Math.max(effort,0.1)*100)/100
}

// Tech: S = F * A * C * I / E
export function calcTechScore({frequency=0,applications=0,tech_confidence=1,tech_impact=1,tech_effort=1}={}) {
  return Math.round((frequency*applications*tech_confidence*tech_impact)/Math.max(tech_effort,0.1)*100)/100
}

// Risk: S = D * C * U / (E * T)
// T = time_to_trigger (months), U = urgency_coeff
export function calcRiskScore({damage=1,risk_confidence=1,risk_effort=1,time_to_trigger=12,urgency_coeff=1}={}) {
  return Math.round((damage*risk_confidence*urgency_coeff)/(Math.max(risk_effort,0.1)*Math.max(time_to_trigger,0.1))*100)/100
}

export function getScore(task) {
  if (!task) return 0
  if (task.score !== undefined && task.score !== null) return task.score
  if (task.type==='product') return calcProductScore(task)
  if (task.type==='tech')    return calcTechScore(task)
  return calcRiskScore(task)
}

export function getEffectiveScore(task) {
  if (!task) return 0
  if (task.effective_score !== undefined && task.effective_score !== null) return task.effective_score
  if (task.manual_override && task.score) return task.score
  if (task.jira_rice_score != null && (!task.score || task.score === 0)) return task.jira_rice_score
  return getScore(task)
}

export function getBaseScore(task) {
  if (!task) return 0
  if (task.base_score !== undefined && task.base_score !== null) return task.base_score
  if (task.manual_override && task.score) return task.score
  if (task.jira_rice_score != null && (!task.score || task.score === 0)) return task.jira_rice_score
  return getScore(task)
}

export const TYPE_COLOR  = {product:'#fb923c',tech:'#fbbf24',risk:'#f87171'}
export const TYPE_BG     = {product:'var(--orange-bg)',tech:'var(--yellow-bg)',risk:'var(--red-bg)'}
export const TYPE_BORDER = {product:'rgba(249,115,22,.25)',tech:'rgba(245,158,11,.25)',risk:'rgba(239,68,68,.25)'}
export const TYPE_LABEL  = {product:'ПРОДУКТ',tech:'ТЕХДОЛГ',risk:'РИСК'}

export const ROLE_LABEL = {admin:'Администратор',portfolio_owner:'Владелец портфеля',product_owner:'Владелец продукта',task_creator:'Инициатор задач',viewer:'Наблюдатель'}
export const ROLE_COLOR = {admin:'var(--red)',portfolio_owner:'var(--accent-hover)',product_owner:'var(--green)',task_creator:'var(--yellow)',viewer:'var(--text-muted)'}

export const ROLE_DESCRIPTION = {
  admin:           'Полный доступ: пользователи, настройки, продукты, задачи',
  portfolio_owner: 'Управление продуктами, релизами, апрувы задач',
  product_owner:   'Управление задачами и апрувы в своих продуктах',
  task_creator:    'Создание и редактирование задач в продуктах',
  viewer:          'Просмотр всех данных без права изменения',
}

export function canWrite(role)  { return ['admin','portfolio_owner','product_owner','task_creator'].includes(role) }
export function canManage(role) { return ['admin','portfolio_owner','product_owner'].includes(role) }
export function isAdmin(role)   { return ['admin','portfolio_owner'].includes(role) }
