import { ApplicationConfig } from '@angular/core';
import { routes } from './app.routes';
import { frameConfig } from './frame';
import { ACHIEVEMENTS } from './frontends/achievements';
import { DRIVERS } from './frontends/drivers';
import { SWISS_UNIHOCKEY } from './frontends/swissunihockey';

export const appConfig: ApplicationConfig = frameConfig(routes, [
  ...ACHIEVEMENTS.providers,
  ...DRIVERS.providers,
  ...SWISS_UNIHOCKEY.providers,
]);
