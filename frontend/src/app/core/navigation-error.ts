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

/** `false` when the guard could not be stored. */
function rememberReload(now: number): boolean {
  try {
    sessionStorage.setItem(RELOAD_KEY, String(now));
    return true;
  } catch {
    // Without storage the guard cannot remember; the page then never reloads twice in this tab anyway.
    return false;
  }
}

/**
 * Whether the server delivers another version of the app than the one that runs: its start page no longer names
 * a script of this page (the names of the files carry a hash of their content). `false` when the server cannot be
 * asked or answers with something that is not the app: then nothing is known.
 */
export async function newVersionDeployed(): Promise<boolean> {
  const running = Array.from(document.querySelectorAll('script[type="module"][src]'), (script) => script.getAttribute('src') ?? '').filter(
    (src) => src !== '',
  );
  if (!running.length) return false;
  try {
    const response = await fetch('/', { cache: 'no-store' });
    if (!response.ok) return false;
    const html = await response.text();
    return /<script[^>]+type="module"/.test(html) && running.some((src) => !html.includes(src));
  } catch {
    return false;
  }
}

/**
 * A part of a page that is loaded by itself (a slot, E-259) could not be loaded. If it is missing because a new
 * version was deployed, the page is loaded afresh once, as for a navigation (E-171); `true` then. Otherwise nothing
 * happens and the page shows without the part: offline, a second time within {@link RELOAD_GUARD_MS}, for any other
 * error, and when the file could not be fetched for another reason (a weak connection reads like a missing file).
 * Unlike a navigation, a part loads while somebody may be typing: the page is only replaced when the server really
 * has another version, and when the guard against a loop could be stored.
 */
export async function reloadForMissingPart(
  error: unknown,
  url = location.pathname + location.search,
  load: (url: string) => void = (target) => location.assign(target),
): Promise<boolean> {
  const now = Date.now();
  if (navigationFailure(error, url, navigator.onLine, readLastReload(), now).kind !== 'reload') return false;
  if (!(await newVersionDeployed())) return false;
  if (!rememberReload(now)) return false;
  load(url);
  return true;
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
