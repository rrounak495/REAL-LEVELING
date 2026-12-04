/**
 * src/features/user_foundation/infrastructure/repositories/SupabaseAuthRepository.ts
 *
 * Supabase implementation of IAuthRepository.
 * Delegates to the Supabase auth API. Auth state is managed by auth.store.ts;
 * this class provides the repository abstraction for the DI layer.
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import type { IAuthRepository } from '../../domain/repositories/IAuthRepository';
import type { Database } from '@/types/database.types';

export class SupabaseAuthRepository implements IAuthRepository {
  constructor(private readonly supabase: SupabaseClient<Database>) {}

  async getSession() {
    const {
      data: { session },
    } = await this.supabase.auth.getSession();
    return session;
  }

  async getUser() {
    const {
      data: { user },
    } = await this.supabase.auth.getUser();
    return user;
  }

  async signOut() {
    await this.supabase.auth.signOut();
  }
}
