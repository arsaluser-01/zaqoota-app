type Client = { rpc: (name: string, args: any) => PromiseLike<{ data: any; error: any }> };
export type OperatorCommand =
  | 'operator_assign_package'
  | 'operator_assign_analytics_package'
  | 'operator_create_charge'
  | 'operator_record_payment'
  | 'operator_verify_payment'
  | 'operator_subscription_state'
  | 'operator_void_charge';
export function parsePaisa(value: string): number {
  if (!/^\d{1,8}(\.\d{1,2})?$/.test(value.trim()))
    throw Error('Enter a positive rupee amount with at most two decimal places.');
  const [rupees, decimals = ''] = value.trim().split('.');
  const result = Number(rupees) * 100 + Number(decimals.padEnd(2, '0'));
  if (result <= 0 || result > 1000000000)
    throw Error('Amount must be between Rs 0.01 and Rs 10,000,000.');
  return result;
}
export function optionalLimit(value: string): number | null {
  if (!value.trim()) return null;
  if (!/^\d{1,6}$/.test(value))
    throw Error('Enter a whole non-negative limit or leave blank for the package limit.');
  return Number(value);
}
// Reusing this object after an uncertain network response replays the same server-side request.
export function operatorRequest(name: OperatorCommand, args: Record<string, unknown>) {
  return { name, args: { ...args, p_request: crypto.randomUUID() } };
}
export async function submitOperatorRequest(
  client: Client,
  request: ReturnType<typeof operatorRequest>,
) {
  const { data, error } = await client.rpc(request.name, request.args);
  if (error) {
    const message =
      error.code === '42501'
        ? 'Operator access requires a fresh MFA sign-in.'
        : ['23514', '22023', '23503', '23505', 'P0002','40001'].includes(error.code)
          ? error.message
          : 'The result could not be confirmed. Retry this same request before creating another.';
    throw Object.assign(Error(message), { code: error.code });
  }
  if (data == null) throw Error('The result could not be confirmed. Retry this same request.');
  return data;
}
