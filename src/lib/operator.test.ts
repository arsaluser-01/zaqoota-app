import { readOperatorGuestActivity } from './operator';
import { maySubmitOperatorBilling, readOperatorBillingSnapshot } from './operator';
import { readOperatorArDiagnostics } from './operator';
import { describe, it, expect, vi } from 'vitest';
import { readAdminWorkspace, readOperatorGuestDiagnostics, readOperatorOperationsDiagnostics, readOperatorMenuDiagnostics, readOperatorFinancialTotals, readOperatorPlans, withOperatorCheckTimeout, readOperatorAccess, operatorReport, operatorMoney } from './operator';
describe('operator API boundary', () => {
  it('preserves an expired-session code for safe reauthentication without losing the URL', async () => {
    await expect(
      readOperatorAccess({
        rpc: vi
          .fn()
          .mockResolvedValue({ error: { code: 'PGRST301', status: 401 } }),
      }),
    ).rejects.toMatchObject({ code: 'PGRST301', status: 401 });
  });
  it.each([
    null,
    {},
    { operator: false, allowed: true },
    { operator: 'true', allowed: true },
  ])(
    'does not expose operator views to an ordinary or malformed result',
    async (data) => {
      expect(
        await readOperatorAccess({
          rpc: vi.fn().mockResolvedValue({ data, error: null }),
        }),
      ).toBe('denied');
    },
  );
  it('requires server confirmation of both membership and MFA', async () => {
    const rpc = vi
      .fn()
      .mockResolvedValueOnce({ data: { operator: true, allowed: false } })
      .mockResolvedValueOnce({ data: { operator: true, allowed: true } });
    expect(await readOperatorAccess({ rpc })).toBe('mfa');
    expect(await readOperatorAccess({ rpc })).toBe('allowed');
  });
  it('fails closed when access verification cannot reach the backend', async () => {
    await expect(
      readOperatorAccess({
        rpc: vi.fn().mockResolvedValue({ error: { message: 'internal' } }),
      }),
    ).rejects.toThrow('could not be verified');
  });
  it('does not mask a server authorization failure as empty restaurant data', async () => {
    await expect(
      operatorReport(
        {
          rpc: vi.fn().mockResolvedValue({
            data: [],
            error: { code: '42501', message: 'private diagnostic' },
          }),
        },
        'get_operator_restaurants',
      ),
    ).rejects.toMatchObject({
      code: '42501',
      message: 'Operator access requires a fresh MFA sign-in.',
    });
  });
  it('formats integer paisa package prices without changing historical values', () => {
    expect(operatorMoney(12345)).toContain('123.45');
    expect(operatorMoney(199000)).toContain('1,990');
    expect(operatorMoney(299000)).toContain('2,990');
    expect(operatorMoney(449000)).toContain('4,490');
  });
});

const dashboardFixture = {
  counts:{restaurants:0,published:0,draft:0,active:0,grace:0,pending:0,upcoming:0,expired:0,suspended:0,unassigned:0,active_dishes:0,active_ar:0,over_capacity:0},
  financial:{outstanding_paisa:0,verified_receipts_paisa:0,unverified_receipts_paisa:0,unallocated_credit_paisa:0},
  renewals:[],packages:[],recent_actions:[],
};
const restaurantFixture=(id:string)=>({
  restaurant:{id,name:'Demo',public_code:'demo',is_published:false},plan:null,subscription:null,membership_count:0,
});

