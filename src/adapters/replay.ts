import type { CollectorAdapter, Observation, Run } from '../domain.ts';
import { readFileSync } from 'node:fs';

/** Documentation-range addresses are fixture values, never inferred from the user's diagram. */
export const targetRoles = [
  ['dc', '域控', 'domain_controller', '192.0.2.10', 'LDAP'],
  ['mail', '邮箱服务器', 'mail_server', '192.0.2.20', 'SMTP'],
  ['web', 'Web 服务器', 'web_server', '192.0.2.30', 'HTTP'],
  ['sql', 'SQL 服务器', 'sql_server', '192.0.2.40', 'MSSQL'],
  ['ftp', 'FTP 服务器', 'ftp_server', '192.0.2.50', 'FTP'],
  ['manager', 'Manager', 'workstation', '192.0.2.60', 'SMB'],
  ['accountancy', 'Accountancy', 'workstation', '192.0.2.70', 'SMB'],
  ['programmer', 'Programmer', 'workstation', '192.0.2.80', 'SMB'],
  ['hr', 'HR', 'workstation', '192.0.2.90', 'SMB'],
] as const;

/** Replace this adapter when a real traffic-analysis input format is agreed. */
export class ReplayAdapter implements CollectorAdapter {
  id = 'traffic-replay-v1';

  collect(run: Readonly<Run>, phase: 'passive' | 'active'): Observation[] {
    if (run.scenario === 'no-progress' && phase === 'active') return [];
    const envelope = JSON.parse(readFileSync(new URL('../../fixtures/domain-observations.json', import.meta.url), 'utf8')) as { schemaVersion: number; observations: Observation[] };
    if (envelope.schemaVersion !== 1) throw new Error('不支持的观察记录格式版本');
    if (phase === 'passive' && run.scenario !== 'ready') {
      const first = { ...envelope.observations[0], externalId: 'passive-dc-asset' };
      delete first.service;
      return [first];
    }
    return envelope.observations.map(row => ({ ...row, provenance: 'demo',
      source: phase === 'passive' ? 'DEMO · 同事脚本接口 JSON 样例' : 'DEMO · 主动补充结果 JSON 回放' }));
  }
}
