/**
 * AD 渗透面板 · 宿主侧
 *
 * 与 DSH 同进程，并直接复用 adPentest 服务（对话工具用的同一个实例）：
 *   - 侧边栏面板与聊天里的 ad_attack_* 工具共享同一份 store / executor
 *   - 路由与面板都由本插件注册，状态不落第二份
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { Service } from '@deepseek-ai/cordis'

const PANEL_HTML = fileURLToPath(new URL('../panel.html', import.meta.url))
const PENTEST = new URL('../../src/pentest/', import.meta.url)

let mods
async function domain() {
  if (!mods) {
    const [importer, executor, report, tools, planner, loop, environment] = await Promise.all([
      import(new URL('importer.ts', PENTEST).href),
      import(new URL('executor.ts', PENTEST).href),
      import(new URL('report.ts', PENTEST).href),
      import(new URL('tools.ts', PENTEST).href),
      import(new URL('planner.ts', PENTEST).href),
      import(new URL('loop.ts', PENTEST).href),
      import(new URL('environment.ts', PENTEST).href),
    ])
    mods = { ...importer, ...executor, ...report, ...tools, ...planner, ...loop, ...environment }
  }
  return mods
}

function sendJson(res, code, value) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
  res.end(JSON.stringify(value))
}

async function readBody(req) {
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > 512_000) throw new Error('request too large')
    chunks.push(chunk)
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')
}

export default class AdPentestPanel extends Service {
  static inject = ['webServer', 'adPentest', 'llm']

  constructor(ctx) {
    super(ctx, 'adPentestPanel')
    this.pentest = ctx.adPentest
    this.llm = ctx.llm

    ctx.effect(() => ctx.webServer.register({
      kind: 'prefix',
      path: '/api/ad-pentest',
      handler: (req, res) => this.handleApi(req, res),
    }), 'ad-pentest: api route')

    ctx.effect(() => ctx.webServer.register({
      kind: 'exact',
      path: '/ad-pentest/panel',
      handler: (_req, res) => {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' })
        res.end(readFileSync(PANEL_HTML, 'utf8'))
      },
    }), 'ad-pentest: panel route')

    console.log('[ad-pentest] routes registered: /api/ad-pentest, /ad-pentest/panel (shared adPentest service)')
  }

  async view(detail) {
    const d = await domain()
    const { store } = this.pentest.requireRun()
    const state = store.read()
    const secrets = state.credentials.map(item => item.secret)
    const plan = state.plan
      ? {
          id: state.plan.id,
          revision: state.plan.revision,
          steps: state.plan.steps.map(step => ({
            id: step.id,
            techniqueId: step.techniqueId,
            role: step.role,
            target: step.target,
            status: step.status,
            tool: step.tool,
            displayCommand: d.renderCommand(step.command, secrets),
            expectedEvidence: step.expectedEvidence,
            rationale: step.rationale,
            durationMs: step.result ? Date.parse(step.result.finishedAt) - Date.parse(step.result.startedAt) : null,
            result: step.result ? { ok: step.result.ok, executed: step.result.executed } : undefined,
          })),
          excluded: state.plan.excluded,
          assumptions: state.plan.assumptions,
        }
      : null

    const base = {
      ok: true,
      dryRun: this.pentest.dryRun,
      summary: d.summarize(state),
      plan,
      findings: state.findings,
      credentials: state.credentials.map(item => ({ ...item, secret: '***' })),
      access: state.access,
      log: state.log.slice(-40),
    }
    if (detail) base.domain = state.domain
    return base
  }

  async handleApi(req, res) {
    const url = new URL(req.url ?? '/', 'http://localhost')
    const path = url.pathname.replace(/^\/api\/ad-pentest/, '') || '/'
    try {
      if (req.method === 'GET') {
        if (path === '/health') return sendJson(res, 200, { ok: true })
        if (path === '/env') {
          const env = url.searchParams.get('refresh') === '1' ? this.pentest.refreshEnvironment() : this.pentest.environment
          return sendJson(res, 200, env)
        }
        if (path === '/state') return sendJson(res, 200, await this.view(url.searchParams.get('detail') === '1'))
        if (path === '/report') {
          const d = await domain()
          const { store } = this.pentest.requireRun()
          res.writeHead(200, { 'Content-Type': 'text/markdown; charset=utf-8' })
          return res.end(d.renderReport(store.read()))
        }
        return sendJson(res, 404, { error: `unknown endpoint ${path}` })
      }

      if (req.method !== 'POST') return sendJson(res, 405, { error: 'method not allowed' })
      const data = await readBody(req)
      const d = await domain()

      if (path === '/import') {
        const kind = String(data.source ?? 'json')
        let source
        if (kind === 'bloodhound') {
          if (!data.bhUrl) throw Object.assign(new Error('缺少 bhUrl'), { code: 400 })
          source = { kind, baseUrl: String(data.bhUrl), username: String(data.bhUser ?? ''), password: String(data.bhPassword ?? '') }
        } else {
          const file = String(data.path ?? '')
          if (!file) throw Object.assign(new Error('缺少 path'), { code: 400 })
          source = { kind, path: file }
        }
        await this.pentest.loadFromSource(source, {
          dryRun: data.dryRun !== false,
          username: typeof data.username === 'string' ? data.username : undefined,
          secret: typeof data.password === 'string' ? data.password : undefined,
          level: data.domainAdmin === true ? 'domain_admin' : undefined,
        })
        return sendJson(res, 200, await this.view(false))
      }

      if (path === '/plan') {
        const { store } = this.pentest.requireRun()
        const state = store.read()
        const plan = d.planAttack(state, { maxSteps: Number(data.maxSteps ?? 8) })
        store.update(state.revision, draft => {
          draft.plan = plan
          draft.phase = 'planning'
          draft.progress.decisions += 1
        })
        return sendJson(res, 200, await this.view(false))
      }

      if (path === '/step') {
        const { executor } = this.pentest.requireRun()
        const outcome = executor.step()
        return sendJson(res, 200, { outcome: outcome ?? null, state: await this.view(false) })
      }

      if (path === '/run') {
        const { executor } = this.pentest.requireRun()
        const summary = executor.run(Number(data.budget ?? 5), { continueOnError: data.continueOnError === true })
        return sendJson(res, 200, { summary, state: await this.view(false) })
      }

      if (path === '/auto') {
        const { store, executor } = this.pentest.requireRun()
        const result = await d.runPentestLoop(store, executor, {
          maxSteps: Number(data.maxSteps ?? 3),
          llm: this.llm,
          planner: { provider: data.provider, model: data.model },
        })
        return sendJson(res, 200, { result, state: await this.view(false) })
      }

      if (path === '/dryrun') {
        this.pentest.setDryRun(data.enabled === true)
        return sendJson(res, 200, { ok: true, dryRun: this.pentest.dryRun })
      }

      return sendJson(res, 404, { error: `unknown endpoint ${path}` })
    } catch (error) {
      const code = typeof error?.code === 'number' ? error.code : 500
      sendJson(res, code, { error: error instanceof Error ? error.message : 'unknown error' })
    }
  }
}
