/**
 * JIRA REST API v2 client.
 * Supports both Jira Cloud (Basic Auth: email + API token)
 * and Jira Server/Data Center (Personal Access Token).
 */

function buildAuthHeader(config) {
  if (config.auth_type === 'pat') {
    return `Bearer ${config.token}`;
  }
  const encoded = Buffer.from(`${config.email}:${config.token}`).toString('base64');
  return `Basic ${encoded}`;
}

function baseUrl(config) {
  return config.url.replace(/\/+$/, '');
}

async function jiraFetch(config, path, opts = {}) {
  const url = `${baseUrl(config)}/rest/api/2${path}`;
  const { headers: extraHeaders, timeout, ...rest } = opts;
  const res = await fetch(url, {
    ...rest,
    headers: {
      'Authorization': buildAuthHeader(config),
      'Accept': 'application/json',
      'Content-Type': 'application/json',
      ...extraHeaders,
    },
    signal: AbortSignal.timeout(timeout || 15000),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    const err = new Error(`JIRA API ${res.status}: ${res.statusText}`);
    err.status = res.status;
    err.body = body;
    throw err;
  }
  return res.json();
}

export async function testConnection(config) {
  const me = await jiraFetch(config, '/myself');
  return { ok: true, user: me.displayName || me.name, email: me.emailAddress };
}

/**
 * Fetch all issues from a JIRA project, paginated.
 * @param {object} config - { url, email, token, auth_type }
 * @param {string} projectKey - JIRA project key
 * @param {object} fieldIds - { lat: 'customfield_XXXXX', rice: 'customfield_YYYYY' }
 * @returns {Array} array of normalized issue objects
 */
export async function fetchIssues(config, projectKey, fieldIds = {}) {
  const customFields = [];
  if (fieldIds.lat) customFields.push(fieldIds.lat);
  if (fieldIds.rice) customFields.push(fieldIds.rice);

  const fields = [
    'summary', 'issuetype', 'status', 'components', 'fixVersions',
    'issuelinks', 'description', 'priority',
    ...customFields,
  ].join(',');

  const jql = `project = "${projectKey}" ORDER BY key ASC`;
  const maxResults = 100;
  let startAt = 0;
  let total = Infinity;
  const allIssues = [];

  while (startAt < total) {
    const data = await jiraFetch(config,
      `/search?jql=${encodeURIComponent(jql)}&fields=${fields}&maxResults=${maxResults}&startAt=${startAt}`
    );
    total = data.total;
    if (!data.issues || data.issues.length === 0) break;

    for (const issue of data.issues) {
      allIssues.push(normalizeIssue(config, issue, fieldIds));
    }
    startAt += data.issues.length;
  }

  return allIssues;
}

function normalizeIssue(config, issue, fieldIds) {
  const f = issue.fields || {};
  const components = (f.components || []).map(c => c.name);
  const fixVersions = (f.fixVersions || []).map(v => v.name);

  const links = (f.issuelinks || []).map(link => {
    if (link.outwardIssue && link.type?.outward?.toLowerCase().includes('block')) {
      return { type: 'blocks', key: link.outwardIssue.key };
    }
    if (link.inwardIssue && link.type?.inward?.toLowerCase().includes('block')) {
      return { type: 'is_blocked_by', key: link.inwardIssue.key };
    }
    if (link.outwardIssue) {
      return { type: 'relates_to', key: link.outwardIssue.key };
    }
    if (link.inwardIssue) {
      return { type: 'relates_to', key: link.inwardIssue.key };
    }
    return null;
  }).filter(Boolean);

  let lat = null;
  if (fieldIds.lat && f[fieldIds.lat]) {
    const raw = f[fieldIds.lat];
    lat = typeof raw === 'string' ? raw
        : Array.isArray(raw) ? raw.map(v => v.value || v.name || v).join(', ')
        : raw.value || raw.name || String(raw);
  }

  let riceScore = null;
  if (fieldIds.rice && f[fieldIds.rice] != null) {
    riceScore = parseFloat(f[fieldIds.rice]);
    if (isNaN(riceScore)) riceScore = null;
  }

  return {
    key: issue.key,
    summary: f.summary || '',
    description: typeof f.description === 'string' ? f.description : '',
    issueType: f.issuetype?.name || 'Task',
    status: f.status?.name || '',
    components,
    fixVersions,
    fixVersion: fixVersions[0] || null,
    links,
    lat,
    riceScore,
    url: `${baseUrl(config)}/browse/${issue.key}`,
    projectKey: issue.key.split('-')[0],
  };
}

/**
 * Push RICE score to a single JIRA issue custom field.
 */
export async function pushRiceScore(config, issueKey, score, riceFieldId) {
  const url = `${baseUrl(config)}/rest/api/2/issue/${issueKey}`;
  const body = JSON.stringify({ fields: { [riceFieldId]: score } });
  const res = await fetch(url, {
    method: 'PUT',
    headers: {
      'Authorization': buildAuthHeader(config),
      'Accept': 'application/json',
      'Content-Type': 'application/json',
    },
    body,
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) {
    const errBody = await res.text().catch(() => '');
    throw new Error(`JIRA PUT ${issueKey} ${res.status}: ${errBody}`);
  }
  return true;
}
