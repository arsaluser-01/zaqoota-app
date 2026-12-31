export type OperatorAccess = 'denied' | 'mfa' | 'allowed';
type RpcClient = {
  rpc: (name: string, args?: any) => PromiseLike<{ data: any; error: any }>;
};
export async function readOperatorAccess(
  client: RpcClient,
): Promise<OperatorAccess> {
  const { data, error } = await client.rpc('get_operator_access');
  if (error)
    throw Object.assign(
      Error('Operator access could not be verified. Please try again.'),
      { code: error.code, status: error.status },
    );
  if (data?.operator !== true) return 'denied';
  return data.allowed === true ? 'allowed' : 'mfa';
}
/** Same person, sign-in and authenticator level. Empty when the token cannot be read. */
export function operatorSessionKey(accessToken: string): string {
  try {
    const { sub, session_id, aal } = JSON.parse(
      atob(accessToken.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')),
    );
    return sub && session_id && aal ? JSON.stringify([sub, session_id, aal]) : '';
  } catch {
    return '';
  }
}
export type OperatorRestaurant = {
  id: string;
  name: string;
  public_code: string;
  is_published: boolean;
  plan_name: string | null;
  plan_version: number | null;
  status: string | null;
  paid_until: string | null;
  active_dishes: number;
  active_ar: number;
  dish_limit: number | null;
  ar_limit: number | null;
  effective_menu?: boolean;
  effective_ar?: boolean;
};
export async function operatorReport(
  client: RpcClient,
  name:
    | 'get_operator_restaurants'
    | 'get_operator_restaurant'
    | 'get_operator_plans'
    | 'get_operator_billing'
    | 'get_operator_dashboard'
    | 'get_operator_attention'
    | 'get_operator_catalog_review'
    | 'get_operator_listing_reports'
    | 'set_operator_listing_hold'
    | 'get_operator_order_value'
    | 'get_operator_restaurant_page'
    | 'get_operator_financial_totals'
    | 'get_operator_menu_diagnostics'
    | 'get_operator_operations_diagnostics'
    | 'get_operator_guest_diagnostics'
    | 'get_operator_ar_diagnostics'
    | 'get_operator_guest_activity',
  args?: Record<string, unknown>,
) {
  const { data, error } = await client.rpc(name, args);
  if (error) {
    const e = new Error(
      error.code === '42501'
        ? 'Operator access requires a fresh MFA sign-in.'
        : 'Could not load operator data. Please try again.',
    );
    Object.assign(e, { code: error.code });
    throw e;
  }
  if (data == null) throw Error('Operator service returned no data.');
  return data;
}
export const operatorMoney = (paisa: number) =>
  new Intl.NumberFormat('en-PK', {
    style: 'currency',
    currency: 'PKR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(paisa / 100);

type AdminWorkspace = {
  restaurant: string | null;
  view: string;
  search: string;
  offset: number;
  publication: string;
  status: string;
  sort: string;
};

const dashboardCountKeys = ['restaurants','published','draft','active','grace','pending','upcoming','expired',
  'suspended','unassigned','active_dishes','active_ar','over_capacity'] as const;
const dashboardAmountKeys = ['outstanding_paisa','verified_receipts_paisa','unverified_receipts_paisa','unallocated_credit_paisa'] as const;
const optionalReportText = (value: unknown) => value == null || typeof value === 'string';
const reportDate = (value: unknown) => typeof value === 'string' && Number.isFinite(Date.parse(value));
const validReportRows = (value: unknown, valid: (row: Record<string, unknown>) => boolean) =>
  Array.isArray(value) && value.every(row => isReportObject(row) && valid(row));

function validAdminWorkspaceResult(data: unknown, workspace: AdminWorkspace): boolean {
  if (!isReportObject(data)) return false;
  const restaurant = data.restaurant;
  const plan = data.plan;
  const subscription = data.subscription;
  if (workspace.restaurant) return isReportObject(restaurant) && typeof restaurant.id === 'string' &&
    restaurant.id.toLowerCase() === workspace.restaurant.toLowerCase() &&
    reportText(restaurant.name) && reportText(restaurant.public_code) && typeof restaurant.is_published === 'boolean' &&
    (plan === null || (isReportObject(plan) && reportText(plan.name) && reportPaisa(plan.version))) &&
    (subscription === null || (isReportObject(subscription) &&
      (subscription.paid_until == null || reportDate(subscription.paid_until))));
  if (workspace.view !== 'overview') return reportPaisa(data.total) &&
    validReportRows(data.restaurants, row => reportText(row.id) && reportText(row.name) &&
      reportText(row.public_code) && typeof row.is_published === 'boolean' &&
      reportPaisa(row.active_dishes) && reportPaisa(row.active_ar) && optionalReportText(row.status) &&
      optionalReportText(row.plan_name) && (row.plan_version == null || reportPaisa(row.plan_version)) &&
      (row.dish_limit == null || reportPaisa(row.dish_limit)) && (row.ar_limit == null || reportPaisa(row.ar_limit)) &&
      (row.paid_until == null || reportDate(row.paid_until)));
  const counts = data.counts;
  const financial = data.financial;
  return isReportObject(counts) && dashboardCountKeys.every(key => reportPaisa(counts[key])) &&
    isReportObject(financial) && dashboardAmountKeys.every(key => reportPaisa(financial[key])) &&
    validReportRows(data.renewals, row => reportText(row.id) && reportText(row.name) && reportDate(row.paid_until)) &&
    validReportRows(data.packages, row => reportText(row.name) && reportPaisa(row.restaurants) &&
      (row.version === null || reportPaisa(row.version))) &&
    validReportRows(data.recent_actions, row => (reportText(row.id) || reportPaisa(row.id)) &&
      reportText(row.action) && reportText(row.relation) && optionalReportText(row.reason) && reportDate(row.created_at));
}

export async function readAdminWorkspace(client: RpcClient, workspace: AdminWorkspace) {
  const scope = workspace.restaurant ? 'restaurant details' : workspace.view === 'overview' ? 'platform overview' : 'restaurant directory';
  try {
    const data = await withOperatorCheckTimeout(() => {
      if (workspace.restaurant) {
        return operatorReport(client, 'get_operator_restaurant', { p_restaurant: workspace.restaurant });
      }
      if (workspace.view === 'overview') {
        return operatorReport(client, 'get_operator_dashboard');
      }
      const { search, offset, publication, status, sort } = workspace;
      return operatorReport(client, 'get_operator_restaurant_page', {
        p_search: search,
        p_offset: offset,
        p_publication: publication,
        p_status: status,
        p_sort: sort,
      });
    });
    if (!validAdminWorkspaceResult(data, workspace))
      throw Error(`The ${scope} report was incomplete. Please try again.`);
    return { data };
  } catch (error) {
    if ((error as { code?: string })?.code === 'OPERATOR_CHECK_TIMEOUT')
      throw Object.assign(Error(`Loading the ${scope} took too long. Please try again.`), { code: 'OPERATOR_CHECK_TIMEOUT' });
    throw error;
  }
}

export async function withOperatorCheckTimeout<T>(
  start: () => Promise<T>,
  timeoutMs = 12_000,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const deadline = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(Object.assign(
        Error('Operator access check timed out.'),
        { code: 'OPERATOR_CHECK_TIMEOUT' },
      )), timeoutMs);
    });
    return await Promise.race([start(), deadline]);
  } finally {
    clearTimeout(timer);
  }
}

