#!/usr/bin/env node
/**
 * 可信度自测：插件记录的执行结果 vs 独立复跑同一命令。
 *
 * 目的：回答“怎么判断工具真的执行成功了”。
 * 做法：跑一次真实步骤，取出 result 里的 stdout/时间戳/退出码；
 *       再用 spawnSync 独立执行同一条 argv，比较输出指纹。
 */
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { importPassiveJson } from '../src/pentest/importer.ts';
import { Executor } from '../src/pentest/executor.ts';

const sha = (text: string) => createHash('sha256').update(text).digest('hex').slice(0, 16);
const password = process.env.AD_LAB_PASSWORD;
if (!password) { console.error('缺少 AD_LAB_PASSWORD'); process.exit(2); }

const raw = JSON.parse(readFileSync('fixtures/lab-domain-info.json', 'utf8')) as unknown;
const store = importPassiveJson(raw, {
  knownCredentials: [{ username: 'administrator', secret: password, level: 'domain_admin' }],
});

const executor = new Executor(store, { dryRun: false, timeoutMs: 60_000, maxStepsPerPlan: 6 });
executor.plan(2);

// 只跑第一步（smb 探测），把其余的标 skipped
store.update(store.read().revision, draft => {
  draft.plan!.steps.slice(1).forEach(step => { step.status = 'skipped'; });
});

const outcome = executor.step();
const state = store.read();
const record = state.plan!.steps.find(step => step.id === outcome?.stepId);
const result = record?.result;

console.log('== 插件记录的结果 ==');
console.log(JSON.stringify({
  stepId: record?.id,
  techniqueId: record?.techniqueId,
  ok: result?.ok,
  executed: result?.executed,
  exitCode: result?.exitCode,
  startedAt: result?.startedAt,
  finishedAt: result?.finishedAt,
  durationMs: result ? Date.parse(result.finishedAt) - Date.parse(result.startedAt) : null,
  stdoutSha256_16: result ? sha(result.stdout) : null,
  stdout: result?.stdout,
  stderr: result?.stderr,
}, null, 2));

console.log('\n== 独立复跑同一条命令 ==');
const argv = record?.command ?? [];
const direct = spawnSync(argv[0]!, argv.slice(1), { encoding: 'utf8', timeout: 60_000 });
const directOut = String(direct.stdout ?? '');
console.log(JSON.stringify({
  argv: argv.join(' '),
  exitCode: direct.status,
  stdoutSha256_16: sha(directOut),
  stdout: directOut,
}, null, 2));

console.log('\n== 对比 ==');
const recorded = (result?.stdout ?? '').trim();
const live = directOut.trim();
console.log(`插件记录 sha16: ${sha(recorded)}`);
console.log(`独立复跑 sha16: ${sha(live)}`);
console.log(`输出完全一致: ${recorded === live}`);
console.log(`退出码一致: ${result?.exitCode === direct.status}`);
