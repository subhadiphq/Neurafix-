import { createClient } from '@supabase/supabase-js';

// API server uses SUPABASE_URL (not NEXT_PUBLIC_ prefix — that's client-only)
const supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

// Service role client — full DB access (only used server-side)
export const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey, {
  auth: { autoRefreshToken: false, persistSession: false }
});

// Anon client — respects RLS
export const supabase = createClient(supabaseUrl, supabaseAnonKey);
