// @ts-nocheck -- Deno runtime entrypoint; handler is checked by the application toolchain.
import { createClient } from 'npm:@supabase/supabase-js@2.117.3';
import { createTrafficHandler } from './handler.ts';
const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
Deno.serve(createTrafficHandler(db, { ipHeader: Deno.env.get('ZAQOOTA_TRUSTED_IP_HEADER'), secret: Deno.env.get('ZAQOOTA_TRAFFIC_SECRET') }));
