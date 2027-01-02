import { fitWithin, shrinkPicture } from './shrink-picture';

describe('making large pictures smaller', () => {
  it('brings a phone photo down to 2500 px on its long side, keeping its shape', () => {
    expect(fitWithin(4032, 3024)).toEqual({ width: 2500, height: 1875 });
    expect(fitWithin(3024, 4032)).toEqual({ width: 1875, height: 2500 });
  });

  it('leaves a picture that is small enough as it is, and never enlarges one', () => {
    expect(fitWithin(2500, 1200)).toEqual({ width: 2500, height: 1200 });
    expect(fitWithin(640, 480)).toEqual({ width: 640, height: 480 });
  });

  it('leaves a GIF alone, since it may move', async () => {
    const gif = new File([new Uint8Array([71, 73, 70])], 'galeb.gif', { type: 'image/gif' });
    expect(await shrinkPicture(gif)).toBe(gif);
  });

  it('sends the original when the browser cannot read the picture', async () => {
    const broken = new File([new Uint8Array([1, 2, 3])], 'slika.jpg', { type: 'image/jpeg' });
    expect(await shrinkPicture(broken)).toBe(broken);
  });
});
