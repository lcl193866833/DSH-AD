import { DomainError, type Run, type Task } from '../domain.ts';

/** Validate a proposed task before it can enter authoritative state. */
export function validateTask(task: Task, run: Readonly<Run>): void {
  if (!run.allowedTargets.includes(task.targetId)) throw new DomainError('计划目标超出范围');
  if (!task.objective.trim() || !task.doneWhen.trim()) throw new DomainError('任务必须具有目标与验收条件');
  if (!task.basisIds.length || task.basisIds.some(id => !run.evidence.some(row => row.id === id))) throw new DomainError('计划缺少有效证据引用');
  if (task.dependsOn.some(id => id === task.id || !run.tasks.some(row => row.id === id))) throw new DomainError('无效的任务依赖');
  if (run.tasks.some(row => row.id === task.id)) throw new DomainError('任务 ID 重复');
}

/** The first planner builds verification tasks from observed services only. */
export function planAssessment(run: Run): void {
  if (!run.gate?.ready) throw new DomainError('前置信息不足，不能生成评估计划');
  const targets = run.assets.filter(asset => asset.services.length).slice(0, 4);
  for (const asset of targets) {
    const task: Task = {
      id: `review-${asset.id}`, module: 'planning', targetId: asset.id,
      objective: `核验 ${asset.label} 的 ${asset.services.join('/')} 服务记录与配置基线`,
      doneWhen: '保存有来源和时间的配置或服务证据，区分配置风险与已验证漏洞。',
      basisIds: [...asset.evidenceIds], dependsOn: [], status: 'planned',
    };
    validateTask(task, run);
    run.tasks.push(task);
  }
}
