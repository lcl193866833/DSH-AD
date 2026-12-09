import type { Context } from '@deepseek-ai/cordis';
import { fileURLToPath } from 'node:url';
import './controller.ts';
import { createDemoServer, loadToken } from '../web/server.ts';

export const name = 'ad-demo-web';
export const inject = ['adController'];

export function apply(ctx: Context): void {
  const root = fileURLToPath(new URL('../../', import.meta.url));
  ctx.effect(async () => {
    const token = loadToken(root);
    const server = createDemoServer(ctx.adController.controller, root, token);
    await new Promise<void>((resolve, reject) => { server.once('error', reject); server.listen(3110, '127.0.0.1', resolve); });
    console.log(`[dsh-ad] dashboard http://127.0.0.1:3110/?token=${token}`);
    return async () => { server.closeAllConnections(); await new Promise<void>(resolve => server.close(() => resolve())); };
  });
}
