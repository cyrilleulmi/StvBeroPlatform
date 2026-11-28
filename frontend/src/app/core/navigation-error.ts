import { inject } from '@angular/core';
import { NavigationError, RedirectCommand, Router } from '@angular/router';
import { safeTarget } from './auth.service';

/** Route of the page «Gerade nicht erreichbar» (E-171). */
export const UNREACHABLE_ROUTE = '/nicht-erreichbar';

/** A second reload for a missing part of the app within this time is a loop: show the page instead. */
export const RELOAD_GUARD_MS = 30 * 1000;
const RELOAD_KEY = 'stv-chunk-reload';

/**
 * A lazily loaded part of the app could not be loaded, typically because a new version was deployed and the
 * old file is gone (Chrome, Firefox, Safari word it differently).
 */
export function isChunkLoadError(error: unknown): boolean {
  const message = error instanceof Error ? `${error.name} ${error.message}` : String(error ?? '');
  return /dynamically imported module|importing a module script failed|ChunkLoadError|is not a valid JavaScript MIME type/i.test(
    message,
  );
}

export type NavigationFailure = { kind: 'reload'; url: string } | { kind: 'page'; target: string };

/**
 * What the app does when a navigation fails (E-171), so that it never shows a blank page or ignores a tap:
 * - a part of the app is missing (new version) and the device is online: load the target address once afresh
 * - unless that already happened within {@link RELOAD_GUARD_MS} (no reload loop)
 * - anything else (backend not reachable, 5xx, offline): the page «Gerade nicht erreichbar» with «Nochmals versuchen»
 */
export function navigationFailure(
  error: unknown,
  url: string,
  online: boolean,
  lastReloadAt: number | null,
  now: number,
): NavigationFailure {
  const target = safeTarget(url);
  const reloadedJustNow =
    lastReloadAt !== null && now - lastReloadAt >= 0 && now - lastReloadAt < RELOAD_GUARD_MS;
  if (isChunkLoadError(error) && online && !reloadedJustNow) {
    return { kind: 'reload', url: target };
  }
  return { kind: 'page', target };
}

function readLastReload(): number | null {
  try {
    const value = Number(sessionStorage.getItem(RELOAD_KEY));
    return Number.isFinite(value) && value > 0 ? value : null;
  } catch {
    return null;
  }
}

function rememberReload(now: number): void {
  try {
    sessionStorage.setItem(RELOAD_KEY, String(now));
  } catch {
    // Without storage the guard cannot remember; the page then never reloads twice in this tab anyway.
  }
}

/** For `withNavigationErrorHandler`: runs in the injection context of the router. */
export function handleNavigationError(event: NavigationError): RedirectCommand | void {
  const router = inject(Router);
  const now = Date.now();
  const failure = navigationFailure(
    event.error,
    event.url,
    navigator.onLine,
    readLastReload(),
    now,
  );
  if (failure.kind === 'reload') {
    rememberReload(now);
    location.assign(failure.url);
    return;
  }
  const page = router.createUrlTree([UNREACHABLE_ROUTE], { queryParams: { ziel: failure.target } });
  // The address bar keeps the target: reloading the browser tries again as well.
  return new RedirectCommand(page, { skipLocationChange: true });
}
