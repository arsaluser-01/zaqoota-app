// @ts-nocheck -- Deno runtime; disabled unless an operator supplies expiring, hash-pinned candidates.
import { createClient } from 'npm:@supabase/supabase-js@2.117.3';
import { createStagingHandler } from './handler.ts';
const config = JSON.parse(Deno.env.get('PILOT_STAGING_CONFIG') || 'null');
const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
Deno.serve(createStagingHandler(db, config));
