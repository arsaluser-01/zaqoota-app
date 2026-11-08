// Uses only run-scoped disposable accounts. Broker token arrives on stdin.
// No email is sent: Admin generateLink exercises recovery logic, not delivery.
import fs from 'node:fs';
import { randomUUID } from 'node:crypto';
import { loadEnv } from 'vite';
import { createClient } from '@supabase/supabase-js';
const { token } = JSON.parse(fs.readFileSync(0, 'utf8'));
const env = loadEnv('production', process.cwd(), 'VITE_');
const base = env.VITE_SUPABASE_URL, key = env.VITE_SUPABASE_ANON_KEY;
const results = [];
let attempted = false, failed = false;
const must = (value, name) => { results.push({ name, passed: Boolean(value) }); if (!value) throw new Error(name); };
const broker = async operation => {
  const res = await fetch(`${base}/functions/v1/stage1-isolated-fixtures`, { method: 'POST',
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', 'x-stage1-token': token },
    body: JSON.stringify({ operation }), signal: AbortSignal.timeout(60000) });
  if (!res.ok) throw new Error('Fixture operation failed');
  return res.json();
};
try {
  attempted = true;
  const fixture = await broker('setup');
  must(fixture.recovery_redirect === 'https://zaqoota-app.vercel.app/reset-password', 'recovery link uses the approved callback');
  const client = createClient(base, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
  const recovery = await client.auth.verifyOtp({ token_hash: fixture.recovery_hash, type: 'recovery' });
  must(!recovery.error && recovery.data.user?.id === fixture.users[0].id && recovery.data.session, 'recovery token creates the intended fixture session');
  const password = randomUUID() + randomUUID();
  const updated = await client.auth.updateUser({ password });
  must(!updated.error, 'fixture password update succeeds in recovery session');
  const loginClient = createClient(base, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const login = await loginClient.auth.signInWithPassword({ email: `${fixture.run_id}-a@example.test`, password });
  must(!login.error && login.data.user?.id === fixture.users[0].id, 'fixture can sign in with its updated password');
  const reuse = await client.auth.verifyOtp({ token_hash: fixture.recovery_hash, type: 'recovery' });
  must(!!reuse.error, 'recovery token cannot be reused');
  must(!(await loginClient.auth.signOut({ scope: 'global' })).error, 'fixture global sign-out succeeds');
} catch (error) {
  failed = true;
  results.push({ name: 'Auth recovery verification', passed: false, reason: error instanceof Error ? error.message : 'Unexpected failure' });
} finally {
  if (attempted) {
    try { const cleanup = await broker('cleanup'); results.push({ name: 'fixture cleanup', passed: true, ...cleanup }); }
    catch { failed = true; results.push({ name: 'fixture cleanup', passed: false }); }
  }
}
console.log(JSON.stringify({ results, failed, emailDeliveryVerified: false, browserCallbackVerified: false }, null, 2));
if (failed) process.exitCode = 1;
