import { openSync, readFileSync, writeFileSync, unlinkSync, closeSync } from 'node:fs';

/** Prevent two DSH processes from recovering or automatically driving the same database. */
export function acquireOwnership(path: string): () => void {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const descriptor = openSync(path, 'wx', 0o600);
      writeFileSync(descriptor, String(process.pid)); closeSync(descriptor);
      return () => { if (readFileSync(path, 'utf8') === String(process.pid)) unlinkSync(path); };
    } catch (error) {
      if (!(error instanceof Error) || !('code' in error) || error.code !== 'EEXIST') throw error;
      const owner = Number(readFileSync(path, 'utf8'));
      if (!Number.isSafeInteger(owner) || owner <= 0) throw new Error('状态锁无效，请检查 .local/state.lock');
      try { process.kill(owner, 0); }
      catch (check) {
        if (check instanceof Error && 'code' in check && check.code === 'ESRCH') { unlinkSync(path); continue; }
        throw check;
      }
      throw new Error(`已有 DSH 进程 ${owner} 使用此 AD 状态目录`);
    }
  }
  throw new Error('无法取得 AD 状态目录所有权');
}
