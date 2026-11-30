// Disposable PGlite only. Never connects to a hosted Supabase project.
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
const { PGlite } = await import(pathToFileURL(process.argv[2]).href);
const db = new PGlite();
try {
  await db.exec(await readFile(new URL('./owner_operations_analytics.fixture.sql', import.meta.url), 'utf8'));
  await db.exec(await readFile(new URL('../migrations/20261201180000_owner_operations_analytics.sql', import.meta.url), 'utf8'));
  const rid='00000000-0000-0000-0000-000000000001';
  const call=async(days=7,id=rid)=>(await db.query('select public.get_owner_operations_analytics($1::uuid,$2::integer) as report',[id,days])).rows[0].report;
  await db.exec('set role anon');
  await assert.rejects(()=>call(), error=>error.code==='42501');
  await db.exec("reset role; set role authenticated; select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000002',false)");
  await assert.rejects(()=>call(), error=>error.code==='42501');
  await db.exec("select set_config('request.jwt.claim.sub','10000000-0000-0000-0000-000000000001',false)");
  for (const days of [0,8,30,null]) await assert.rejects(()=>call(days), error=>error.code==='22023');
  await assert.rejects(()=>call(7,'00000000-0000-0000-0000-000000000002'), error=>error.code==='42501');
  const report=await call();
  assert.deepEqual(report.orders,{batches:4,submitted:1,confirmed:1,served:1,cancelled:1});
  assert.deepEqual(report.best_ordered_items,[{name:'Chicken Karahi',quantity:3},{name:'Mint Lemonade',quantity:1}]);
  assert.equal(report.service.total,2);
  assert.equal(report.service.completed,1);
  assert.equal(report.service.awaiting_acceptance,1);
  assert.equal(report.service.average_acceptance_minutes,2);
  assert.equal(report.feedback.responses,2);
  assert.equal(report.feedback.average_rating,3.5);
  assert.equal(report.feedback.low_ratings,1);
  assert.deepEqual(report.loyalty,{awards:1,redemptions:1,points_awarded:2,points_redeemed:3});
  assert(!JSON.stringify(report).includes('Foreign Dish'));
  assert(!JSON.stringify(report).includes('Cancelled Dish'));
  console.log('PASS: migration compiles; anonymous/non-owner/cross-tenant calls denied; owner aggregates match synthetic order, request, feedback and loyalty rows; cancelled and foreign tenant records excluded.');
} finally { await db.close(); }
