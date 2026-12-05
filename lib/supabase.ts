import { createClient } from '@supabase/supabase-js';
import type { Database } from '@/lib/database.types';
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
export const configured = Boolean(url && key && !url.includes('YOUR_') && !key.includes('YOUR_'));
export const supabase = configured ? createClient<Database>(url!, key!, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
}) : null;
