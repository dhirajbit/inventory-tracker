import { createClient } from '@supabase/supabase-js'

// The URL and publishable key are designed to be public: every table is locked by
// Row Level Security to the single authenticated admin, and sign-ups are disabled.
// Override per environment with VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY.
const URL = import.meta.env.VITE_SUPABASE_URL || 'https://tcamuweobldpxqiejkcn.supabase.co'
const KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_HG1CDCpqJgQwueps1FG4NQ_OCZWOaJU'

export const supabase = createClient(URL, KEY, {
  auth: { persistSession: true, autoRefreshToken: true, storageKey: 'store-room-auth' },
})

/** The admin logs in with a username; Supabase Auth needs an email, so we map it. */
export const ADMIN_EMAIL_DOMAIN = 'storeroom.app'
export const usernameToEmail = (u: string) => (u.includes('@') ? u.trim() : `${u.trim().toLowerCase()}@${ADMIN_EMAIL_DOMAIN}`)
