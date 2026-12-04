import { middleSquare, photoUrl, shownPicture } from './picture';

describe('The picture of a person (ERR-81)', () => {
  it('is her mascot unless she picked something else, and her initials while she has none to show', () => {
    expect(shownPicture(undefined, true)).toBe('MASCOT');
    // She does not take part in the achievements: there is no mascot of hers
    expect(shownPicture(undefined, false)).toBe('INITIALS');
    expect(shownPicture({ picture: 'MASCOT' }, false)).toBe('INITIALS');
    expect(shownPicture({ picture: 'INITIALS' }, true)).toBe('INITIALS');
  });

  it('is her photo once she picked it, whether she has a mascot or not', () => {
    expect(shownPicture({ picture: 'PHOTO', photoVersion: 1765000000000 }, true)).toBe('PHOTO');
    expect(shownPicture({ picture: 'PHOTO', photoVersion: 1765000000000 }, false)).toBe('PHOTO');
    // A photo that is gone falls back
    expect(shownPicture({ picture: 'PHOTO' }, true)).toBe('MASCOT');
    expect(shownPicture({ picture: 'PHOTO' }, false)).toBe('INITIALS');
  });

  it('asks for a photo at an address that changes with it', () => {
    expect(photoUrl('p1', 42)).toBe('/api/pictures/p1/photo?v=42');
  });

  it('cuts the square out of the middle of a photo', () => {
    expect(middleSquare(900, 300)).toEqual({ x: 300, y: 0, side: 300 });
    expect(middleSquare(300, 901)).toEqual({ x: 0, y: 300, side: 300 });
    expect(middleSquare(256, 256)).toEqual({ x: 0, y: 0, side: 256 });
  });
});
