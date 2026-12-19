import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

const db = new PGlite();
const tenant = '10000000-0000-4000-8000-000000000001';
const other = '10000000-0000-4000-8000-000000000002';
const id = n => '20000000-0000-4000-8000-' + String(n).padStart(12,'0');
const call = async (sql, args) => (await db.query(sql,args)).rows[0].result;
const record = (charge, request, restaurant=tenant) => call(
  "select public.operator_record_payment($1,$2,10500,'bank',$3,now(),'Fixture only',$4) as result",
  [restaurant,id(charge),'fixture-'+request,id(request)]);
const voidCharge = (charge, request) => call(
  "select public.operator_void_charge($1,'Fixture only',$2) as result", [id(charge),id(request)]);
try {
  await db.exec(`
    create schema zaqoota_billing;
    create schema auth;
    create function auth.uid() returns uuid language sql stable as $$select '${tenant}'::uuid$$;
    create function public.is_admin() returns boolean language sql stable as $$select true$$;
    create table zaqoota_billing.charges(id uuid primary key,restaurant_id uuid,status text,created_at timestamptz default now());
    create table zaqoota_billing.manual_payments(id uuid primary key default gen_random_uuid(),restaurant_id uuid,intended_charge_id uuid,amount_paisa bigint,method text,receipt_reference text,idempotency_key uuid unique,received_at timestamptz,status text,created_at timestamptz default now());
    create table zaqoota_billing.void_charges(charge_id uuid primary key, restaurant_id uuid, reason text,actor uuid,created_at timestamptz);
    create table zaqoota_billing.payment_allocations(charge_id uuid,payment_id uuid,amount_paisa bigint);
    create table zaqoota_billing.charge_applications(charge_id uuid);
    create table zaqoota_billing.restaurant_subscriptions(restaurant_id uuid);
    create table public.menu_items(id uuid,restaurant_id uuid,name text,is_available boolean,is_archived boolean,ar_enabled boolean,active_model_id uuid);
    create table zaqoota_billing.operator_audit(id integer,actor uuid,action text,relation text,reason text,created_at timestamptz,record_key text,before_record jsonb,after_record jsonb);
    create table zaqoota_billing.fixture_receipts(request_id uuid primary key, kind text, rid uuid, payload jsonb, receipt jsonb);
    create function zaqoota_billing.begin_action(text) returns void language sql as $$select$$;
    create function zaqoota_billing.entitlement(uuid) returns jsonb language sql as $$select '{}'::jsonb$$;
    create function zaqoota_billing.replay(uuid,text,uuid,jsonb) returns jsonb language sql as $$
      select receipt from zaqoota_billing.fixture_receipts where request_id=$1 and kind=$2 and rid=$3 and payload=$4 $$;
    create function zaqoota_billing.finish(uuid,text,uuid,jsonb,jsonb) returns jsonb language sql as $$
      insert into zaqoota_billing.fixture_receipts values ($1,$2,$3,$4,$5) returning receipt $$;
    insert into zaqoota_billing.charges(id,restaurant_id,status) values ('${id(1)}','${tenant}','posted'), ('${id(2)}','${tenant}','posted'), ('${id(3)}','${tenant}','posted'), ('${id(4)}','${other}','posted');
  `);
  await db.exec(await readFile(new URL('../../../supabase/migrations/20261220213100_protect_recorded_billing_receipts.sql',import.meta.url),'utf8'));
  const actual = await record(1,101);
  assert.equal(actual.verified,false);
  const report=(await call('select public.get_operator_billing($1) as result',[tenant]));
  assert.equal(report.charges.find(c=>c.id===id(1)).has_recorded_receipt,true);
  assert.equal(report.charges.find(c=>c.id===id(2)).has_recorded_receipt,false);
  await assert.rejects(() => voidCharge(1,102), { code:'23514', message:/recorded receipt/ });
  assert.equal((await voidCharge(2,103)).void,true);
  await assert.rejects(() => record(2,104), { code:'23503' });
  await assert.rejects(() => record(4,105), { code:'23503' });
  await db.query('insert into zaqoota_billing.payment_allocations values ($1,$2,1)', [id(3),id(101)]);
  await assert.rejects(() => voidCharge(3,106), { code:'23514', message:/Allocated/ });
  const remaining=(await db.query('select intended_charge_id,status from zaqoota_billing.manual_payments')).rows;
  assert.deepEqual(remaining,[{intended_charge_id:id(1), status:'recorded'}]);
  console.log('PASS: recorded receipts block voiding; voided charges cannot accept receipts; scope and allocation checks remain in force.');
} finally {
  await db.close();
}
