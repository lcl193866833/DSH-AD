import type { Run } from '../domain.ts';

/** Keep imported claims and demonstration evidence distinguishable in exported prose. */
export function renderReport(run: Readonly<Run>): string {
  return [
    `# ${run.title}`, '', `任务：${run.id}`, `生成时间：${new Date().toISOString()}`, '',
    '这是模块化编排演示。服务存在不代表漏洞成立；初始访问、权限提升、横向移动尚未接入执行适配器。', '',
    `## 共享状态`, `资产 ${run.assets.length} · 证据 ${run.evidence.length} · 任务 ${run.tasks.length}`,
    `演示证据 ${run.evidence.filter(row => row.provenance === 'demo').length} · 外部导入记录 ${run.evidence.filter(row => row.provenance === 'imported').length}（导入声明尚需独立核验）`, '',
    '## 条件判断', run.gate?.meaning ?? '尚未评估',
    ...(run.gate?.checks.map(check => `- ${check.passed ? '通过' : '缺失'}：${check.name}；依据 ${check.evidenceIds.join(', ') || '无服务证据'}`) ?? []), '',
    '## 评估任务', ...run.tasks.map(task => `- [${task.status}] ${task.objective}\n  目标：${task.targetId}；依据：${task.basisIds.join(', ')}\n  验收：${task.doneWhen}`), '',
    '## 证据清单', ...run.evidence.map(row => `- ${row.id} | ${row.provenance} | ${row.label} | ${row.service ?? '服务未知'} | ${row.source} | ${row.observedAt}${row.attributes ? `\n  属性：${JSON.stringify(row.attributes)}` : ''}`), '',
    '## 执行轨迹', ...run.events.map(event => `- r${event.revision} ${event.kind}：${event.message}`), '',
    '## 待补充', '- 实际 IP / 网段 / 域名与范围配置。', '- 上层流量平台的数据接口。', '- 真实采集与经验证的能力模块。', '',
  ].join('\n');
}
