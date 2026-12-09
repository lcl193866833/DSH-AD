#!/usr/bin/env node
/**
 * AD 渗透面板（独立进程）。
 *
 * 与 DSH 插件共享同一份领域代码，但持有自己的进程内状态：
 * 面板负责可视化与点击执行，DSH 负责对话式操作，二者不要同时操作同一任务。
 *
 * 启动：node src/panel/server.ts --port 3120 --host 127.0.0.1
 */
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { SharedStore } from '../pentest/state.ts';
import { Executor } from '../pentest/executor.ts';
import { importPassiveJson, summarize } from '../pentest/importer.ts';
import { planAttack } from '../pentest/planner.ts';
import { renderReport } from '../pentest/report.ts';
import { renderCommand } from '../pentest/tools.ts';
import { PentestError, type SharedState } from '../pentest/types.ts';

const projectRoot = fileURLToPath(new URL('../../', import.meta.url));
const publicRoot = join(projectRoot, 'public', 'pentest');

const { values } = parseArgs({
  options: {
    port: { type: 'string', default: '3120' },
    host: { type: 'string', default: '127.0.0.1' },
    state: { type: 'string', default: join(projectRoot, '.local', 'pentest-state.json') },
  },
});

let store: SharedStore | null = null;
let executor: Executor | null = null;
let dryRun = true;
const token = randomBytes(24).toString('base64url');

function requireSession(): { store: SharedStore; executor: Executor } {
  if (!store || !executor) throw new PentestError('尚未导入被动 JSON', 412);
  return { store, executor };
}

function rebuildExecutor(): void {
  executor = store ? new Executor(store, { dryRun, timeoutMs: 180_000, maxStepsPerPlan: 8 }) : null;
}

function json(res: ServerResponse, code: number, value: unknown): void {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(value));
}

async function body(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += Buffer.byteLength(chunk);
    if (size > 512_000) throw new PentestError('请求超过 500KB', 413);
    chunks.push(Buffer.from(chunk));
  }
  const value: unknown = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new PentestError('请求必须是 JSON 对象');
  return value as Record<string, unknown>;
}

function sameSecret(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && left.length > 0 && timingSafeEqual(left, right);
}

/** 发给前端的视图：命令已遮蔽、凭据只保留指纹。 */
function viewState(detail: boolean) {
  const { store: current } = requireSession();
  const state: Readonly<SharedState> = current.read();
  const secrets = state.credentials.map(item => item.secret);
  const safe = {
    ...state,
    credentials: state.credentials.map(item => ({ ...item, secret: '***' })),
    plan: state.plan
      ? {
          ...state.plan,
          steps: state.plan.steps.map(step => ({
            ...step,
            command: renderCommand(step.command, secrets),
            result: step.result
              ? { ...step.result, stdout: step.result.stdout, stderr: step.result.stderr }
              : undefined,
          })),
        }
      : undefined,
  };
  if (detail) return safe;
  return {
    ...summarize(state),
    dryRun,
    phase: state.phase,
    plan: state.plan
      ? {
          id: state.plan.id,
          steps: state.plan.steps.map(step => ({
            id: step.id,
            techniqueId: step.techniqueId,
            role: step.role,
            target: step.target,
            status: step.status,
            tool: step.tool,
            displayCommand: renderCommand(step.command, secrets),
            expectedEvidence: step.expectedEvidence,
            rationale: step.rationale,
            durationMs: step.result ? Date.parse(step.result.finishedAt) - Date.parse(step.result.startedAt) : null,
          })),
        }
      : null,
    findings: state.findings,
    credentials: safe.credentials,
    access: state.access,
    log: state.log.slice(-40),
  };
}

