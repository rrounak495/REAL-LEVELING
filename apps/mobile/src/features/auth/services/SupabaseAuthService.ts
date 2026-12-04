import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { supabase } from '@lib/supabase';
import type {
  IAuthService,
  SignInCredentials,
  SignUpCredentials,
  AuthResponse,
  SessionResponse,
} from './IAuthService';
import type { Subscription, User, AuthError } from '@supabase/supabase-js';

WebBrowser.maybeCompleteAuthSession();

export class SupabaseAuthService implements IAuthService {
  async signInWithPassword(credentials: SignInCredentials): Promise<AuthResponse> {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: credentials.email,
      password: credentials.password || '',
    });
    return { data: { session: data.session }, error };
  }

  async signInWithGoogle(): Promise<AuthResponse> {
    try {
      const redirectUrl = Linking.createURL('auth-callback');

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: redirectUrl,
          skipBrowserRedirect: true,
          queryParams: {
            access_type: 'offline',
            prompt: 'select_account',
          },
        },
      });

      if (error) {
        return { data: { session: null }, error };
      }

      if (!data?.url) {
        return {
          data: { session: null },
          error: {
            name: 'AuthError',
            message: 'No OAuth authorization URL returned by authentication provider.',
            status: 500,
          } as AuthError,
        };
      }

      const result = await WebBrowser.openAuthSessionAsync(data.url, redirectUrl);

      if (result.type !== 'success' || !result.url) {
        // User cancelled, dismissed, or closed the browser window
        return { data: { session: null }, error: null };
      }

      const returnUrl = result.url;
      const parsedUrl = Linking.parse(returnUrl);

      // Check for PKCE 'code' in query params
      const code = parsedUrl.queryParams?.['code'];
      if (typeof code === 'string' && code.length > 0) {
        const { data: sessionData, error: exchangeError } =
          await supabase.auth.exchangeCodeForSession(code);
        return { data: { session: sessionData?.session ?? null }, error: exchangeError };
      }

      // Check for implicit token in fragment / hash
      // e.g. realleveling://auth-callback#access_token=...&refresh_token=...
      const rawUrl = returnUrl;
      const hashIndex = rawUrl.indexOf('#');
      if (hashIndex !== -1) {
        const hashParams = new URLSearchParams(rawUrl.substring(hashIndex + 1));
        const accessToken = hashParams.get('access_token');
        const refreshToken = hashParams.get('refresh_token');

        if (accessToken && refreshToken) {
          const { data: sessionData, error: setSessionError } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });
          return { data: { session: sessionData?.session ?? null }, error: setSessionError };
        }
      }

      // Check query params for direct errors from OAuth provider
      const errorDescription =
        parsedUrl.queryParams?.['error_description'] || parsedUrl.queryParams?.['error'];
      if (errorDescription) {
        return {
          data: { session: null },
          error: {
            name: 'AuthError',
            message: String(errorDescription),
            status: 400,
          } as AuthError,
        };
      }

      // Fallback: check active session if onAuthStateChange already caught it
      const { data: activeSessionData } = await supabase.auth.getSession();
      return { data: { session: activeSessionData?.session ?? null }, error: null };
    } catch (e: unknown) {
      return {
        data: { session: null },
        error: {
          name: 'AuthError',
          message: e instanceof Error ? e.message : 'Unexpected Google Sign-In error',
          status: 500,
        } as AuthError,
      };
    }
  }

  async signInAnonymously(): Promise<AuthResponse> {
    const { data, error } = await supabase.auth.signInAnonymously();
    return { data: { session: data.session }, error };
  }

  async signUp(credentials: SignUpCredentials): Promise<AuthResponse> {
    const { data, error } = await supabase.auth.signUp({
      email: credentials.email,
      password: credentials.password || '',
    });
    return { data: { session: data.session }, error };
  }

  async signOut(): Promise<{ error: AuthError | null }> {
    const { error } = await supabase.auth.signOut();
    return { error };
  }

  async getSession(): Promise<SessionResponse> {
    const { data, error } = await supabase.auth.getSession();
    return { data: { session: data.session }, error };
  }

  async updateUser(attributes: {
    data?: any;
    password?: string;
  }): Promise<{ data: { user: User | null }; error: AuthError | null }> {
    const { data, error } = await supabase.auth.updateUser(attributes);
    return { data: { user: data.user }, error: error as AuthError | null };
  }

  async resetPasswordForEmail(
    email: string,
    redirectTo?: string,
  ): Promise<{ error: AuthError | null }> {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      ...(redirectTo ? { redirectTo } : {}),
    });
    return { error: error as AuthError | null };
  }

  async updatePassword(password: string): Promise<{ error: AuthError | null }> {
    const { error } = await supabase.auth.updateUser({ password });
    return { error: error as AuthError | null };
  }

  async verifyOtp(params: {
    token_hash?: string;
    token?: string;
    type: 'recovery' | 'signup' | 'invite' | 'magiclink' | 'email_change';
    email?: string;
  }): Promise<AuthResponse> {
    try {
      if (params.token_hash) {
        const { data, error } = await supabase.auth.verifyOtp({
          token_hash: params.token_hash,
          type: params.type,
        });
        return { data: { session: data.session }, error: error as AuthError | null };
      }
      if (params.token && params.email) {
        const { data, error } = await supabase.auth.verifyOtp({
          email: params.email,
          token: params.token,
          type: params.type,
        });
        return { data: { session: data.session }, error: error as AuthError | null };
      }
      return {
        data: { session: null },
        error: {
          name: 'AuthError',
          message: 'Invalid OTP parameters: either token_hash or (token and email) is required.',
          status: 400,
        } as AuthError,
      };
    } catch (e: any) {
      return {
        data: { session: null },
        error: {
          name: 'AuthError',
          message: e?.message || 'Failed to verify recovery OTP token.',
          status: 500,
        } as AuthError,
      };
    }
  }

  async exchangeCodeForSession(code: string): Promise<AuthResponse> {
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    return { data: { session: data?.session ?? null }, error: error as AuthError | null };
  }

  async setSession(tokens: { access_token: string; refresh_token: string }): Promise<AuthResponse> {
    const { data, error } = await supabase.auth.setSession(tokens);
    return { data: { session: data?.session ?? null }, error: error as AuthError | null };
  }

  async refreshSession(): Promise<SessionResponse> {
    const { data, error } = await supabase.auth.refreshSession();
    return { data: { session: data.session }, error };
  }

  onAuthStateChange(callback: (event: string, session: any) => void): {
    data: { subscription: Subscription };
  } {
    const { data } = supabase.auth.onAuthStateChange(callback);
    return { data };
  }
}
