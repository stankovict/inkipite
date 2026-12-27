import { fold } from './fold';

describe('fold', () => {
  it('ignores case and diacritics, and reads đ as d', () => {
    expect(fold('Đorđe')).toBe('dorde');
    expect(fold('Čas')).toBe('cas');
    expect(fold('ŠUMA')).toBe('suma');
  });
});
