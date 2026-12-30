// Proves that an owner can save every branding choice the app offers, and nothing else.
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { buildStructure } from '../../scripts/admin/cart-session-qa/structure.mjs';

const { PGlite } = await import(process.argv[2] ? pathToFileURL(process.argv[2]).href : '@electric-sql/pglite');
const db = await buildStructure(PGlite);
const [restaurant, owner] = [1, 2].map(n => `b0000000-0000-4000-8000-${String(n).padStart(12, '0')}`);
await db.query(`insert into auth.users(id,email,email_confirmed_at) values ($1,'owner@example.test',now())`, [owner]);
await db.query(`insert into public.restaurants(id,public_code,slug,name) values ($1,'brandcode','brand','Brand')`, [restaurant]);
await db.query(`insert into public.restaurant_members values ($1,$2,'owner')`, [restaurant, owner]);
await db.query(`select set_config('request.jwt.claims',$1,false)`, [JSON.stringify({ role: 'authenticated', sub: owner })]);
await db.exec('set role authenticated');
const save = async mode => (await db.query('update public.restaurants set branding_mode=$2 where id=$1 returning branding_mode v', [restaurant, mode])).rows[0]?.v;

for (const mode of ['zaqoota_first', 'promotion_first', 'combined', 'restaurant_first']) assert.equal(await save(mode), mode);
await assert.rejects(save('anything_else'), { code: '23514' });
await db.exec('reset role');
await db.close();
console.log('PASS: owners can save every offered branding choice');
