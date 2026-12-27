import type { Provider } from '@angular/core';
import type { Routes } from '@angular/router';

/** What a frontend brings into the app. The app and the frontend on its own (`frontends/alone.ts`) both take it from here. */
export interface Frontend {
  /** Its first page, where it opens on its own. */
  home: string;
  /** Its pages in the frame of the app, with the full path. */
  routes: Routes;
  /** The slots it fills and the ports it stands behind. */
  providers: Provider[];
}
