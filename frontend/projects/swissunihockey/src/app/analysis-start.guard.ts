import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '@stv/core/auth.service';
import { analysisStart } from './su-team-choice';

/** `/teamanalyse`, the route of the tile: sends on to the analysis of the current team (SUH-17, E-198). */
export const analysisStartGuard: CanActivateFn = () =>
  inject(Router).createUrlTree(analysisStart(inject(AuthService).me()?.memberships ?? []));
