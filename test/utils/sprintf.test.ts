import { describe, expect, it } from 'vitest';
import { sprintf, vsprintf } from '../../lib/utils/sprintf.js';

describe('sprintf', () => {
  it('substitutes a string placeholder', () => {
    expect(sprintf('%s bar', 'foo')).toBe('foo bar');
  });

  it('formats a number with a fixed precision', () => {
    expect(sprintf('%.2f', 3.14159)).toBe('3.14');
    expect(sprintf('%d', 42.9)).toBe('42');
  });

  it('keeps a number as it is without a precision', () => {
    expect(sprintf('%f', 1.5)).toBe('1.5');
  });

  it('pads to a width', () => {
    expect(sprintf('%05d', 42)).toBe('00042');
    expect(sprintf('%5s', 'ab')).toBe('   ab');
    expect(sprintf('%-5s|', 'ab')).toBe('ab   |');
  });

  it('keeps the sign of a negative number in front of the padding', () => {
    expect(sprintf('%05.1f', -1.25)).toBe('-01.3');
    expect(sprintf('%+d', 3)).toBe('+3');
  });

  it('formats integers in other bases', () => {
    expect(sprintf('%x %X %o %b', 255, 255, 8, 5)).toBe('ff FF 10 101');
  });

  it('takes positional and named arguments', () => {
    expect(sprintf('%2$s %1$s', 'a', 'b')).toBe('b a');
    expect(sprintf('%(user.name)s', { user: { name: 'x' } })).toBe('x');
    expect(vsprintf('%s-%s', ['a', 'b'])).toBe('a-b');
  });

  it('renders a literal percent sign', () => {
    expect(sprintf('100%%', null)).toBe('100%');
  });

  it('returns a format string without placeholders unchanged', () => {
    expect(sprintf('no placeholder', 1)).toBe('no placeholder');
  });

  it('throws on an unparsable format', () => {
    expect(() => sprintf('%q', 1)).toThrow(SyntaxError);
  });
});
