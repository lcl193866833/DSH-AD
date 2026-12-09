import type { ConditionResult, Run } from '../domain.ts';

/** Initial demo gate describes information sufficiency, not exploitability or access. */
export function evaluateCondition(run: Readonly<Run>): ConditionResult {
  const directory = run.evidence.filter(row => row.assetId === 'dc' && row.service === 'LDAP');
  const surface = run.evidence.filter(row => row.assetId !== 'dc' && row.service !== undefined);
  const inScope = run.assets.every(asset => run.allowedTargets.includes(asset.id));
  const checks = [
    { name: '目录服务证据', passed: directory.length > 0, explanation: '已知域控资产具有 LDAP 服务记录。', evidenceIds: directory.map(row => row.id) },
    { name: '业务服务证据', passed: surface.length > 0, explanation: '至少一个业务目标具有服务记录。', evidenceIds: surface.map(row => row.id) },
    { name: '目标范围', passed: inScope && run.assets.length > 0, explanation: '资产必须属于本次任务的角色清单。', evidenceIds: [] },
  ];
  return { ready: checks.every(check => check.passed), meaning: '满足评估路径规划的前置信息；不表示存在漏洞或已获得初始访问。', checks };
}