describe('admin workspace reads', () => {
  const context = { restaurant: null, view: 'overview', search: 'demo', offset: 25, publication: 'published', status: 'active', sort: 'name' };
  it('keeps the overview independent of plan catalog availability', async () => {
    const rpc = vi.fn(async (name: string) => name === 'get_operator_dashboard'
      ? { data: dashboardFixture, error: null }
      : { data: null, error: { code: '503' } });
    await expect(readAdminWorkspace({ rpc }, context)).resolves.toEqual({ data: dashboardFixture });
    expect(rpc.mock.calls).toEqual([['get_operator_dashboard', undefined]]);
  });
  it('keeps restaurant search independent and preserves filters and offset', async () => {
    const page = { restaurants: [], total: 0 };
    const rpc = vi.fn().mockResolvedValue({ data: page, error: null });
    await expect(readAdminWorkspace({ rpc }, { ...context, view: 'restaurants' })).resolves.toEqual({ data: page });
    expect(rpc.mock.calls).toEqual([['get_operator_restaurant_page', { p_search: 'demo', p_offset: 25, p_publication: 'published', p_status: 'active', p_sort: 'name' }]]);
  });
  it('opens restaurant details independently of a failing package catalog', async () => {
    const restaurant = '11111111-2222-3333-4444-555555555555';
    const rpc = vi.fn(async (name: string) => name === 'get_operator_restaurant'
      ? { data: restaurantFixture(restaurant), error: null }
      : { data: null, error: { code: '503' } });
    await expect(readAdminWorkspace({ rpc }, { ...context, restaurant })).resolves.toEqual({ data: restaurantFixture(restaurant) });
    expect(rpc.mock.calls).toEqual([['get_operator_restaurant', { p_restaurant: restaurant }]]);
    await expect(readOperatorPlans({ rpc })).rejects.toMatchObject({ code: '503' });
  });
  it('allows an independent catalog retry and keeps an empty catalog distinct from malformed data', async () => {
    const rpc = vi.fn().mockResolvedValueOnce({ data: [null], error: null }).mockResolvedValueOnce({ data: [], error: null });
    await expect(readOperatorPlans({ rpc })).rejects.toThrow('Could not load package catalog');
    await expect(readOperatorPlans({ rpc })).resolves.toEqual([]);
  });
  it('does not mask access errors', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: null, error: { code: '42501' } });
    await expect(readAdminWorkspace({ rpc }, context)).rejects.toMatchObject({ code: '42501' });
  });
});

describe('operator access check deadline', () => {
  it('permits a normal result and clears the deadline', async () => {
    vi.useFakeTimers();
    try {
      await expect(withOperatorCheckTimeout(async () => 'allowed', 50)).resolves.toBe('allowed');
      expect(vi.getTimerCount()).toBe(0);
    } finally { vi.useRealTimers(); }
  });
  it('gives a pending check a retryable failure instead of hanging', async () => {
    vi.useFakeTimers();
    try {
      const response = withOperatorCheckTimeout(() => new Promise(() => {}), 50);
      const assertion = expect(response).rejects.toMatchObject({ code: 'OPERATOR_CHECK_TIMEOUT' });
      await vi.advanceTimersByTimeAsync(50);
      await assertion;
      expect(vi.getTimerCount()).toBe(0);
    } finally { vi.useRealTimers(); }
  });
  it('preserves a sign-in failure and clears the deadline', async () => {
    vi.useFakeTimers();
    try {
      const authError = Object.assign(new Error('Expired'), { status: 401 });
      await expect(withOperatorCheckTimeout(async () => { throw authError; }, 50)).rejects.toBe(authError);
      expect(vi.getTimerCount()).toBe(0);
    } finally { vi.useRealTimers(); }
  });
});

describe('independent restaurant financial totals', () => {
  const restaurant = '11111111-2222-3333-4444-555555555555';
  it('keeps an actual zero and scopes the request to the selected restaurant', async () => {
    const totals = { outstanding_paisa: 0, verified_receipts_paisa: 400, unverified_receipts_paisa: 50, unallocated_credit_paisa: 20 };
    const rpc = vi.fn().mockResolvedValue({ data: totals, error: null });
    await expect(readOperatorFinancialTotals({ rpc }, restaurant)).resolves.toEqual(totals);
    expect(rpc.mock.calls).toEqual([['get_operator_financial_totals', { p_restaurant: restaurant }]]);
  });
  it('rejects an incomplete totals report instead of displaying false zeroes', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: { outstanding_paisa: 0 }, error: null });
    await expect(readOperatorFinancialTotals({ rpc }, restaurant)).rejects.toThrow('Could not load financial totals');
  });
  it('does not convert expired operator access into an empty report', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: null, error: { code: '42501' } });
    await expect(readOperatorFinancialTotals({ rpc }, restaurant)).rejects.toMatchObject({ code: '42501' });
  });
});

