import type { Frontend } from '../shared/frontend';
import { provideSlot } from '../shared/slot';
import { DRIVER_LIST, MY_DRIVING, TIMELINE } from '../shared/slots';

const load = () => import('@stv/drivers');

/** The driver list («Fahrerliste»): plan of the season, trips, and the sections on a match day. */
export const DRIVERS: Frontend = {
  home: '/fahrerliste',
  routes: [
    { path: 'fahrerliste', loadChildren: () => load().then((m) => m.DRIVER_PLAN_ENTRY_ROUTES) },
    { path: 'teams/:teamId/fahrerliste', loadChildren: () => load().then((m) => m.DRIVER_PLAN_ROUTES) },
    { path: 'fahrten', loadChildren: () => load().then((m) => m.TRIPS_ROUTES) },
  ],
  providers: [
    provideSlot(DRIVER_LIST, () => load().then((m) => m.SLOTS.driverList())),
    provideSlot(TIMELINE, () => load().then((m) => m.SLOTS.timeline())),
    provideSlot(MY_DRIVING, () => load().then((m) => m.SLOTS.myDriving())),
  ],
};
