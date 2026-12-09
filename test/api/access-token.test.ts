import { describe, expect, it } from 'vitest';
import { decodeAccessToken } from '../../lib/api/access-token.js';

function token(payload: string): string {
  return `header.${payload}.signature`;
}

describe('decodeAccessToken', () => {
  it('reads an unpadded base64url payload with UTF-8 claims', () => {
    // {"exp":4102444800,"name":"Jürgen Größe ?>~"}, with a `-` where base64 has a `+`
    const claims = decodeAccessToken(token('eyJleHAiOjQxMDI0NDQ4MDAsIm5hbWUiOiJKw7xyZ2VuIEdyw7bDn2UgPz5-In0'));

    expect(claims).toEqual({ exp: 4102444800, name: 'Jürgen Größe ?>~' });
  });

  it('reads a padded base64 payload', () => {
    expect(decodeAccessToken(token(btoa('{"sub":"user1"}'))).sub).toBe('user1');
  });

  it.each([
    ['no payload', 'opaque-token'],
    ['an invalid payload', token('%%%')],
    ['a payload that is no JSON', token(btoa('not json'))],
    ['a payload that is no object', token(btoa('42'))],
    ['an empty token', ''],
  ])('rejects %s', (_case, value) => {
    expect(() => decodeAccessToken(value)).toThrow('Access token is not a JWT');
  });
});
