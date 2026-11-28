import { SAVED_FLASH_MS, SavedFlash } from './saved-label';

describe('SavedFlash (E-175)', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('shows «Gespeichert» for a moment after saving', () => {
    const flash = new SavedFlash();
    expect(flash.shown()).toBe(false);
    flash.show();
    expect(flash.shown()).toBe(true);
    vi.advanceTimersByTime(SAVED_FLASH_MS - 1);
    expect(flash.shown()).toBe(true);
    vi.advanceTimersByTime(1);
    expect(flash.shown()).toBe(false);
  });

  it('starts the moment again when saved again', () => {
    const flash = new SavedFlash();
    flash.show();
    vi.advanceTimersByTime(SAVED_FLASH_MS - 500);
    flash.show();
    vi.advanceTimersByTime(SAVED_FLASH_MS - 1);
    expect(flash.shown()).toBe(true);
    vi.advanceTimersByTime(1);
    expect(flash.shown()).toBe(false);
  });
});
