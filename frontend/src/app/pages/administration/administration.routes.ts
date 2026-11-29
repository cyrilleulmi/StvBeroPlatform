import { Routes } from '@angular/router';
import { TEXTS } from '../../core/texts';

const page = TEXTS.pageTitles;
const title = page.of;

/** Administration (admin), lazy loaded. Routes according to docs/ui/navigation.md. */
export const ADMINISTRATION_ROUTES: Routes = [
  {
    path: '',
    title: title(page.administration),
    loadComponent: () => import('./administration').then((m) => m.Administration),
  },
  {
    path: 'personen',
    title: title(page.people),
    loadComponent: () => import('./people').then((m) => m.People),
  },
  {
    path: 'personen/neu',
    title: title(page.createPerson),
    loadComponent: () => import('./person-form').then((m) => m.PersonForm),
  },
  {
    path: 'personen/:personId',
    title: title(page.editPerson),
    loadComponent: () => import('./person-form').then((m) => m.PersonForm),
  },
  {
    path: 'teams',
    title: title(page.allTeams),
    loadComponent: () => import('./teams-admin').then((m) => m.TeamsAdmin),
  },
  {
    path: 'teams/neu',
    title: title(page.newTeam),
    loadComponent: () => import('./team-wizard').then((m) => m.TeamWizard),
  },
  {
    path: 'teams/:teamId',
    title: title(page.manageTeam),
    loadComponent: () => import('./team-admin').then((m) => m.TeamAdmin),
  },
  {
    path: 'zuteilung',
    title: title(page.teamAssignment),
    loadComponent: () => import('./team-assignment').then((m) => m.TeamAssignment),
  },
  {
    path: 'saisons',
    title: title(page.seasons),
    loadComponent: () => import('./seasons').then((m) => m.Seasons),
  },
];
