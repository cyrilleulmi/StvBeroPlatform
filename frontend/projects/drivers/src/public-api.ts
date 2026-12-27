// The one entry into the driver list for the rest of the app (docs/architecture.md, «Micro frontends»). Only
// `frontends/drivers.ts` loads it, with `import()`. Everything heavy stays behind an `import()` of its own.
export { DRIVER_PLAN_ENTRY_ROUTES, DRIVER_PLAN_ROUTES, TRIPS_ROUTES } from './app/drivers.routes';

/** What stands in the slots of other pages (`shared/slots.ts`). */
export const SLOTS = {
  driverList: () => import('./app/driver-list').then((m) => m.DriverListSection),
  timeline: () => import('./app/timeline').then((m) => m.TimelineSection),
  myDriving: () => import('./app/driving').then((m) => m.MyDrivingSection),
};
