async function dropTabValues(onlyId) {
  const keys = Object.keys(await chrome.storage.local.get(null))
    .filter((k) => onlyId === undefined ? k.startsWith('db:tab:') : k === 'db:tab:' + onlyId)
  if (keys.length) chrome.storage.local.remove(keys)
}

chrome.runtime.onStartup.addListener(async () => {
  dropTabValues()
  if (!(await chrome.storage.local.get('remember:all'))['remember:all']) chrome.storage.local.remove('db:all')
})
chrome.runtime.onInstalled.addListener(() => dropTabValues())
chrome.tabs.onRemoved.addListener((tabId) => dropTabValues(tabId))

// One at a time: two frames asking at once would both pick the same rule id and one would fail.
let corsQueue = Promise.resolve()
function allowCors(host) {
  const run = corsQueue.then(() => addCorsRule(host))
  corsQueue = run.catch(() => {})
  return run
}

async function addCorsRule(host) {
  const rules = await chrome.declarativeNetRequest.getSessionRules()
  if (rules.some((r) => r.condition.requestDomains?.includes(host))) return
  await chrome.declarativeNetRequest.updateSessionRules({ addRules: [{
    id: Math.max(0, ...rules.map((r) => r.id)) + 1,
    condition: { requestDomains: [host], resourceTypes: ['media'] },
    action: { type: 'modifyHeaders', responseHeaders: [{ header: 'Access-Control-Allow-Origin', operation: 'set', value: '*' }] },
  }] })
}

chrome.runtime.onMessage.addListener((msg, sender, send) => {
  if (msg?.cors) {
    allowCors(msg.cors).then(() => send(true), () => send(false))
    return true
  }
  if (msg !== 'tab' || !sender.tab) return
  const url = sender.tab.url
  send({ id: sender.tab.id, host: url?.startsWith('http') ? new URL(url).hostname : null })
})