export type OperatorPlan = {
  id: string;
  name: string;
  version: number;
  monthly_price_paisa: number;
  setup_price_paisa: number;
  standard_model_price_paisa: number;
  dish_limit: number;
  ar_limit: number;
};

export async function readOperatorPlans(client: RpcClient): Promise<OperatorPlan[]> {
  const data = await withOperatorCheckTimeout(() => operatorReport(client, 'get_operator_plans'));
  const amounts = ['version', 'monthly_price_paisa', 'setup_price_paisa', 'standard_model_price_paisa', 'dish_limit', 'ar_limit'] as const;
  if (!Array.isArray(data) || !data.every((plan) =>
    plan && typeof plan.id === 'string' && plan.id.length > 0 &&
    typeof plan.name === 'string' && plan.name.trim().length > 0 &&
    amounts.every((key) => Number.isSafeInteger(plan[key]) && plan[key] >= 0) &&
    plan.version > 0,
  )) throw Error('Could not load package catalog.');
  return data;
}

const financialFields = ['outstanding_paisa', 'verified_receipts_paisa', 'unverified_receipts_paisa', 'unallocated_credit_paisa'] as const;
export type OperatorFinancialTotals = Record<typeof financialFields[number], number>;

export async function readOperatorFinancialTotals(client: RpcClient, restaurant: string): Promise<OperatorFinancialTotals> {
  const data = await withOperatorCheckTimeout(() => operatorReport(client, 'get_operator_financial_totals', {
    p_restaurant: restaurant,
  }));
  if (!financialFields.every((key) => Number.isSafeInteger(data[key]) && data[key] >= 0))
    throw Error('Could not load financial totals.');
  return data;
}

