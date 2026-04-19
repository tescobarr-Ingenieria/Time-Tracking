import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

let client;
try {
  // Solo crea el cliente si hay una URL válida, si no usa un objeto dummy para que no de crash (pantalla blanca)
  client = (supabaseUrl && supabaseAnonKey) 
    ? createClient(supabaseUrl, supabaseAnonKey) 
    : { isMock: true }; 
} catch (e) {
  client = { isMock: true };
}

export const supabase = client;