const server = createServer(async (req, res) => {
  try {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'",
    );
    const host = req.headers.host ?? '';
    const url = new URL(req.url ?? '/', `http://${host}`);

    if (url.pathname === '/health') {
      json(res, 200, { ok: true });
      return;
    }

    // 入口：带 token 时种 cookie 后重定向，之后页面不再暴露 token
    if (req.method === 'GET' && url.pathname === '/' && sameSecret(url.searchParams.get('token') ?? '', token)) {
      res.writeHead(303, {
        Location: '/',
        'Set-Cookie': `ad_panel=${token}; HttpOnly; SameSite=Strict; Path=/`,
        'Cache-Control': 'no-store',
      });
      res.end();
      return;
    }

    const staticFiles: Record<string, [string, string]> = {
      '/': ['index.html', 'text/html; charset=utf-8'],
      '/app.js': ['app.js', 'text/javascript; charset=utf-8'],
      '/style.css': ['style.css', 'text/css; charset=utf-8'],
    };
    const asset = staticFiles[url.pathname];
    if (req.method === 'GET' && asset) {
      const file = join(publicRoot, asset[0]);
      if (!existsSync(file)) throw new PentestError(`缺少前端文件 ${asset[0]}`, 500);
      res.writeHead(200, { 'Content-Type': asset[1] });
      res.end(readFileSync(file));
      return;
    }

    const cookie = req.headers.cookie?.split(';').map(item => item.trim()).find(item => item.startsWith('ad_panel='))?.slice(9) ?? '';
    const bearer = req.headers.authorization?.replace(/^Bearer /, '') ?? '';
    if (!sameSecret(cookie, token) && !sameSecret(bearer, token)) throw new PentestError('未授权：请用启动日志里的地址打开', 401);
    if (req.method === 'POST' && req.headers.origin && req.headers.origin !== `http://${host}`) {
      throw new PentestError('拒绝跨站请求', 403);
    }

    if (req.method === 'GET' && url.pathname === '/api/state') {
      json(res, 200, viewState(url.searchParams.get('detail') === '1'));
      return;
    }
    if (req.method === 'GET' && url.pathname === '/api/report') {
      const { store: current } = requireSession();
      res.writeHead(200, { 'Content-Type': 'text/markdown; charset=utf-8' });
      res.end(renderReport(current.read() as SharedState));
      return;
    }

    if (req.method !== 'POST') throw new PentestError('不支持的请求', 405);
    const data = await body(req);

    switch (url.pathname) {
      case '/api/import': {
        const path = String(data.path ?? '');
        if (!path) throw new PentestError('缺少 path');
        dryRun = data.dryRun !== false;
        const raw = JSON.parse(readFileSync(path, 'utf8')) as unknown;
        store = importPassiveJson(raw, {
          knownCredentials:
            typeof data.username === 'string' && typeof data.password === 'string'
              ? [{ username: data.username, secret: data.password, level: data.domainAdmin === true ? 'domain_admin' : undefined }]
              : undefined,
          statePath: String(values.state!),
        });
        rebuildExecutor();
        json(res, 200, viewState(false));
        return;
      }
      case '/api/plan': {
        const { store: current } = requireSession();
        const maxSteps = Number(data.maxSteps ?? 6);
        const state = current.read();
        const plan = planAttack(state, { maxSteps });
        current.update(state.revision, draft => {
          draft.plan = plan;
          draft.phase = 'planning';
          draft.progress.decisions += 1;
        });
        json(res, 200, viewState(false));
        return;
      }
      case '/api/step': {
        const { executor: current } = requireSession();
        const outcome = current.step();
        json(res, 200, { outcome: outcome ?? null, state: viewState(false) });
        return;
      }
      case '/api/run': {
        const { executor: current } = requireSession();
        const summary = current.run(Number(data.budget ?? 5), { continueOnError: data.continueOnError === true });
        json(res, 200, { summary, state: viewState(false) });
        return;
      }
      case '/api/dryrun': {
        dryRun = data.enabled === true;
        rebuildExecutor();
        json(res, 200, { dryRun });
        return;
      }
      default:
        throw new PentestError('未知接口', 404);
    }
  } catch (error) {
    const code = error instanceof PentestError ? error.code : 500;
    json(res, code, { error: error instanceof Error ? error.message : '未知错误', code });
  }
});

const port = Number(values.port);
const host = String(values.host);
server.listen(port, host, () => {
  console.log(`[ad-pentest-panel] http://${host}:${port}/?token=${token}`);
  console.log(`[ad-pentest-panel] state file: ${values.state}`);
  console.log('[ad-pentest-panel] 默认 dry-run；真实执行前请在面板上确认目标为授权环境');
});
