import type { Session, AuthError, Subscription, User } from '@supabase/supabase-js';

export interface SignInCredentials {
  email: string;
  password?: string;
}

export interface SignUpCredentials {
  email: string;
  password?: string;
}

export interface AuthResponse {
  data: {
    session: Session | null;
  };
  error: AuthError | null;
}

export interface SessionResponse {
  data: {
    session: Session | null;
  };
  error: AuthError | null;
}

export interface IAuthService {
  /** Sign in with email and password */
  signInWithPassword(credentials: SignInCredentials): Promise<AuthResponse>;

  /** Sign in with Google OAuth */
  signInWithGoogle(): Promise<AuthResponse>;

  /** Sign in anonymously */
  signInAnonymously(): Promise<AuthResponse>;

  /** Sign up a new user */
  signUp(credentials: SignUpCredentials): Promise<AuthResponse>;

  /** Sign out the current user */
  signOut(): Promise<{ error: AuthError | null }>;

  /** Get the current session */
  getSession(): Promise<SessionResponse>;

  /** Update the current user */
  updateUser(attributes: {
    data?: any;
    password?: string;
  }): Promise<{ data: { user: User | null }; error: AuthError | null }>;

  /** Request password reset email */
  resetPasswordForEmail(email: string, redirectTo?: string): Promise<{ error: AuthError | null }>;

  /** Update the user's password (used in password recovery) */
  updatePassword(password: string): Promise<{ error: AuthError | null }>;

  /** Verify OTP / token_hash for password recovery or email verification */
  verifyOtp(params: {
    token_hash?: string;
    token?: string;
    type: 'recovery' | 'signup' | 'invite' | 'magiclink' | 'email_change';
    email?: string;
  }): Promise<AuthResponse>;

  /** Exchange PKCE authorization code for session */
  exchangeCodeForSession(code: string): Promise<AuthResponse>;

  /** Set session from access and refresh tokens */
  setSession(tokens: { access_token: string; refresh_token: string }): Promise<AuthResponse>;

  /** Force refresh the auth session */
  refreshSession(): Promise<SessionResponse>;

  /** Listen for auth state changes */
  onAuthStateChange(callback: (event: string, session: Session | null) => void): {
    data: { subscription: Subscription };
  };
}
