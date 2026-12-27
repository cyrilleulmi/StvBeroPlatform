import '@angular/common/locales/global/de-CH';
import { bootstrapApplication } from '@angular/platform-browser';
import { App } from '../app';
import { frameConfig, frameRoutes } from '../frame';
import type { Frontend } from '../shared/frontend';

/**
 * Starts a frontend on its own: the same frame, sign-in and wiring as in the app, but only its own pages. What other
 * frontends would put into a slot stays empty, their pages are not found. For developing and testing; the app that is
 * deployed is the shell with all of them (docs/architecture.md, «Micro frontends»).
 */
export function startAlone(frontend: Frontend): void {
  const routes = frameRoutes([{ path: '', pathMatch: 'full', redirectTo: frontend.home }, ...frontend.routes]);
  bootstrapApplication(App, frameConfig(routes, frontend.providers)).catch((err) => console.error(err));
}
