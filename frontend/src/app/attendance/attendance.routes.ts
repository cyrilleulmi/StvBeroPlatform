import { Routes } from '@angular/router';
import { notificationOpenedGuard } from '../core/notification-opened.guard';
import { unsavedChangesGuard } from '../core/unsaved-changes';

const title = (page: string) => `${page} · STV Bero`;

/** Routes of the tile «Anwesenheit» under `/termine`, lazy loaded. */
export const ATTENDANCE_ROUTES: Routes = [
  {
    path: '',
    title: title('Termine'),
    loadComponent: () => import('./events').then((m) => m.Events),
  },
  {
    path: 'kalender',
    title: title('Kalender'),
    loadComponent: () => import('./calendar').then((m) => m.CalendarPage),
  },
  {
    path: 'neu',
    title: title('Termin erfassen'),
    loadComponent: () => import('./event-form').then((m) => m.EventForm),
  },
  {
    path: ':eventId',
    title: title('Termin'),
    canActivate: [notificationOpenedGuard],
    loadComponent: () => import('./event').then((m) => m.EventPage),
  },
  {
    path: ':eventId/aufgebot',
    title: title('Aufgebot'),
    loadComponent: () => import('./call-up').then((m) => m.CallUpPage),
    canDeactivate: [unsavedChangesGuard],
  },
  {
    path: ':eventId/praesenz',
    title: title('Präsenz erfassen'),
    loadComponent: () => import('./attendance-check').then((m) => m.AttendanceCheckPage),
    canDeactivate: [unsavedChangesGuard],
  },
  {
    path: ':eventId/bearbeiten',
    title: title('Termin bearbeiten'),
    loadComponent: () => import('./event-form').then((m) => m.EventForm),
  },
];

/** Series under `/serien` (TER-05, TER-07). */
export const SERIES_ROUTES: Routes = [
  {
    path: ':seriesId',
    title: title('Serie'),
    loadComponent: () => import('./series').then((m) => m.SeriesPage),
  },
  {
    path: ':seriesId/bearbeiten',
    title: title('Serie bearbeiten'),
    loadComponent: () => import('./event-form').then((m) => m.EventForm),
  },
];
