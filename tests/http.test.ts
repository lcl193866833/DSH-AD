import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { StateStore } from '../src/state/store.ts';
import { Controller } from '../src/orchestrator/controller.ts';
import { ReplayAdapter } from '../src/adapters/replay.ts';
import { createDemoServer } from '../src/web/server.ts';

test('dashboard authenticates access, rejects cross-origin writes, and exports a real report', async () => {
  const store=new StateStore(':memory:');
  const controller=new Controller(store,new ReplayAdapter());
  const server=createDemoServer(controller,fileURLToPath(new URL('../',import.meta.url)),'test-token');
  await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));
  const address=server.address();
  assert.ok(address && typeof address==='object');
  const origin=`http://127.0.0.1:${address.port}`;
  const headers={'Authorization':'Bearer test-token','Content-Type':'application/json'};
  try {
    assert.equal((await fetch(origin+'/api/state')).status,401);
    const login=await fetch(origin+'/?token=test-token',{redirect:'manual'});
    assert.equal(login.status,303);
    assert.match(login.headers.get('set-cookie')??'',/HttpOnly; SameSite=Strict/);
    const rejected=await fetch(origin+'/api/runs',{method:'POST',headers:{...headers,Origin:'https://other.example'},body:'{}'});
    assert.equal(rejected.status,403);
    const created=await fetch(origin+'/api/runs',{method:'POST',headers,body:JSON.stringify({scenario:'ready'})});
    assert.equal(created.status,201);
    const run=await created.json() as {id:string;revision:number};
    const missingRevision=await fetch(origin+`/api/runs/${run.id}/step`,{method:'POST',headers,body:'{}'});
    assert.equal(missingRevision.status,400);
    assert.equal(store.get(run.id).revision,0);
    const report=await fetch(origin+`/api/runs/${run.id}/report`,{headers});
    assert.equal(report.status,200);
    assert.match(await report.text(),/模块化编排演示/);
    assert.equal((await fetch(origin+'/',{headers})).status,200);
  } finally { server.closeAllConnections(); await new Promise<void>(resolve=>server.close(()=>resolve())); store.close(); }
});