describe('restaurant menu diagnostics', () => {
  const restaurant = '11111111-1111-4111-8111-111111111111';
  const result = {
    checked_at: '2026-12-07T04:00:00Z', published: true, table_service_configured: null,
    configured_service_tables: 0, active_menu_items: 3, saved_menu_imports: 0,
  };
  it('keeps unsettled configuration distinct and returns only supported metrics', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: { ...result, extra: ['omitted'] }, error: null });
    await expect(readOperatorMenuDiagnostics({ rpc }, restaurant)).resolves.toEqual(result);
    expect(rpc.mock.calls).toEqual([['get_operator_menu_diagnostics', { p_restaurant: restaurant }]]);
  });
  it('distinguishes catalog coverage zeroes from missing or impossible counts', async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: { ...result, items_without_configured_photo: 0, items_using_original_name_in_urdu: 4, photo_paths: ['omitted'] },
      error: null,
    });
    await expect(readOperatorMenuDiagnostics({ rpc }, restaurant)).resolves.toEqual({
      ...result, items_without_configured_photo: 0,
    });
  });
  it('does not display partial diagnostics as zeroes', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: { ...result, saved_menu_imports: undefined }, error: null });
    await expect(readOperatorMenuDiagnostics({ rpc }, restaurant)).rejects.toThrow('Could not read menu support diagnostics');
  });
});

describe('restaurant operations diagnostics', () => {
  const restaurant = '11111111-1111-4111-8111-111111111111';
  const result = {
    checked_at: '2026-12-07T04:30:00Z',
    orders: { submitted: 0, confirmed: 2, served: 1, cancelled: 1 },
    requests: { pending: 0, accepted: 1 },
    staff: { available: 2, break: 0, off_shift: 1 },
  };
  it('returns only named aggregate fields and keeps real zeroes', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: { ...result, orders: { ...result.orders, extras: [] } }, error: null });
    await expect(readOperatorOperationsDiagnostics({ rpc }, restaurant)).resolves.toEqual(result);
    expect(rpc.mock.calls).toEqual([['get_operator_operations_diagnostics', { p_restaurant: restaurant }]]);
  });
  it('rejects unavailable or invalid counts instead of substituting zeroes', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: { ...result, staff: { ...result.staff, off_shift: -1 } }, error: null });
    await expect(readOperatorOperationsDiagnostics({ rpc }, restaurant)).rejects.toThrow('Could not read operations diagnostics');
  });
  it('preserves the access error so the portal can re-check the session', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: null, error: { code: '42501' } });
    await expect(readOperatorOperationsDiagnostics({ rpc }, restaurant)).rejects.toMatchObject({ code: '42501' });
  });
});

describe('restaurant guest feature diagnostics', () => {
  const restaurant = '11111111-1111-4111-8111-111111111111';
  const result = {
    checked_at: '2026-12-07T04:40:00Z', loyalty_enabled: null, feedback_enabled: false,
    review_link_configured: true, recommendations_enabled: false, offers_switched_on: 0,
  };
  it('keeps off, not configured and a true zero separate, without exposing extra fields', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: { ...result, google_review_url: 'not sent' }, error: null });
    await expect(readOperatorGuestDiagnostics({ rpc }, restaurant)).resolves.toEqual(result);
    expect(rpc.mock.calls).toEqual([['get_operator_guest_diagnostics', { p_restaurant: restaurant }]]);
  });
  it('rejects malformed flags rather than using truthy strings', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: { ...result, feedback_enabled: 'false' }, error: null });
    await expect(readOperatorGuestDiagnostics({ rpc }, restaurant)).rejects.toThrow('Could not read guest feature diagnostics');
  });
});