export type OperatorMenuDiagnostics = {
  checked_at: string;
  published: boolean;
  table_service_configured: boolean | null;
  configured_service_tables: number;
  active_menu_items: number;
  saved_menu_imports: number;
  items_without_configured_photo?: number;
  items_using_original_name_in_urdu?: number;
};

export async function readOperatorMenuDiagnostics(client: RpcClient, restaurant: string): Promise<OperatorMenuDiagnostics> {
  const data = await withOperatorCheckTimeout(() => operatorReport(client, 'get_operator_menu_diagnostics', {
    p_restaurant: restaurant,
  }));
  const coverageKeys = ['items_without_configured_photo', 'items_using_original_name_in_urdu'] as const;
  const counts = ['configured_service_tables', 'active_menu_items', 'saved_menu_imports'] as const;
  if (typeof data.checked_at !== 'string' || !Number.isFinite(Date.parse(data.checked_at)) ||
      typeof data.published !== 'boolean' ||
      (data.table_service_configured !== null && typeof data.table_service_configured !== 'boolean') ||
      !counts.every((key) => Number.isSafeInteger(data[key]) && data[key] >= 0))
    throw Error('Could not read menu support diagnostics.');
  return {
    checked_at: data.checked_at,
    published: data.published,
    table_service_configured: data.table_service_configured,
    configured_service_tables: data.configured_service_tables,
    active_menu_items: data.active_menu_items,
    saved_menu_imports: data.saved_menu_imports,
    ...Object.fromEntries(coverageKeys.filter((key) =>
      Number.isSafeInteger(data[key]) && data[key] >= 0 && data[key] <= data.active_menu_items
    ).map((key) => [key, data[key]])),
  };
}

const operationCountKeys = {
  orders: ['submitted', 'confirmed', 'served', 'cancelled'],
  requests: ['pending', 'accepted'],
  staff: ['available', 'break', 'off_shift'],
} as const;

export type OperatorOperationsDiagnostics = { checked_at: string } & {
  [Group in keyof typeof operationCountKeys]: Record<typeof operationCountKeys[Group][number], number>
};

export async function readOperatorOperationsDiagnostics(client: RpcClient, restaurant: string): Promise<OperatorOperationsDiagnostics> {
  const data = await withOperatorCheckTimeout(() => operatorReport(client, 'get_operator_operations_diagnostics', {
    p_restaurant: restaurant,
  }));
  if (typeof data.checked_at !== 'string' || !Number.isFinite(Date.parse(data.checked_at)))
    throw Error('Could not read operations diagnostics.');
  const groups = Object.fromEntries(Object.entries(operationCountKeys).map(([group, keys]) => {
    const metrics = data[group];
    if (!metrics || !keys.every((key) => Number.isSafeInteger(metrics[key]) && metrics[key] >= 0))
      throw Error('Could not read operations diagnostics.');
    return [group, Object.fromEntries(keys.map(key => [key, metrics[key]]))];
  }));
  return { checked_at: data.checked_at, ...groups } as OperatorOperationsDiagnostics;
}

const guestFlagKeys = ['loyalty_enabled', 'feedback_enabled', 'review_link_configured', 'recommendations_enabled'] as const;
export type OperatorGuestDiagnostics = Record<typeof guestFlagKeys[number], boolean | null> & {
  checked_at: string;
  offers_switched_on: number;
};

export async function readOperatorGuestDiagnostics(client: RpcClient, restaurant: string): Promise<OperatorGuestDiagnostics> {
  const data = await withOperatorCheckTimeout(() => operatorReport(client, 'get_operator_guest_diagnostics', {
    p_restaurant: restaurant,
  }));
  if (typeof data.checked_at !== 'string' || !Number.isFinite(Date.parse(data.checked_at)) ||
      !guestFlagKeys.every((key) => data[key] === null || typeof data[key] === 'boolean') ||
      !Number.isSafeInteger(data.offers_switched_on) || data.offers_switched_on < 0)
    throw Error('Could not read guest feature diagnostics.');
  return {
    checked_at: data.checked_at, loyalty_enabled: data.loyalty_enabled, feedback_enabled: data.feedback_enabled,
    review_link_configured: data.review_link_configured, recommendations_enabled: data.recommendations_enabled,
    offers_switched_on: data.offers_switched_on,
  };
}

