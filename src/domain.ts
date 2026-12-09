/** Domain records shared by adapters, the coordinator, storage, and DSH tools. */
export type Stage = 'passive' | 'condition' | 'active' | 'planning' | 'capabilities' | 'report' | 'done';
export type RunStatus = 'running' | 'paused' | 'completed_demo' | 'waiting_evidence' | 'stopped' | 'step_limit';
export type Scenario = 'sparse' | 'ready' | 'no-progress';
export type Provenance = 'demo' | 'imported';

export interface Observation {
  externalId: string;
  assetId: string;
  label: string;
  role: string;
  address?: string;
  service?: string;
  source: string;
  provenance: Provenance;
  observedAt: string;
  attributes?: Record<string, string | number | boolean>;
}

export interface Evidence extends Observation {
  id: string;
  fingerprint: string;
  receivedAt: string;
}

export interface Asset {
  id: string;
  label: string;
  role: string;
  address?: string;
  services: string[];
  evidenceIds: string[];
}

export interface ConditionResult {
  ready: boolean;
  meaning: string;
  checks: { name: string; passed: boolean; explanation: string; evidenceIds: string[] }[];
}

export interface Task {
  id: string;
  module: string;
  targetId: string;
  objective: string;
  doneWhen: string;
  basisIds: string[];
  dependsOn: string[];
  status: 'planned' | 'completed_demo' | 'pending_adapter';
}

export interface RunEvent {
  revision: number;
  at: string;
  stage: Stage;
  kind: string;
  message: string;
  evidenceIds: string[];
}

export interface Run {
  id: string;
  title: string;
  scenario: Scenario;
  status: RunStatus;
  stage: Stage;
  revision: number;
  decisions: number;
  maxDecisions: number;
  automatic: boolean;
  createdAt: string;
  updatedAt: string;
  allowedTargets: string[];
  assets: Asset[];
  evidence: Evidence[];
  tasks: Task[];
  events: RunEvent[];
  activeAttempts: number;
  gate?: ConditionResult;
  report?: string;
}

/** Each collector returns observations; persistence and deduplication belong to the coordinator. */
export interface CollectorAdapter {
  id: string;
  collect(run: Readonly<Run>, phase: 'passive' | 'active'): Observation[];
}

/** HTTP errors and revision conflicts use the same semantics in every consumer. */
export class DomainError extends Error {
  code: number;
  constructor(message: string, code = 400) {
    super(message);
    this.code = code;
  }
}

export const moduleCatalog = [
  { id: 'passive', label: '被动信息收集', state: 'replay', description: '接收上层流量统计；当前使用带来源标记的回放适配器。' },
  { id: 'condition', label: '条件函数', state: 'implemented', description: '基于证据判断规划前置信息是否完整。' },
  { id: 'active', label: '主动信息收集', state: 'replay', description: '条件不足时补充信息；当前回放固定记录。' },
  { id: 'planning', label: '路径规划', state: 'implemented', description: '生成带证据引用、目标范围与验收条件的评估任务。' },
  { id: 'initial_access', label: '初始访问', state: 'pending_adapter', description: '保留模块位置，等待后续能力适配器。' },
  { id: 'privilege', label: '权限提升', state: 'pending_adapter', description: '保留模块位置，等待后续能力适配器。' },
  { id: 'lateral', label: '横向移动', state: 'pending_adapter', description: '保留模块位置，等待后续能力适配器。' },
  { id: 'report', label: '证据与报告', state: 'implemented', description: '导出流程、证据、待核验任务与功能边界。' },
] as const;