describe('restaurant AR model diagnostics', () => {
  const restaurant = '11111111-1111-4111-8111-111111111111';
  const result = { checked_at: '2026-12-07T05:05:00Z', ar_switched_on: 2, approved_active_models: 1 };
  it('reads only counts for the selected restaurant', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: { ...result, private_path: 'not returned' }, error: null });
    await expect(readOperatorArDiagnostics({ rpc }, restaurant)).resolves.toEqual(result);
    expect(rpc.mock.calls).toEqual([['get_operator_ar_diagnostics', { p_restaurant: restaurant }]]);
  });
  it('accepts real zero counts', async () => {
    const empty = { ...result, ar_switched_on: 0, approved_active_models: 0 };
    const rpc = vi.fn().mockResolvedValue({ data: empty, error: null });
    await expect(readOperatorArDiagnostics({ rpc }, restaurant)).resolves.toEqual(empty);
  });
  it.each([{ approved_active_models: 3 }, { approved_active_models: -1 }, { ar_switched_on: undefined }])(
    'rejects invalid counts rather than showing false readiness: %j', async (invalid) => {
      const rpc = vi.fn().mockResolvedValue({ data: { ...result, ...invalid }, error: null });
      await expect(readOperatorArDiagnostics({ rpc }, restaurant)).rejects.toThrow('Could not read AR model diagnostics');
    },
  );
});

describe('core operator billing snapshot', () => {
  const restaurant = '11111111-1111-4111-8111-111111111111';
  const base = { subscription:null, effective:{status:'unassigned', menu:false, ar:false},
    dishes:[], charges:[], payments:[], audit:[] };
  const client = (data: unknown) => ({ rpc: vi.fn().mockResolvedValue({ data, error:null }) });

  it('keeps genuine empty lists and forwards only the selected restaurant', async () => {
    const rpcClient = client(base);
    await expect(readOperatorBillingSnapshot(rpcClient, restaurant)).resolves.toEqual(base);
    expect(rpcClient.rpc.mock.calls).toEqual([['get_operator_billing', { p_restaurant:restaurant }]]);
  });

  it.each([{charges: undefined}, {payments:[null]}, {audit:{}}, {dishes:[{id:'dish'}]},
    {charges:[{id:'charge',kind:'subscription',status:'posted',description:'Fixture',voided:false,applied:false,amount_paisa:300,allocated_paisa:'0'}]},
  ])('rejects incomplete report data rather than crash or show false zeros: %j', async (patch) => {
    await expect(readOperatorBillingSnapshot(client({...base,...patch}),restaurant)).rejects.toThrow('Billing details were incomplete');
  });

  it('keeps the access code for revalidation', async () => {
    const c = { rpc: vi.fn().mockResolvedValue({data:null,error:{code:'PGRST301'}}) };
    await expect(readOperatorBillingSnapshot(c,restaurant)).rejects.toMatchObject({code:'PGRST301'});
  });

  it('bounds a stalled billing read and shows the billing error', async () => {
    vi.useFakeTimers();
    try {
      const c = {rpc:vi.fn().mockReturnValue(new Promise(() => {}))};
      const assertion = expect(readOperatorBillingSnapshot(c,restaurant)).rejects.toThrow('billing report took too long');
      await vi.advanceTimersByTimeAsync(12000);
      await assertion;
    } finally { vi.useRealTimers(); }
  });

  it('disallows new actions on stale data but allows resending the same captured request', () => {
    expect(maySubmitOperatorBilling(false,false)).toBe(false);
    expect(maySubmitOperatorBilling(false,true)).toBe(true);
    expect(maySubmitOperatorBilling(true,false)).toBe(true);
  });
});