export type OperatorArDiagnostics = {
  checked_at: string;
  ar_switched_on: number;
  approved_active_models: number;
};

export async function readOperatorArDiagnostics(client: RpcClient, restaurant: string): Promise<OperatorArDiagnostics> {
  const data = await withOperatorCheckTimeout(() => operatorReport(client, 'get_operator_ar_diagnostics', {
    p_restaurant: restaurant,
  }));
  if (typeof data.checked_at !== 'string' || !Number.isFinite(Date.parse(data.checked_at)) ||
      !Number.isSafeInteger(data.ar_switched_on) || data.ar_switched_on < 0 ||
      !Number.isSafeInteger(data.approved_active_models) || data.approved_active_models < 0 ||
      data.approved_active_models > data.ar_switched_on)
    throw Error('Could not read AR model diagnostics.');
  return {
    checked_at: data.checked_at,
    ar_switched_on: data.ar_switched_on,
    approved_active_models: data.approved_active_models,
  };
}

const isReportObject = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
const reportText = (value: unknown) => typeof value === 'string' && value.length > 0;
const reportPaisa = (value: unknown) => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;

export async function readOperatorBillingSnapshot(client: RpcClient, restaurant: string) {
  let result;
  try {
    result = await withOperatorCheckTimeout(() => operatorReport(client, 'get_operator_billing', {
      p_restaurant: restaurant,
    }));
  } catch (error) {
    if ((error as { code?: string })?.code === 'OPERATOR_CHECK_TIMEOUT')
      throw Error('The billing report took too long to load. Please try again.');
    throw error;
  }
  const rows = (value: unknown, valid: (row: Record<string, unknown>) => boolean) =>
    Array.isArray(value) && value.every(row => isReportObject(row) && valid(row));
  if (!isReportObject(result) ||
      !(result.subscription === null || isReportObject(result.subscription)) ||
      !rows(result.dishes, row => reportText(row.id) && typeof row.name === 'string' &&
        ['is_available', 'is_archived', 'ar_enabled'].every(key => typeof row[key] === 'boolean')) ||
      !rows(result.charges, row => reportText(row.id) && typeof row.description === 'string' &&
        reportText(row.kind) && reportText(row.status) && typeof row.voided === 'boolean' &&
        typeof row.applied === 'boolean' && reportPaisa(row.amount_paisa) && reportPaisa(row.allocated_paisa)) ||
      !rows(result.payments, row => reportText(row.id) && reportText(row.method) &&
        reportText(row.status) && reportPaisa(row.amount_paisa) && reportPaisa(row.allocated_paisa)) ||
      !rows(result.audit, row => (reportText(row.id) || reportPaisa(row.id)) &&
        reportText(row.action) && reportText(row.relation))) {
    throw Error('Billing details were incomplete. Please reload them before making changes.');
  }
  return result;
}

export function maySubmitOperatorBilling(writeReady: boolean, pending: boolean) {
  return writeReady || pending;
}

const activityCounts = ['menu_opens', 'dish_views', 'ar_starts', 'ar_failures'] as const;

export type OperatorGuestActivity = Record<typeof activityCounts[number], number> & { checked_at: string };

export async function readOperatorGuestActivity(client: RpcClient, restaurant: string): Promise<OperatorGuestActivity> {
  const data = await withOperatorCheckTimeout(() => operatorReport(client, 'get_operator_guest_activity', {
    p_restaurant: restaurant,
  }));
  if (typeof data.checked_at !== 'string' || !Number.isFinite(Date.parse(data.checked_at)) ||
      !activityCounts.every(key => Number.isSafeInteger(data[key]) && data[key] >= 0))
    throw Error('Could not read guest activity.');
  return {
    checked_at: data.checked_at,
    menu_opens: data.menu_opens,
    dish_views: data.dish_views,
    ar_starts: data.ar_starts,
    ar_failures: data.ar_failures,
  };
}
