// The one entry into «swiss unihockey» for the rest of the app (docs/architecture.md, «Micro frontends»). Only
// `frontends/swissunihockey.ts` loads it, with `import()`. Everything heavy stays behind an `import()` of its own.
export { ANALYSIS_ROUTES, ANALYSIS_START_ROUTES, LEAGUE_ROUTES, SWISS_UNIHOCKEY_ROUTES } from './app/swissunihockey.routes';

/** What stands in the slots of other pages (`shared/slots.ts`). */
export const SLOTS = {
  suConnection: () => import('./app/su-connection').then((m) => m.SuConnectionSection),
};
