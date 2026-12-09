import type { Context } from '@deepseek-ai/cordis';
import { defineTool } from '@deepseek-ai/dsh-tools';
import './controller.ts';
import type { Run } from '../domain.ts';

export const name = 'ad-demo-tools';
export const inject = ['adController', 'tools', 'systemPrompt'];

function summary(run: Run): string {
  return JSON.stringify({ id: run.id, revision: run.revision, status: run.status, stage: run.stage,
    decisions: run.decisions, assets: run.assets.length, evidence: run.evidence.length,
    plannedTasks: run.tasks.filter(task => task.status === 'planned').length,
    pendingAdapters: run.tasks.filter(task => task.status === 'pending_adapter').map(task => task.module),
    latestEvent: run.events.at(-1), gate: run.gate, dataMode: 'demo' });
}

/** Expose the same controller operations used by the demonstration interface. */
export function apply(ctx: Context): void {
  const controller = ctx.adController.controller;
  const output = {
    schema: { type: 'string' as const },
    render: (_args: unknown, value: string) => [{ type: 'text' as const, text: value }],
  };
  ctx.tools.register(defineTool({
    name: 'ad_demo_create', description: '创建模块化 AD 演示任务。所有采集使用标明 demo 的回放数据。',
    parameters: { scenario: { type: 'string', required: true, enum: ['sparse', 'ready', 'no-progress'], description: 'sparse 展示 No→补充→Yes；ready 直接 Yes；no-progress 等待证据。' } },
    output, async execute(args) { return summary(controller.create(args.scenario as 'sparse' | 'ready' | 'no-progress')); },
  }));
  ctx.tools.register(defineTool({
    name: 'ad_demo_step', description: '推进一个已存在演示任务的一个模块。必须使用上一结果中的最新 revision；返回值包括共享状态和证据。',
    parameters: {
      run_id: { type: 'string', required: true },
      revision: { type: 'integer', required: true },
    }, output,
    async execute(args) { return summary(controller.step(args.run_id, args.revision)); },
  }));
  ctx.tools.register(defineTool({
    name: 'ad_demo_status', description: '读取演示任务的最新状态摘要；detail=true 时返回完整证据。run_id 省略时列出任务摘要。',
    parameters: { run_id: { type: 'string' }, detail: { type: 'boolean' } }, output,
    async execute(args) {
      if (args.run_id) return args.detail ? JSON.stringify(controller.store.get(args.run_id)) : summary(controller.store.get(args.run_id));
      return JSON.stringify(controller.store.list().map(run => ({ id: run.id, revision: run.revision, stage: run.stage, status: run.status })));
    },
  }));
  ctx.tools.register(defineTool({
    name: 'ad_demo_report', description: '导出演示任务的证据报告；未结束时返回当前阶段报告。',
    parameters: { run_id: { type: 'string', required: true } }, output,
    async execute(args) { const { renderReport } = await import('../modules/report.ts'); return renderReport(controller.store.get(args.run_id)); },
  }));
  ctx.systemPrompt.section({ name: 'ad:demo-controller', order: 6100, interpolate: false,
    text: '模块化 AD 演示工具已启用。用户请求演示时使用 ad_demo_create → ad_demo_step → ad_demo_status / ad_demo_report。每步使用最新 revision，最多推进 20 次；遇 completed_demo、waiting_evidence、stopped、step_limit 停止。演示证据不是实际环境发现，pending_adapter 不代表执行成功。保留既有 AD 知识插件的规则。' });
  console.log('[dsh-ad] registered ad_demo_create, ad_demo_step, ad_demo_status, ad_demo_report');
}
