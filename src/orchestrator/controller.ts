import { randomUUID } from 'node:crypto';
import { DomainError, type CollectorAdapter, type Run, type Scenario } from '../domain.ts';
import { targetRoles } from '../adapters/replay.ts';
import { StateStore } from '../state/store.ts';
import { ingest } from '../modules/evidence.ts';
import { evaluateCondition } from '../modules/condition.ts';
import { planAssessment, validateTask } from '../modules/planner.ts';
import { renderReport } from '../modules/report.ts';

const terminal = new Set(['completed_demo', 'stopped', 'step_limit']);
function log(run: Run, kind: string, message: string, evidenceIds: string[] = []): void {
  run.events.push({ revision: run.revision + 1, at: new Date().toISOString(), stage: run.stage, kind, message, evidenceIds });
}

/** Central coordinator; each committed step performs exactly one bounded module transition. */
export class Controller {
  store: StateStore;
  adapter: CollectorAdapter;

  constructor(store: StateStore, adapter: CollectorAdapter) { this.store = store; this.adapter = adapter; }

  create(scenario: Scenario = 'sparse', automatic = false): Run {
    if (!['sparse', 'ready', 'no-progress'].includes(scenario)) throw new DomainError('未知演示场景');
    const at = new Date().toISOString();
    return this.store.create({ id: randomUUID(), title: 'AD 实验域 · 模块化评估演示', scenario, automatic,
      status: 'running', stage: 'passive', revision: 0, decisions: 0, maxDecisions: 20,
      createdAt: at, updatedAt: at, allowedTargets: targetRoles.map(row => row[0]),
      assets: [], evidence: [], tasks: [], events: [], activeAttempts: 0 });
  }

  step(id: string, revision: number): Run {
    return this.store.update(id, revision, run => {
      if (terminal.has(run.status) || run.status === 'waiting_evidence') throw new DomainError('任务已停止；等待证据的任务请先导入记录', 409);
      if (run.decisions >= run.maxDecisions) {
        run.status = 'step_limit'; run.automatic = false;
        log(run, 'decision_limit', '已达到编排决策上限，流程停止。'); return;
      }
      run.decisions += 1;
      switch (run.stage) {
        case 'passive': {
          const ids = ingest(run, this.adapter.collect(run, 'passive'));
          log(run, 'passive_ingested', `接收被动统计回放，新增 ${ids.length} 条证据。`, ids);
          run.stage = 'condition'; break;
        }
        case 'condition': {
          run.gate = evaluateCondition(run);
          log(run, run.gate.ready ? 'gate_yes' : 'gate_no', run.gate.ready
            ? 'Yes：规划前置信息齐备，进入路径规划。' : 'No：前置信息不足，转入信息补充。', run.gate.checks.flatMap(check => check.evidenceIds));
          if (run.gate.ready) run.stage = 'planning';
          else if (run.activeAttempts > 0) {
            run.status = 'waiting_evidence'; run.automatic = false;
            log(run, 'no_progress', '采集后仍缺少证据，暂停等待新记录，避免重复采集。');
          } else run.stage = 'active';
          break;
        }
        case 'active': {
          const ids = ingest(run, this.adapter.collect(run, 'active'));
          run.activeAttempts += 1;
          log(run, 'active_replayed', `主动采集适配器返回 ${ids.length} 条演示记录，同步共享状态。`, ids);
          run.stage = 'condition'; break;
        }
        case 'planning':
          planAssessment(run);
          log(run, 'plan_validated', `生成 ${run.tasks.length} 个评估任务，目标、证据与验收条件已校验。`);
          run.stage = 'capabilities'; break;
        case 'capabilities': {
          const basis = run.tasks[0];
          if (!basis) throw new DomainError('缺少评估任务');
          for (const [module, label] of [['initial_access', '初始访问'], ['privilege', '权限提升'], ['lateral', '横向移动']]) {
            const task = { id: `module-${module}`, module, targetId: basis.targetId, objective: `${label}模块能力接入`,
              doneWhen: '实现独立适配器与验证用例后启用。', basisIds: [...basis.basisIds], dependsOn: [basis.id], status: 'pending_adapter' as const };
            validateTask(task, run); run.tasks.push(task);
          }
          log(run, 'capabilities_pending', '三个能力模块已登记为待接入，未执行渗透操作。');
          run.stage = 'report'; break;
        }
        case 'report':
          log(run, 'demo_completed', '演示闭环完成：流程与证据已保存，评估任务仍待实际核验。');
          run.status = 'completed_demo'; run.automatic = false; run.stage = 'done';
          run.report = renderReport(run); break;
        case 'done': throw new DomainError('流程已结束', 409);
      }
    });
  }

  control(id: string, revision: number, action: 'pause' | 'resume' | 'stop'): Run {
    return this.store.update(id, revision, run => {
      if (terminal.has(run.status)) throw new DomainError('已结束的任务不能继续操作', 409);
      if (action === 'resume' && run.status === 'waiting_evidence') throw new DomainError('请先导入新证据', 409);
      run.status = action === 'stop' ? 'stopped' : action === 'pause' ? 'paused' : 'running';
      run.automatic = action === 'resume';
      log(run, action, action === 'pause' ? '用户暂停。' : action === 'resume' ? '用户继续自动演示。' : '用户停止任务。');
    });
  }

  import(id: string, revision: number, rows: unknown): Run {
    return this.store.update(id, revision, run => {
      if (terminal.has(run.status)) throw new DomainError('请创建新任务后导入证据', 409);
      const ids = ingest(run, rows);
      log(run, 'evidence_imported', `外部导入新增 ${ids.length} 条记录。`, ids);
      if (ids.length && run.status === 'waiting_evidence') {
        run.status = 'paused'; run.stage = 'condition'; run.gate = undefined;
      }
    });
  }

  /** A timer may advance only runs explicitly placed in automatic mode. */
  tick(): void {
    for (const run of this.store.list()) if (run.status === 'running' && run.automatic) {
      try { this.step(run.id, run.revision); }
      catch (error) {
        if (error instanceof DomainError && error.code === 409) continue;
        this.store.update(run.id, run.revision, draft => {
          draft.status = 'paused'; draft.automatic = false;
          log(draft, 'module_failed', `模块执行失败并暂停：${error instanceof Error ? error.message : '未知错误'}`);
        });
      }
    }
  }
}
