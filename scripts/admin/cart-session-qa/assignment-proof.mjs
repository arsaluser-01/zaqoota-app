import { PGlite } from '@electric-sql/pglite';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const migrations = new URL('../../../supabase/migrations/', import.meta.url);
const [base, team, shift, candidate] = await Promise.all([
  '20261125204902_staff_service_requests.sql',
  '20261128173000_staff_roles_and_menu_permissions.sql',
  '20261130130000_staff_shift_assignments.sql',
  '20261205233000_recommended_assignment_only_if_empty.sql',
].map(file=>readFile(new URL(file,migrations),'utf8')));
function fn(sql, name) {
  const start = sql.indexOf('create function ' + name + '(');
  const end = sql.indexOf('$$;', sql.indexOf('$$',start)+2);
  assert(start >= 0 && end > start, name);
  return sql.slice(start,end+3);
}
const db = new PGlite();
const uid = n => '00000000-0000-4000-8000-' + String(n).padStart(12,'0');
const q = n => "'" + uid(n) + "'";
const val = (sql,...args) => db.query(sql,args).then(result=>result.rows[0].value);
const recommend = (table,user) => val('select public.service_assign_unoccupied_table($1,$2,$3) value',uid(1),table,uid(user));
const manual = (table,user) => val('select public.service_reassign_table($1,$2,$3) value',uid(1),table,uid(user));
const legacy = (table,user) => val('select public.service_assign_table($1,$2,$3,true) value',uid(1),uid(user),table);
const assignment = table => val('select user_id value from zaqoota_service.staff_table_assignments where table_key=$1',table);
const count = table => val('select count(*)::int value from zaqoota_service.staff_assignment_history where table_key=$1',table);
const request = table => val('select assigned_to value from public.table_service_requests where table_key=$1',table);
const passed=[];
async function check(label,test){await test();passed.push(label);}
try {
  await db.exec(`
    create role anon;create role authenticated;
    create schema auth;create schema zaqoota_service;
    create function auth.uid() returns uuid language sql stable as
      $$ select ${q(2)}::uuid $$;
    create table public.restaurant_members(restaurant_id uuid,user_id uuid,role text);
    create table zaqoota_service.active_tables(restaurant_id uuid,table_key text);
    create table zaqoota_service.staff(restaurant_id uuid,user_id uuid,role text,availability text);
    create table zaqoota_service.staff_table_assignments(restaurant_id uuid,user_id uuid,table_key text,assigned_by uuid,
      primary key (restaurant_id,user_id,table_key));
    create table zaqoota_service.staff_assignment_history(restaurant_id uuid,table_key text,previous_user_id uuid,next_user_id uuid,changed_by uuid);
    create table public.table_service_requests(restaurant_id uuid,table_key text,status text,created_at timestamptz,
      assigned_to uuid,dispatched_by uuid,dispatched_at timestamptz);
    insert into zaqoota_service.active_tables select ${q(1)},label from unnest(array['A','B','C','D','E','F']) label;
    insert into zaqoota_service.staff values
      (${q(1)},${q(2)},'manager','available'),(${q(1)},${q(3)},'waiter','available'),
      (${q(1)},${q(4)},'waiter','available'),(${q(1)},${q(5)},'waiter','break'),
      (${q(1)},${q(6)},'waiter','off_shift');
    insert into public.table_service_requests(restaurant_id,table_key,status,created_at)
      values(${q(1)},'C','pending',now());
  `);
  await db.exec(fn(base,'zaqoota_service.is_owner'));
  await db.exec(fn(team,'zaqoota_service.can_manage'));
  await db.exec(fn(team,'public.service_assign_table'));
  await db.exec(fn(shift,'public.service_reassign_table'));
  await check('baseline transfer overwrites an assignment even if started as an unoccupied-table recommendation',async()=>{
    await manual('A',3);
    await manual('A',4);
    assert.equal(await assignment('A'),uid(4));
    assert.equal(await count('A'),2);
  });
  await db.exec(candidate);
  await check('a stale recommendation no longer transfers an occupied table or writes history',async()=>{
    await manual('B',3);
    assert.equal(await recommend('B',4),false);
    assert.equal(await assignment('B'),uid(3));
    assert.equal(await count('B'),1);
  });
  await check('first assignment keeps existing dispatch and audit behavior',async()=>{
    assert.equal(await recommend('C',3),true);
    assert.equal(await assignment('C'),uid(3));
    assert.equal(await request('C'),uid(3));
    assert.equal(await count('C'),1);
    assert.equal(await recommend('C',3),false);
    assert.equal(await count('C'),1);
  });
  await check('a deliberate manual transfer still works',async()=>{
    assert.equal(await manual('C',4),true);
    assert.equal(await assignment('C'),uid(4));
    assert.equal(await request('C'),uid(4));
    assert.equal(await count('C'),2);
  });
  await check('the legacy writer still works and its assigned table is not overwritten by a recommendation',async()=>{
    await legacy('D',3);
    assert.equal(await recommend('D',4),false);
    assert.equal(await assignment('D'),uid(3));
  });
  await check('break and off-shift waiters cannot receive recommendations',async()=>{
    await assert.rejects(recommend('E',5),{code:'22023'});
    await assert.rejects(recommend('F',6),{code:'22023'});
    assert.equal(await count('E'),0);
    assert.equal(await count('F'),0);
  });
  await check('inactive tables cannot be assigned',async()=>{
    await assert.rejects(recommend('not-active',3),{code:'22023'});
  });
  console.log(JSON.stringify({scope:'Current assignment SQL and candidate on isolated PostgreSQL fixtures. Sequential stale-snapshot reproduction, not a hosted or simultaneous-session run.',passed},null,2));
} finally { await db.close(); }
