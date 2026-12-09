import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DomainError, type Run } from '../domain.ts';

/** One SQLite transaction commits a snapshot and its complete revision history. */
export class StateStore {
  private db: DatabaseSync;

  constructor(path: string) {
    if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
    this.db = new DatabaseSync(path);
    this.db.exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;');
    this.db.exec('CREATE TABLE IF NOT EXISTS runs (id TEXT PRIMARY KEY, revision INTEGER NOT NULL, updated_at TEXT NOT NULL, snapshot TEXT NOT NULL)');
  }

  create(run: Run): Run {
    this.db.prepare('INSERT INTO runs VALUES (?, ?, ?, ?)').run(run.id, run.revision, run.updatedAt, JSON.stringify(run));
    return structuredClone(run);
  }

  get(id: string): Run {
    const row = this.db.prepare('SELECT snapshot FROM runs WHERE id = ?').get(id);
    if (!row) throw new DomainError('任务不存在', 404);
    return JSON.parse(String(row.snapshot)) as Run;
  }

  list(): Run[] {
    return this.db.prepare('SELECT snapshot FROM runs ORDER BY updated_at DESC, id DESC').all()
      .map(row => JSON.parse(String(row.snapshot)) as Run);
  }

  /** Revision validation and mutation run under the same write transaction. */
  update(id: string, expectedRevision: number, mutate: (run: Run) => void): Run {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const run = this.get(id);
      if (run.revision !== expectedRevision) throw new DomainError('状态已变化，请刷新后重试', 409);
      mutate(run);
      run.revision += 1;
      run.updatedAt = new Date().toISOString();
      this.db.prepare('UPDATE runs SET revision=?, updated_at=?, snapshot=? WHERE id=?')
        .run(run.revision, run.updatedAt, JSON.stringify(run), id);
      this.db.exec('COMMIT');
      return run;
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }

  /** On restart, preserve the next stage while requiring explicit resumption. */
  recover(): void {
    for (const run of this.list()) {
      if (run.status === 'running') this.update(run.id, run.revision, draft => {
        draft.status = 'paused';
        draft.automatic = false;
        draft.events.push({ revision: draft.revision + 1, at: new Date().toISOString(), stage: draft.stage,
          kind: 'recovered', message: '进程重启：状态已恢复并暂停，等待继续。', evidenceIds: [] });
      });
    }
  }

  close(): void { this.db.close(); }
}
