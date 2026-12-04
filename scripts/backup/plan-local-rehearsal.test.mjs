import test from 'node:test';
import assert from 'node:assert/strict';
import { planLocalRehearsal } from './plan-local-rehearsal.mjs';

const inputs = {
  runId: '012345abcdef',
  dockerNames: ['supabase_db_zaqoota_recovery_source', 'supabase_db_zaqoota_recovery_target'],
  occupiedPorts: [55410, 55433, 56321, 57321],
};
test('proposes fresh names and disjoint loopback port blocks without reserving or writing anything', () => {
  const plan = planLocalRehearsal(inputs);
  assert.equal(plan.source.projectId, 'fl_rehearsal_012345abcdef_source');
  assert.equal(plan.target.projectId, 'fl_rehearsal_012345abcdef_target');
  assert.equal(plan.source.host, '127.0.0.1');
  assert.equal(plan.target.host, '127.0.0.1');
  assert.equal(plan.source.ports.api, 55450);
  assert.equal(plan.target.ports.api, 55470);
  assert.equal(new Set([...Object.values(plan.source.ports), ...Object.values(plan.target.ports)]).size, 16);
  assert.equal(plan.portsReserved, false);
  assert.equal(plan.requiresReviewedSchemaOnlyBaseline, true);
});
test('rejects an existing container, network or volume name for either proposed stack', () => {
  for (const name of [
    'supabase_db_fl_rehearsal_012345abcdef_source',
    'supabase_network_fl_rehearsal_012345abcdef_target',
    'supabase_fl_rehearsal_012345abcdef_source_pgdata',
  ]) assert.throws(() => planLocalRehearsal({ ...inputs, dockerNames: [name] }), /already exists/);
});
test('fails closed with invalid input, missing inventories or no two free blocks', () => {
  assert.throws(() => planLocalRehearsal({ ...inputs, runId: '../existing' }), /identifier/);
  assert.throws(() => planLocalRehearsal({ ...inputs, occupiedPorts: null }), /explicit local/);
  assert.throws(() => planLocalRehearsal({ ...inputs, occupiedPorts: [55410,55430,55450,55470,55510,55530,55550,55570] }), /not available/);
});
