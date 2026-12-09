import { createServer, type IncomingMessage, type ServerResponse, type Server } from 'node:http';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { DomainError, moduleCatalog, type Scenario } from '../domain.ts';
import type { Controller } from '../orchestrator/controller.ts';
import { renderReport } from '../modules/report.ts';

function json(res: ServerResponse, code: number, value: unknown): void {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(value));
}

async function body(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = []; let size = 0;
  for await (const chunk of req) {
    size += Buffer.byteLength(chunk);
    if (size > 512_000) throw new DomainError('请求超过 500KB', 413);
    chunks.push(Buffer.from(chunk));
  }
  try {
    const value: unknown = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('object required');
    return value as Record<string, unknown>;
  } catch { throw new DomainError('请求必须是 JSON 对象'); }
}

function sameSecret(a: string, b: string): boolean {
  const left = Buffer.from(a); const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

/** Token-authenticated loopback interface; DSH owns startup and teardown. */
export function createDemoServer(controller: Controller, projectRoot: string, token: string): Server {
  const staticFiles: Record<string, [string, string]> = {
    '/': ['index.html', 'text/html; charset=utf-8'], '/app.js': ['app.js', 'text/javascript; charset=utf-8'],
    '/style.css': ['style.css', 'text/css; charset=utf-8'],
    '/topology.svg': ['topology.svg', 'image/svg+xml'], '/framework.svg': ['framework.svg', 'image/svg+xml'],
  };
  return createServer(async (req, res) => {
    try {
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Referrer-Policy', 'no-referrer');
      res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'");
      const host = req.headers.host ?? '';
      if (!/^127\.0\.0\.1:\d+$/.test(host) && !/^localhost:\d+$/.test(host)) throw new DomainError('Host 不匹配', 403);
      const url = new URL(req.url ?? '/', `http://${host}`);
      if (url.pathname === '/health') { json(res, 200, { ok: true }); return; }
      if (req.method === 'GET' && url.pathname === '/' && sameSecret(url.searchParams.get('token') ?? '', token)) {
        res.writeHead(303, { Location: '/', 'Set-Cookie': `dsh_ad=${token}; HttpOnly; SameSite=Strict; Path=/`, 'Cache-Control': 'no-store' }); res.end(); return;
      }
      const cookie = req.headers.cookie?.split(';').map(s => s.trim()).find(s => s.startsWith('dsh_ad='))?.slice(7) ?? '';
      const bearer = req.headers.authorization?.replace(/^Bearer /, '') ?? '';
      if (!sameSecret(cookie, token) && !sameSecret(bearer, token)) throw new DomainError('请通过启动日志中的演示入口打开页面', 401);
      if (req.method === 'POST') {
        if (req.headers.origin && req.headers.origin !== `http://${host}`) throw new DomainError('拒绝跨站请求', 403);
        const data = await body(req);
        if (url.pathname === '/api/runs') {
          if (data.automatic !== undefined && typeof data.automatic !== 'boolean') throw new DomainError('automatic 必须是布尔值');
          json(res, 201, controller.create((data.scenario ?? 'sparse') as Scenario, data.automatic === true)); return;
        }
        const match = /^\/api\/runs\/([a-zA-Z0-9-]+)\/(step|pause|resume|stop|import)$/.exec(url.pathname);
        if (!match) throw new DomainError('接口不存在', 404);
        if (!Number.isInteger(data.revision) || Number(data.revision) < 0) throw new DomainError('必须提供最新 revision');
        const [, id, action] = match;
        const revision = Number(data.revision);
        const run = action === 'step' ? controller.step(id, revision) : action === 'import' ? controller.import(id, revision, data.observations)
          : controller.control(id, revision, action as 'pause' | 'resume' | 'stop');
        json(res, 200, run); return;
      }
      if (req.method !== 'GET') throw new DomainError('方法不支持', 405);
      if (url.pathname === '/api/state') {
        json(res, 200, { modules: moduleCatalog, runs: controller.store.list() }); return;
      }
      const reportMatch = /^\/api\/runs\/([a-zA-Z0-9-]+)\/report$/.exec(url.pathname);
      if (reportMatch) {
        const run = controller.store.get(reportMatch[1]);
        res.writeHead(200, { 'Content-Type': 'text/markdown; charset=utf-8', 'Content-Disposition': `attachment; filename="ad-demo-${run.id}.md"`, 'Cache-Control': 'no-store' });
        res.end(renderReport(run)); return;
      }
      const file = staticFiles[url.pathname];
      if (!file) throw new DomainError('页面不存在', 404);
      res.writeHead(200, { 'Content-Type': file[1], 'Cache-Control': 'no-store' });
      res.end(readFileSync(join(projectRoot, 'public', file[0])));
    } catch (error) {
      json(res, error instanceof DomainError ? error.code : 500, { error: error instanceof DomainError ? error.message : '服务内部错误' });
      if (!(error instanceof DomainError)) console.error('[dsh-ad] HTTP error', error);
    }
  });
}

/** Persist one local token so restart does not invalidate the developer's bookmark. */
export function loadToken(root: string): string {
  mkdirSync(join(root, '.local'), { recursive: true, mode: 0o700 });
  const path = join(root, '.local', 'web-token');
  if (existsSync(path)) return readFileSync(path, 'utf8').trim();
  const token = randomBytes(32).toString('hex');
  writeFileSync(path, token, { mode: 0o600 });
  return token;
}
