/**
 * src/features/auth/utils/parseRecoveryUrl.ts
 *
 * Robust URL parameter parser supporting query parameters (?code=...)
 * and hash fragments (#access_token=... / #error=...) across deep links.
 */

export interface ParsedRecoveryUrl {
  code: string | null;
  tokenHash: string | null;
  token: string | null;
  accessToken: string | null;
  refreshToken: string | null;
  type: string | null;
  error: string | null;
  errorDescription: string | null;
}

export function parseRecoveryUrl(url: string | null | undefined): ParsedRecoveryUrl {
  const result: ParsedRecoveryUrl = {
    code: null,
    tokenHash: null,
    token: null,
    accessToken: null,
    refreshToken: null,
    type: null,
    error: null,
    errorDescription: null,
  };

  if (!url) return result;

  try {
    // 1. Query parameters (?code=... or ?token_hash=... or ?error=...)
    const queryIndex = url.indexOf('?');
    if (queryIndex !== -1) {
      const queryString = url.substring(queryIndex + 1).split('#')[0];
      const qp = new URLSearchParams(queryString);
      result.code = qp.get('code');
      result.tokenHash = qp.get('token_hash');
      result.token = qp.get('token');
      result.accessToken = qp.get('access_token');
      result.refreshToken = qp.get('refresh_token');
      result.type = qp.get('type');
      result.error = qp.get('error') || qp.get('error_code');
      result.errorDescription = qp.get('error_description');
    }

    // 2. Hash fragment parameters (#access_token=... or #error=...)
    const hashIndex = url.indexOf('#');
    if (hashIndex !== -1) {
      const hashString = url.substring(hashIndex + 1);
      const hp = new URLSearchParams(hashString);
      if (!result.code) result.code = hp.get('code');
      if (!result.tokenHash) result.tokenHash = hp.get('token_hash');
      if (!result.token) result.token = hp.get('token');
      if (!result.accessToken) result.accessToken = hp.get('access_token');
      if (!result.refreshToken) result.refreshToken = hp.get('refresh_token');
      if (!result.type) result.type = hp.get('type');
      if (!result.error) result.error = hp.get('error') || hp.get('error_code');
      if (!result.errorDescription) result.errorDescription = hp.get('error_description');
    }
  } catch (e) {
    console.warn('[parseRecoveryUrl] Failed to parse recovery URL:', e);
  }

  return result;
}
