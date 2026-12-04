/**
 * src/features/user_foundation/domain/repositories/IAuthRepository.ts
 *
 * Domain contract for authentication operations.
 * The active auth logic lives in auth.store.ts and the auth feature's services.
 * This interface exists to satisfy the Clean Architecture DI layer in RepositoryProvider.
 */
import type { Session, User } from '@supabase/supabase-js';

export interface IAuthRepository {
  getSession(): Promise<Session | null>;
  getUser(): Promise<User | null>;
  signOut(): Promise<void>;
}
