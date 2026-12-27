import { ApplicationConfig } from '@angular/core';
import { routes } from './app.routes';
import { frameConfig } from './frame';
import { ACHIEVEMENTS } from './frontends/achievements';
import { SWISS_UNIHOCKEY } from './frontends/swissunihockey';

export const appConfig: ApplicationConfig = frameConfig(routes, [...ACHIEVEMENTS.providers, ...SWISS_UNIHOCKEY.providers]);
