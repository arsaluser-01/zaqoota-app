import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const migration = readFileSync(new URL('../../supabase/migrations/20261201132000_consume_duplicate_loyalty_code.sql', import.meta.url), 'utf8');
const operate = migration.match(/create or replace function public\.loyalty_operate\([\s\S]*?\n\$\$;/i)?.[0] ?? '';

describe('loyalty transaction migration contract', () => {
  it('locks the member and consumes the one-time code when receipt uniqueness rejects an award', () => {
    expect(operate).toMatch(/code_hash\s*=\s*sha256\(uuid_send\(p_code\)\)\s+for update/i);
    expect(operate).toMatch(/on conflict \(restaurant_id, purchase_reference\) do nothing returning id into transaction_id/i);
    const duplicateBranch = operate.match(/if not found then([\s\S]*?)return jsonb_build_object\('status','duplicate_purchase'\);/i)?.[1] ?? '';
    expect(duplicateBranch).toMatch(/update zaqoota_loyalty\.members set code_hash = null, code_action = null/i);
    expect(duplicateBranch).toMatch(/code_expires_at = null, code_revision = null/i);
    expect(duplicateBranch).toMatch(/where restaurant_id = p_restaurant and id = member\.id/i);
  });
});
