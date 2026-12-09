import { Service, type Context } from '@deepseek-ai/cordis';
import './state.ts';
import { Controller } from '../orchestrator/controller.ts';
import { ReplayAdapter } from '../adapters/replay.ts';

declare module '@deepseek-ai/cordis' { interface Context { adController: ADControllerService } }

/** Owns one controller and its bounded automation timer. */
export default class ADControllerService extends Service {
  static inject = ['adState'];
  controller: Controller;
  constructor(ctx: Context) {
    super(ctx, 'adController');
    this.controller = new Controller(ctx.adState.store, new ReplayAdapter());
    ctx.effect(() => {
      const timer = setInterval(() => {
        try { this.controller.tick(); } catch (error) { console.error('[dsh-ad] 自动推进失败', error); }
      }, 1400);
      return () => clearInterval(timer);
    });
  }
}
