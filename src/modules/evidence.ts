import { createHash } from 'node:crypto';
import { DomainError, type Observation, type Run } from '../domain.ts';

/** Validate the full batch before accepting any observation. */
export function validateObservations(value: unknown, run: Readonly<Run>): Observation[] {
  if (!Array.isArray(value) || value.length > 500) throw new DomainError('observations 必须是最多 500 条记录的数组');
  return value.map((item: unknown) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) throw new DomainError('无效的证据记录');
    const row = item as Record<string, unknown>;
    const fields = ['externalId', 'assetId', 'label', 'role', 'source', 'observedAt'] as const;
    for (const key of fields) if (typeof row[key] !== 'string' || !row[key].trim() || row[key].length > 300) {
      throw new DomainError(`证据字段 ${key} 缺失或过长`);
    }
    if (!run.allowedTargets.includes(String(row.assetId))) throw new DomainError(`目标不在当前任务范围：${row.assetId}`);
    if (!Number.isFinite(Date.parse(String(row.observedAt)))) throw new DomainError('observedAt 不是有效时间');
    if (row.provenance !== 'demo' && row.provenance !== 'imported') throw new DomainError('必须声明 demo 或 imported 来源');
    for (const key of ['address', 'service']) if (row[key] !== undefined && (typeof row[key] !== 'string' || row[key].length > 200)) {
      throw new DomainError(`无效字段 ${key}`);
    }
    const result: Observation = {
      externalId: String(row.externalId), assetId: String(row.assetId), label: String(row.label), role: String(row.role),
      source: String(row.source), observedAt: String(row.observedAt), provenance: row.provenance,
    };
    if (typeof row.address === 'string') result.address = row.address;
    if (typeof row.service === 'string') result.service = row.service;
    if (row.attributes !== undefined) {
      if (!row.attributes || typeof row.attributes !== 'object' || Array.isArray(row.attributes)) throw new DomainError('attributes 必须是对象');
      const entries = Object.entries(row.attributes);
      if (entries.length > 24 || entries.some(([key, val]) => key.length > 80 || !['string', 'number', 'boolean'].includes(typeof val) || String(val).length > 400 || typeof val === 'number' && !Number.isFinite(val))) throw new DomainError('attributes 字段类型或大小不符合要求');
      result.attributes = Object.fromEntries(entries.sort(([a], [b]) => a.localeCompare(b))) as Record<string, string | number | boolean>;
    }
    return result;
  });
}

/** Content fingerprints make replay and repeated imports idempotent. */
export function ingest(run: Run, input: unknown): string[] {
  const rows = validateObservations(input, run);
  const added: string[] = [];
  for (const row of rows) {
    const fingerprint = createHash('sha256').update(JSON.stringify(row)).digest('hex');
    if (run.evidence.some(entry => entry.fingerprint === fingerprint)) continue;
    const id = `ev-${fingerprint.slice(0, 16)}`;
    run.evidence.push({ ...row, id, fingerprint, receivedAt: new Date().toISOString() });
    let asset = run.assets.find(entry => entry.id === row.assetId);
    if (!asset) {
      asset = { id: row.assetId, label: row.label, role: row.role, services: [], evidenceIds: [] };
      run.assets.push(asset);
    }
    if (row.address) asset.address = row.address;
    if (row.service && !asset.services.includes(row.service)) asset.services.push(row.service);
    asset.evidenceIds.push(id);
    added.push(id);
  }
  return added;
}
