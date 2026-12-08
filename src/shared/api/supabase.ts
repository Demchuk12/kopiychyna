import { InjectionToken } from '@angular/core';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { environment } from '../../environments/environment';

/** Signed-in sessions persist on the device; Google returns to the app with a PKCE code. */
export const SUPABASE = new InjectionToken<SupabaseClient>('SUPABASE', {
  providedIn: 'root',
  factory: () =>
    createClient(environment.supabaseUrl, environment.supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        flowType: 'pkce',
      },
    }),
});

export const PASSWORD_SIGN_IN = environment.passwordSignIn;

/** The public half of the Web Push key pair, for subscribing a device to notifications. */
export const VAPID_PUBLIC_KEY = environment.vapidPublicKey;
