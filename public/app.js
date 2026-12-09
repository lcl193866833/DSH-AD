const $ = id => document.getElementById(id);
const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const statusLabels = { running: '运行中', paused: '已暂停', completed_demo: '演示已完成', waiting_evidence: '等待新证据', stopped: '已停止', step_limit: '达到决策上限', planned: '待核验', pending_adapter: '待接入', implemented: '已实现', replay: 'JSON 回放' };
const stageLabels = { passive: '被动信息收集', condition: '条件判断', active: '主动信息收集', planning: '路径规划', capabilities: '能力模块登记', report: '生成报告', done: '演示完成' };
let selectedId = null;
let current = null;
let modules = [];
let busy = false;

async function api(path, data) {
  const response = await fetch(path, data === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
  const value = await response.json();
  if (!response.ok) throw new Error(value.error || `请求失败 ${response.status}`);
  return value;
}

function showError(message) { $('error').textContent = message; $('error').hidden = !message; }
async function act(fn) {
  if (busy) return;
  busy = true;
  render(current);
  showError('');
  try { await fn(); } catch (error) { showError(error.message); }
  finally { await refresh(); busy = false; render(current); }
}

function render(run) {
  current = run;
  const ended = !run || ['completed_demo', 'stopped', 'step_limit'].includes(run.status);
  $('start').disabled = busy;
  $('new').disabled = busy;
  $('step').disabled = busy || ended || run.status === 'waiting_evidence' || run.automatic;
  $('pause').disabled = busy || ended || !run.automatic;
  $('resume').disabled = busy || ended || run.status === 'waiting_evidence' || run.automatic;
  $('stop').disabled = busy || ended;
  $('import').disabled = busy || ended;
  $('download').classList.toggle('disabled', !run);
  $('download').href = run ? `/api/runs/${run.id}/report` : '#';
  if (!run) return;
  $('run-status').textContent = statusLabels[run.status];
  $('run-revision').textContent = `r${run.revision} · 决策 ${run.decisions}/${run.maxDecisions}`;
  $('asset-count').textContent = run.assets.length;
  $('evidence-count').textContent = run.evidence.length;
  const imported = run.evidence.filter(row => row.provenance === 'imported').length;
  $('evidence-origin').textContent = `演示 ${run.evidence.length - imported} · 导入 ${imported}`;
  $('task-count').textContent = run.tasks.length;
  $('stage-badge').textContent = stageLabels[run.stage];
  $('run-id').textContent = `任务 ${run.id.slice(0, 8)} · ${new Date(run.createdAt).toLocaleString('zh-CN')}`;
  $('gate-badge').textContent = run.gate ? run.gate.ready ? 'YES · 通过' : 'NO · 信息不足' : '待评估';
  $('gate-badge').classList.toggle('success', run.gate?.ready === true);
  $('checks').innerHTML = run.gate ? run.gate.checks.map(check => `<div class="check"><span class="check-icon ${check.passed ? 'passed' : ''}">${check.passed ? '✓' : '−'}</span><div><strong>${escape(check.name)}</strong><p>${escape(check.explanation)}</p><small>${check.evidenceIds.length ? `${check.evidenceIds.length} 条证据支持` : '暂无服务证据引用'}</small></div></div>`).join('') : '<p class="empty">等待条件函数评估。</p>';
  const completedStages = new Set(run.events.map(event => event.stage));
  document.querySelectorAll('[data-module]').forEach(node => {
    const module = node.dataset.module;
    node.classList.toggle('done', completedStages.has(module));
    node.classList.toggle('current', module === run.stage || module === 'orchestrator' && run.status === 'running' || module === 'state' && run.evidence.length > 0);
    node.classList.toggle('pending', ['initial_access', 'privilege', 'lateral'].includes(module));
  });
  $('timeline').innerHTML = run.events.length ? run.events.map(event => `<div class="event"><span class="event-pin"></span><small>r${event.revision}</small><div><strong>${escape(event.message)}</strong><span>${escape(stageLabels[event.stage])} · ${new Date(event.at).toLocaleTimeString('zh-CN')}${event.evidenceIds.length ? ` · ${event.evidenceIds.length} 条证据` : ''}</span></div><code>${escape(event.kind)}</code></div>`).join('') : '<p class="empty">任务已创建，等待第一步。</p>';
  $('assets').innerHTML = run.assets.length ? run.assets.map(asset => `<tr><td><strong>${escape(asset.label)}</strong><small>${escape(asset.role)}</small></td><td><code>${escape(asset.address || '未知')}</code></td><td>${escape(asset.services.join(', ') || '待补充')}</td><td>${asset.evidenceIds.length}</td></tr>`).join('') : '<tr><td colspan="4" class="empty">暂无资产</td></tr>';
  $('tasks').innerHTML = run.tasks.length ? run.tasks.map(task => `<article class="task"><div><span class="pill ${task.status === 'pending_adapter' ? 'muted' : ''}">${escape(statusLabels[task.status])}</span><small>${escape(task.id)}</small></div><strong>${escape(task.objective)}</strong><p>${escape(task.doneWhen)}</p><small>依据：${task.basisIds.length} 条证据${task.dependsOn.length ? ` · 依赖 ${escape(task.dependsOn.join(', '))}` : ''}</small></article>`).join('') : '<p class="empty">等待生成评估任务。</p>';
  $('evidence-total').textContent = `${run.evidence.length} 条`;
  $('evidence-rows').innerHTML = run.evidence.map(row => `<tr><td><code title="${escape(row.id)}">${escape(row.id.slice(0, 14))}…</code></td><td>${escape(row.label)}<small>${escape(row.service || row.attributes?.objectType || '资产记录')}</small></td><td>${escape(row.source)}${row.attributes ? `<small>${escape(Object.entries(row.attributes).map(([k,v]) => `${k}: ${v}`).join(' · '))}</small>` : ''}</td><td><span class="pill ${row.provenance === 'demo' ? 'muted' : ''}">${row.provenance === 'demo' ? '演示' : '外部导入'}</span></td><td>${escape(new Date(row.observedAt).toLocaleString('zh-CN'))}</td></tr>`).join('') || '<tr><td colspan="5" class="empty">暂无证据</td></tr>';
}

async function refresh() {
  try {
    const value = await api('/api/state');
    $('connection').textContent = '● 已连接 DSH Runtime';
    modules = value.modules;
    if (!selectedId && value.runs.length) selectedId = value.runs[0].id;
    const options = value.runs.map(run => `<option value="${escape(run.id)}">${escape(run.id.slice(0, 8))} · ${escape(statusLabels[run.status])}</option>`).join('');
    $('history').innerHTML = options || '<option>尚无任务</option>';
    if (selectedId) $('history').value = selectedId;
    $('module-list').innerHTML = modules.map(module => `<div class="module-row"><span>${escape(module.label)}</span><i class="${module.state}">${escape(statusLabels[module.state])}</i></div>`).join('');
    render(value.runs.find(run => run.id === selectedId));
  } catch (error) {
    $('connection').textContent = '● 连接中断';
    showError(error.message);
  }
}

$('start').onclick = () => act(async () => { const run = await api('/api/runs', { scenario: $('scenario').value, automatic: true }); selectedId = run.id; });
$('new').onclick = () => act(async () => { const run = await api('/api/runs', { scenario: $('scenario').value, automatic: false }); selectedId = run.id; });
for (const action of ['step', 'pause', 'resume', 'stop']) $(action).onclick = () => act(async () => {
  if (current) await api(`/api/runs/${current.id}/${action}`, { revision: current.revision });
});
$('history').onchange = async event => { selectedId = event.target.value; await refresh(); };
$('import').onclick = () => act(async () => {
  if (!current) return;
  const value = JSON.parse($('import-data').value);
  await api(`/api/runs/${current.id}/import`, { revision: current.revision, observations: Array.isArray(value) ? value : value.observations });
});
$('import-data').value = JSON.stringify([{ externalId: 'script-output-001', assetId: 'dc', label: '域控', role: 'domain_controller', address: '192.0.2.10', service: 'LDAP', source: '同事脚本接口 · 示例', provenance: 'demo', observedAt: new Date().toISOString(), attributes: { domain: 'corp.demo.test' } }], null, 2);
document.querySelectorAll('g[data-module]').forEach(node => node.addEventListener('click', () => {
  const module = modules.find(item => item.id === node.dataset.module);
  $('module-detail').innerHTML = module ? `<strong>${escape(module.label)} · ${escape(statusLabels[module.state])}</strong><p>${escape(module.description)}</p>` : '<strong>中央编排 / 全局状态</strong><p>界面与 DSH 工具共享同一个控制器和 SQLite 状态。每步使用版本号提交。</p>';
}));
refresh();
setInterval(() => { if (!busy) refresh(); }, 1100);
