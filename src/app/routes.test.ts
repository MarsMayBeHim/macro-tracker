import { describe, expect, it } from 'vitest';
import { parseTab } from './routes';

describe('parseTab', () => {
  it('parses known tabs', () => {
    expect(parseTab('#/saved')).toBe('saved');
    expect(parseTab('#history')).toBe('history');
  });
  it('falls back to today', () => {
    expect(parseTab('')).toBe('today');
    expect(parseTab('#/nope')).toBe('today');
  });
});
