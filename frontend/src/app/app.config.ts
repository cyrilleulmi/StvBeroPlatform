import { ApplicationConfig } from '@angular/core';
import { routes } from './app.routes';
import { frameConfig } from './frame';
import { ACHIEVEMENTS } from './frontends/achievements';

export const appConfig: ApplicationConfig = frameConfig(routes, [...ACHIEVEMENTS.providers]);
