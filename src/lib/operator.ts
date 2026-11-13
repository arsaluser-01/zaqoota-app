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
    | 'get_operator_restaurant_page'
    | 'get_operator_financial_totals',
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
