import { HttpErrorResponse } from '@angular/common/http';
import { RELOAD_GUARD_MS, isChunkLoadError, navigationFailure, reloadForMissingPart } from './navigation-error';

const chunk = new TypeError(
  'Failed to fetch dynamically imported module: https://stv.example/chunk-ABC.js',
);

describe('navigation-error (E-171)', () => {
  describe('isChunkLoadError', () => {
    it('recognizes a missing part of the app in the words of Chrome, Firefox and Safari', () => {
      expect(isChunkLoadError(chunk)).toBe(true);
      expect(isChunkLoadError(new TypeError('error loading dynamically imported module'))).toBe(
        true,
      );
      expect(isChunkLoadError(new TypeError('Importing a module script failed.'))).toBe(true);
      expect(
        isChunkLoadError(new TypeError("'text/html' is not a valid JavaScript MIME type.")),
      ).toBe(true);
    });

    it('does not take backend errors or other errors for one', () => {
      expect(isChunkLoadError(new HttpErrorResponse({ status: 503 }))).toBe(false);
      expect(isChunkLoadError(new Error('boom'))).toBe(false);
      expect(isChunkLoadError(undefined)).toBe(false);
    });
  });

  describe('navigationFailure', () => {
    const now = 1_000_000;

    it('reloads the target address once when a part of the app is missing', () => {
      expect(navigationFailure(chunk, '/termine/5?ansicht=liste', true, null, now)).toEqual({
        kind: 'reload',
        url: '/termine/5?ansicht=liste',
      });
    });

    it('does not reload again within the guard time (no reload loop)', () => {
      expect(navigationFailure(chunk, '/termine/5', true, now - 1000, now)).toEqual({
        kind: 'page',
        target: '/termine/5',
      });
    });

    it('reloads again once the guard time has passed', () => {
      expect(navigationFailure(chunk, '/teams', true, now - RELOAD_GUARD_MS, now).kind).toBe(
        'reload',
      );
    });

    it('does not reload when the device is offline: the reload could not work', () => {
      expect(navigationFailure(chunk, '/teams', false, null, now)).toEqual({
        kind: 'page',
        target: '/teams',
      });
    });

    it('shows the page for a backend that does not answer (5xx, network)', () => {
      expect(
        navigationFailure(new HttpErrorResponse({ status: 502 }), '/', true, null, now),
      ).toEqual({ kind: 'page', target: '/' });
      expect(
        navigationFailure(new HttpErrorResponse({ status: 0 }), '/profil', false, null, now),
      ).toEqual({ kind: 'page', target: '/profil' });
    });

    it('only keeps targets inside the app', () => {
      expect(navigationFailure(chunk, '//evil.example', true, null, now)).toEqual({
        kind: 'reload',
        url: '/',
      });
    });
  });

  describe('reloadForMissingPart (a slot, E-259)', () => {
    const load = vi.fn();
    /** The page runs this script; the server delivers a start page that names that one. */
    function deployed(running: string, served: string | Error): void {
      const script = document.createElement('script');
      script.type = 'module';
      script.setAttribute('src', running);
      script.dataset['test'] = 'running';
      document.head.append(script);
      vi.stubGlobal(
        'fetch',
        vi.fn(() =>
          served instanceof Error
            ? Promise.reject(served)
            : Promise.resolve(new Response(`<html><body><app-root></app-root><script src="${served}" type="module"></script></body></html>`)),
        ),
      );
    }

    beforeEach(() => {
      load.mockClear();
      sessionStorage.clear();
    });
    afterEach(() => {
      vi.unstubAllGlobals();
      document.head.querySelectorAll('script[data-test]').forEach((script) => script.remove());
    });

    it('loads the page afresh when the part is gone and the server has another version', async () => {
      deployed('main-OLD.js', 'main-NEW.js');
      expect(await reloadForMissingPart(chunk, '/termine/5?ansicht=liste', load)).toBe(true);
      expect(load).toHaveBeenCalledExactlyOnceWith('/termine/5?ansicht=liste');
      // Not a second time right after: no loop
      expect(await reloadForMissingPart(chunk, '/termine/5', load)).toBe(false);
      expect(load).toHaveBeenCalledTimes(1);
    });

    it('leaves the page alone when the same version is deployed: the file could not be fetched for another reason', async () => {
      deployed('main-OLD.js', 'main-OLD.js');
      expect(await reloadForMissingPart(chunk, '/termine/neu', load)).toBe(false);
      expect(load).not.toHaveBeenCalled();
    });

    it('leaves the page alone when the server cannot be asked', async () => {
      deployed('main-OLD.js', new TypeError('Failed to fetch'));
      expect(await reloadForMissingPart(chunk, '/termine/neu', load)).toBe(false);
      expect(load).not.toHaveBeenCalled();
    });

    it('leaves the page alone when the part is missing for another reason than a missing file', async () => {
      deployed('main-OLD.js', 'main-NEW.js');
      expect(await reloadForMissingPart(new Error('offline'), '/termine/5', load)).toBe(false);
      expect(await reloadForMissingPart(new HttpErrorResponse({ status: 502 }), '/termine/5', load)).toBe(false);
      expect(load).not.toHaveBeenCalled();
    });
  });
});
