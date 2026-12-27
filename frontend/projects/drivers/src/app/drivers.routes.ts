import { Routes } from '@angular/router';
import { TEXTS } from '@stv/core/texts';

const page = TEXTS.pageTitles;
const title = page.of;

/** `/fahrten` (F-20). */
export const TRIPS_ROUTES: Routes = [
  {
    path: '',
    title: title(page.trips),
    loadComponent: () => import('./trips').then((m) => m.TripsPage),
  },
];

/** `/fahrerliste`, the tile «Fahrerliste»: on to the plan of the own team (DRV-24). */
export const DRIVER_PLAN_ENTRY_ROUTES: Routes = [
  {
    path: '',
    title: title(page.driverPlan),
    loadComponent: () => import('./driver-plan-entry').then((m) => m.DriverPlanEntry),
  },
];

/** `/teams/:teamId/fahrerliste` (DRV-14). */
export const DRIVER_PLAN_ROUTES: Routes = [
  {
    path: '',
    title: title(page.driverPlan),
    loadComponent: () => import('./driver-plan').then((m) => m.DriverPlanPage),
  },
];
