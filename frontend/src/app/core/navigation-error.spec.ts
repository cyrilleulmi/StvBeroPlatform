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
    it('leaves the page alone when the part is missing for another reason than a new version', () => {
      expect(reloadForMissingPart(new Error('offline'), '/termine/5')).toBe(false);
      expect(reloadForMissingPart(new HttpErrorResponse({ status: 502 }), '/termine/5')).toBe(false);
    });
  });
});
