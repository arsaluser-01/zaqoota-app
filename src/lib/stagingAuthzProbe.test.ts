import { describe, expect, it } from 'vitest';
import { classifyAllowedRead, classifyExplicitDenial, runStagingAuthzProbe, STAGING_AUTHZ_CASES, type StagingAuthzClient } from './stagingAuthzProbe';

describe('temporary staging authorization probe', () => {
  it('requires a live authenticated principal and never runs checks anonymously', async () => {
    const calls: string[] = [];
    const client = { auth: { getUser: async () => ({ data: { user: null }, error: null }) }, rpc: async (name: string) => { calls.push(name); return { data: [], error: null }; } } as unknown as StagingAuthzClient;
    const result = await runStagingAuthzProbe(client);
    expect(result[0]).toMatchObject({ status: 'fail', code: 'AUTH_REQUIRED' });
    expect(calls).toEqual([]);
  });

  it('requires an unambiguous authorized synthetic restaurant role', async () => {
    const client = { auth: { getUser: async () => ({ data: { user: {} }, error: null }) }, rpc: async () => ({ data: [], error: null }) } as unknown as StagingAuthzClient;
    expect(await runStagingAuthzProbe(client)).toEqual([{ name: 'Authorized staging role and restaurant', status: 'fail', code: 'ROLE_MISMATCH' }]);
  });

  it.each([
    [STAGING_AUTHZ_CASES.arsal, STAGING_AUTHZ_CASES.m3],
    [STAGING_AUTHZ_CASES.m3, STAGING_AUTHZ_CASES.arsal],
  ])('checks an owner’s own tenant and explicit denial from the other tenant', async (own, other) => {
    const calls: Array<{ name: string; tenant?: unknown }> = [];
    const client: StagingAuthzClient = {
      auth: { getUser: async () => ({ data: { user: {} }, error: null }) },
      rpc: async (name, args) => {
        calls.push({ name, tenant: args?.p_restaurant });
        if (name === 'service_restaurants') return { data: [{ id: own.id, role: 'owner' }], error: null };
        return args?.p_restaurant === own.id
          ? { data: [], error: null }
          : { data: null, error: { code: '42501' } };
      },
    };
    const results = await runStagingAuthzProbe(client);
    expect(results.every(result => result.status === 'pass')).toBe(true);
    expect(calls).toContainEqual({ name: 'service_queue', tenant: own.id });
    expect(calls).toContainEqual({ name: 'service_queue', tenant: other.id });
  });

  it('treats explicit authorization errors as denial, but never treats empty rows as denial', () => {
    expect(classifyExplicitDenial({ data: null, error: { code: '42501' } })).toMatchObject({ status: 'pass', code: '42501' });
    expect(classifyExplicitDenial({ data: [], error: null })).toMatchObject({ status: 'fail', code: 'EMPTY_IS_NOT_DENIAL' });
    expect(classifyExplicitDenial({ data: [{ id: 'private' }], error: null })).toMatchObject({ status: 'fail', code: 'ACCESS_ALLOWED' });
  });

  it('accepts a valid empty authorized queue but not a missing or malformed result', () => {
    expect(classifyAllowedRead({ data: [], error: null }, true)).toBe('pass');
    expect(classifyAllowedRead({ data: null, error: null }, true)).toBe('fail');
    expect(classifyAllowedRead({ data: {}, error: null }, true)).toBe('fail');
  });

  it('uses only fixed synthetic tenant and table identifiers for the waiter probe', async () => {
    const calls: Array<{ name: string; args?: Record<string, unknown> }> = [];
    const client: StagingAuthzClient = {
      auth: { getUser: async () => ({ data: { user: {} }, error: null }) },
      rpc: async (name, args) => {
        calls.push({ name, args });
        if (name === 'service_restaurants') return { data: [{ id: STAGING_AUTHZ_CASES.arsal.id, role: 'waiter' }], error: null };
        if (name === 'service_queue' && args?.p_restaurant === STAGING_AUTHZ_CASES.arsal.id) return { data: [], error: null };
        if (name === 'service_queue') return { data: null, error: { code: '42501' } };
        if (name === 'get_staff_order_catalog') return { data: { tables: ['1', '2'] }, error: null };
        if (name === 'submit_staff_table_order') return { data: null, error: { code: '42501' } };
        return { data: null, error: { code: 'PGRST202' } };
      },
    };
    const result = await runStagingAuthzProbe(client);
    expect(result.every(item => item.status === 'pass')).toBe(true);
    const denial = calls.find(call => call.name === 'submit_staff_table_order');
    expect(denial?.args).toMatchObject({ p_table: '3', p_lines: [], p_access_token: STAGING_AUTHZ_CASES.noAccessToken });
    expect(denial?.args?.p_idempotency_key).toEqual(expect.any(String));
  });
});

