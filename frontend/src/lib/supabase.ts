import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || '';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

// Detect if Supabase is unconfigured, using placeholders, or using mock keys
const isPlaceholder =
  !supabaseUrl ||
  !supabaseAnonKey ||
  supabaseUrl.includes('placeholder') ||
  supabaseUrl.includes('your-') ||
  supabaseAnonKey.includes('placeholder') ||
  supabaseAnonKey.includes('mock-') ||
  supabaseAnonKey.includes('your-') ||
  supabaseAnonKey.startsWith('sb_'); // Detect the VITE_SUPABASE_ANON_KEY=sb_publishable mock key

// Use a safe fallback URL and key to prevent createClient from throwing on startup
const safeUrl = isPlaceholder ? 'https://placeholder-project.supabase.co' : supabaseUrl;
const safeKey = isPlaceholder
  ? 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBsYWNlaG9sZGVyIiwicm9sZSI6ImFub24iLCJpYXQiOjE2ODAwMDAwMDAsImV4cCI6MjAwMDAwMDAwMH0.signature'
  : supabaseAnonKey;

// Intercept fetch network failures (like DNS failures or CORS blocks)
// and map them to HTTP 500 Responses instead of letting TypeError propagate and crash the app
const customFetch = async (input: RequestInfo | URL, init?: RequestInit) => {
  try {
    const response = await fetch(input, init);
    return response;
  } catch (error) {
    console.warn("Supabase network error intercepted gracefully:", error);
    return new Response(
      JSON.stringify({
        error: 'network_error',
        error_description: error instanceof Error ? error.message : 'Failed to connect to Supabase.'
      }),
      {
        status: 500,
        statusText: 'Internal Server Error',
        headers: { 'Content-Type': 'application/json' }
      }
    );
  }
};

export const supabase = createClient(safeUrl, safeKey, {
  auth: {
    persistSession: !isPlaceholder,
    autoRefreshToken: !isPlaceholder,
    detectSessionInUrl: !isPlaceholder,
  },
  global: {
    fetch: customFetch,
  },
});

// Export a helper to check if Supabase is properly configured
export const isSupabaseConfigured = !isPlaceholder;
