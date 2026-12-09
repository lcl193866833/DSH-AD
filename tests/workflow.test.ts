import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { StateStore } from '../src/state/store.ts';
import { Controller } from '../src/orchestrator/controller.ts';
import { ReplayAdapter } from '../src/adapters/replay.ts';
import { validateTask } from '../src/modules/planner.ts';
import { renderReport } from '../src/modules/report.ts';

function setup() { const store = new StateStore(':memory:'); return { store, controller: new Controller(store, new ReplayAdapter()) }; }

test('sparse flow takes No → active → Yes and never reports pending capabilities as executed', () => {
  const { store, controller } = setup();
  try {
    let run = controller.create('sparse');
    for (let i = 0; i < 12 && run.status === 'running'; i++) run = controller.step(run.id, run.revision);
    assert.equal(run.status, 'completed_demo');
    assert.deepEqual(run.events.filter(e => e.kind.startsWith('gate_')).map(e => e.kind), ['gate_no', 'gate_yes']);
    assert.equal(run.assets.length, 9);
    assert.ok(run.evidence.length >= 20);
    assert.ok(run.evidence.every(e => e.provenance === 'demo'));
    assert.equal(run.tasks.filter(t => t.status === 'pending_adapter').length, 3);
    assert.ok(run.tasks.filter(t => t.module === 'planning').every(t => t.status === 'planned'));
    assert.match(renderReport(run), /尚未接入执行适配器/);
    assert.throws(() => controller.step(run.id, run.revision), /任务已停止/);
  } finally { store.close(); }
});

test('rich passive JSON goes straight to planning without active collection', () => {
  const { store, controller } = setup();
  try {
    let run = controller.create('ready');
    run = controller.step(run.id, run.revision);
    run = controller.step(run.id, run.revision);
    assert.equal(run.stage, 'planning');
    assert.equal(run.activeAttempts, 0);
    assert.ok(run.evidence.some(e => e.attributes?.objectType === 'group'));
  } finally { store.close(); }
});

test('no-progress stops repeating collection; deduplicated import can unblock it', () => {
  const { store, controller } = setup();
  try {
    let run = controller.create('no-progress');
    for (let i=0; i<4; i++) run=controller.step(run.id, run.revision);
    assert.equal(run.status, 'waiting_evidence');
    const records = new ReplayAdapter().collect({ ...run, scenario: 'ready' }, 'passive');
    run = controller.import(run.id, run.revision, records);
    assert.equal(run.status, 'paused');
    const count = run.evidence.length;
    run = controller.import(run.id, run.revision, records);
    assert.equal(run.evidence.length, count);
    run=controller.step(run.id,run.revision);
    assert.equal(run.stage, 'planning');
  } finally { store.close(); }
});

test('stale revision and invalid batches roll back without partial evidence', () => {
  const { store, controller } = setup();
  try {
    const initial=controller.create('ready');
    const run=controller.step(initial.id,initial.revision);
    assert.throws(() => controller.step(initial.id,initial.revision), /状态已变化/);
    const valid = new ReplayAdapter().collect(run,'passive')[0];
    assert.throws(() => controller.import(run.id,run.revision,[valid,{...valid,assetId:'outside-scope'}]), /不在当前任务范围/);
    assert.deepEqual(store.get(run.id),run);
    assert.throws(() => validateTask({ id:'bad',module:'planning',targetId:'dc',objective:'Review',doneWhen:'Evidence saved',basisIds:['nonexistent'],dependsOn:[],status:'planned' },run), /有效证据/);
  } finally { store.close(); }
});

test('paused tasks do not advance automatically and the decision budget is enforced', () => {
  const { store, controller } = setup();
  try {
    let run=controller.create('sparse',true);
    run=controller.control(run.id,run.revision,'pause');
    controller.tick();
    assert.equal(store.get(run.id).revision,run.revision);
    run=store.update(run.id,run.revision,draft=>{draft.maxDecisions=0;});
    run=controller.step(run.id,run.revision);
    assert.equal(run.status,'step_limit');
  } finally { store.close(); }
});

test('SQLite recovery retains shared state and resumes from the next committed stage', () => {
  const dir=mkdtempSync(join(tmpdir(),'dsh-ad-test-'));
  const path=join(dir,'state.sqlite');
  let store=new StateStore(path);
  try {
    let controller=new Controller(store,new ReplayAdapter());
    let run=controller.create('ready',true);
    run=controller.step(run.id,run.revision);
    const evidence=run.evidence;
    store.close();
    store=new StateStore(path); store.recover();
    run=store.get(run.id);
    assert.equal(run.status,'paused');
    assert.equal(run.stage,'condition');
    assert.deepEqual(run.evidence,evidence);
    controller=new Controller(store,new ReplayAdapter());
    run=controller.step(run.id,run.revision);
    assert.equal(run.stage,'planning');
    assert.equal(run.evidence.length,evidence.length);
  } finally { store.close(); rmSync(dir,{recursive:true,force:true}); }
});

test('a failing collector pauses its own run and cannot create an endless auto-retry loop', () => {
  const store = new StateStore(':memory:');
  const controller = new Controller(store, { id: 'broken', collect() { throw new Error('invalid input JSON'); } });
  try {
    const initial = controller.create('ready', true);
    controller.tick();
    const run = store.get(initial.id);
    assert.equal(run.status, 'paused');
    assert.equal(run.automatic, false);
    assert.equal(run.events.at(-1)?.kind, 'module_failed');
    controller.tick();
    assert.equal(store.get(initial.id).revision, run.revision);
  } finally { store.close(); }
});
