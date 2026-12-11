import { createClient, type SupabaseClient } from '@supabase/supabase-js'

/**
 * Client Supabase per la sincronizzazione in tempo reale e i set di domande.
 *
 * La chiave qui sotto è la NUOVA publishable key (formato `sb_publishable_...`):
 * è una chiave PUBBLICA pensata per il frontend, sostituisce la vecchia anon
 * JWT e finisce nel bundle dell'app per design (GitHub Pages è hosting
 * statico: non c'è un backend dove nasconderla). L'accesso al database è
 * protetto dalle policy RLS della tabella `question_sets`.
 * MAI committare qui la chiave service_role (segreta): non serve al gioco.
 */
export const SUPABASE_URL = 'https://wydzugcdisvtzmbatrcx.supabase.co'
export const SUPABASE_PUBLISHABLE_KEY =
  'sb_publishable_iq1-aar4UDVQhDIkkeOUgw_dOlKPaHl'

export const supabase: SupabaseClient = createClient(
  SUPABASE_URL,
  SUPABASE_PUBLISHABLE_KEY,
)