describe('operator recorded guest activity', () => {
  const restaurant='synthetic-restaurant';
  const data={checked_at:'2026-12-07T07:30:00Z',menu_opens:1,dish_views:0,ar_starts:0,ar_failures:2};
  it('keeps real zeroes and independent event counts, without returning event details', async () => {
    const rpc=vi.fn().mockResolvedValue({data:{...data,event_rows:['omitted']},error:null});
    await expect(readOperatorGuestActivity({rpc},restaurant)).resolves.toEqual(data);
    expect(rpc.mock.calls).toEqual([['get_operator_guest_activity',{p_restaurant:restaurant}]]);
  });
  it.each([{dish_views:undefined},{menu_opens:-1},{ar_starts:'0'}])('rejects an invalid or unavailable count: %j',async patch=>{
    const rpc=vi.fn().mockResolvedValue({data:{...data,...patch},error:null});
    await expect(readOperatorGuestActivity({rpc},restaurant)).rejects.toThrow('Could not read guest activity');
  });
});

describe('admin workspace read deadline', () => {
  const baseWorkspace={restaurant:null,view:'overview',search:'',offset:0,publication:'all',status:'all',sort:'recent'};
  it.each([
    ['platform overview',baseWorkspace,'get_operator_dashboard'],
    ['restaurant directory',{...baseWorkspace,view:'directory'},'get_operator_restaurant_page'],
    ['restaurant details',{...baseWorkspace,restaurant:'fixture'},'get_operator_restaurant'],
  ] as const)('offers a fresh retry when the %s stalls', async (scope,workspace,method)=>{
    vi.useFakeTimers();
    try {
      let settleFirst!: (value: unknown) => void;
      const old = new Promise(resolve => { settleFirst=resolve; });
      const fresh = 'restaurant' in workspace && workspace.restaurant ? restaurantFixture(workspace.restaurant)
        : workspace.view === 'overview' ? dashboardFixture : {restaurants:[],total:0};
      const rpc=vi.fn().mockReturnValueOnce(old).mockResolvedValueOnce({data:fresh,error:null});
      const first=expect(readAdminWorkspace({rpc},workspace))
        .rejects.toMatchObject({code:'OPERATOR_CHECK_TIMEOUT',message:`Loading the ${scope} took too long. Please try again.`});
      await vi.advanceTimersByTimeAsync(12000);
      await first;
      await expect(readAdminWorkspace({rpc},workspace)).resolves.toEqual({data:fresh});
      settleFirst({data:{stale:scope},error:null});
      expect(rpc.mock.calls.map(([name])=>name)).toEqual([method,method]);
      expect(vi.getTimerCount()).toBe(0);
    } finally { vi.useRealTimers(); }
  });
});

describe('admin workspace report validation', () => {
  const ctx={restaurant:null,view:'overview',search:'',offset:0,publication:'all',status:'all',sort:'newest'};
  const read=(data:unknown,workspace:Parameters<typeof readAdminWorkspace>[1]=ctx)=>readAdminWorkspace({rpc:vi.fn().mockResolvedValue({data,error:null})},workspace);
  it('rejects a partial dashboard or amounts that would display false zeroes or NaN', async () => {
    await expect(read({ ...dashboardFixture, renewals:null })).rejects.toThrow('platform overview report was incomplete');
    await expect(read({ ...dashboardFixture, financial:{...dashboardFixture.financial,outstanding_paisa:null} })).rejects.toThrow('platform overview report was incomplete');
  });
  it('rejects a malformed page but keeps a genuine empty result', async () => {
    const workspace={...ctx,view:'restaurants'};
    await expect(read({restaurants:[null],total:1},workspace)).rejects.toThrow('restaurant directory report was incomplete');
    await expect(read({restaurants:[],total:0},workspace)).resolves.toEqual({data:{restaurants:[],total:0}});
  });
  it('refuses a detail response for a different restaurant and preserves a matching response', async () => {
    const id='11111111-2222-3333-4444-555555555555';
    const workspace={...ctx,restaurant:id};
    await expect(read(restaurantFixture('another'),workspace)).rejects.toThrow('restaurant details report was incomplete');
    await expect(read(restaurantFixture(id),workspace)).resolves.toEqual({data:restaurantFixture(id)});
  });
});
