import { leadOf } from './link-preview';

describe('the first words of an entry on its slip', () => {
  it('takes the first paragraph as it reads, without the [[ ]] of links', () => {
    expect(leadOf('Kartograf [[Solnik|Solnika]] i Ilkin otac.\n\nDrugi pasus.')).toBe('Kartograf Solnika i Ilkin otac.');
  });

  it('cuts a long paragraph at a word, with an ellipsis', () => {
    const lead = leadOf('reč '.repeat(80));
    expect(lead.length).toBeLessThanOrEqual(171);
    expect(lead.endsWith('reč…')).toBe(true);
  });

  it('gives nothing for an entry without text', () => {
    expect(leadOf(null)).toBe('');
    expect(leadOf('   ')).toBe('');
  });
});
