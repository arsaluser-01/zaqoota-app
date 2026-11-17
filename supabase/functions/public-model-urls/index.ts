// @ts-nocheck -- Deno runtime entrypoint; handler is checked by the app toolchain.
import { createClient } from 'npm:@supabase/supabase-js@2.117.3';
import { createModelHandler } from './handler.ts';
import { withMediaTiming } from '../_shared/mediaTiming.ts';
const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
Deno.serve(withMediaTiming(db, observed => createModelHandler(observed, { ipHeader: Deno.env.get('ZAQOOTA_TRUSTED_IP_HEADER'), secret: Deno.env.get('ZAQOOTA_TRAFFIC_SECRET') }),
  Deno.env.get('SUPABASE_URL') === 'https://xhmjsqpegnmexqasjuvr.supabase.co'));
