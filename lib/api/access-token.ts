/** Claims of an access token. Only the registered JWT claims are typed, the rest is per issuer. */
export interface AccessTokenClaims {
  /** Expiry, seconds since the epoch. */
  exp?: number;
  /** Issue time, seconds since the epoch. */
  iat?: number;
  /** Subject, the user id. */
  sub?: string;
  [claim: string]: unknown;
}

/**
 * Reads the claims of a JWT access token without checking its signature; the platform checks it
 * on every request. The payload is base64url without padding, as identity providers send it.
 *
 * @throws Error when the token is not a JWT with a JSON object payload.
 */
export function decodeAccessToken(token: string): AccessTokenClaims {
  let claims: unknown = null;
  try {
    const base64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
    claims = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    // a missing or malformed payload, reported below
  }
  if (!claims || typeof claims !== 'object' || Array.isArray(claims)) {
    throw new Error('Access token is not a JWT');
  }
  return claims as AccessTokenClaims;
}
