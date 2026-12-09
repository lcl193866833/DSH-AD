import { Service, type Context } from '@deepseek-ai/cordis';
import { fileURLToPath } from 'node:url';
import { StateStore } from '../state/store.ts';
import { acquireOwnership } from '../state/ownership.ts';
import { mkdirSync } from 'node:fs';

declare module '@deepseek-ai/cordis' { interface Context { adState: ADStateService } }

/** Authoritative AD demo storage, shared by the UI and model-facing tools. */
export default class ADStateService extends Service {
  store: StateStore;
  constructor(ctx: Context) {
    super(ctx, 'adState');
    mkdirSync(fileURLToPath(new URL('../../.local/', import.meta.url)), { recursive: true });
    const release = acquireOwnership(fileURLToPath(new URL('../../.local/state.lock', import.meta.url)));
    ctx.effect(() => release);
    this.store = new StateStore(fileURLToPath(new URL('../../.local/state.sqlite', import.meta.url)));
    this.store.recover();
    ctx.effect(() => () => this.store.close());
  }
}
