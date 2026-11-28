import { Routes } from '@angular/router';
import { notificationOpenedGuard } from '../core/notification-opened.guard';
import { unsavedChangesGuard } from '../core/unsaved-changes';
import { TEXTS } from '../core/texts';

const page = TEXTS.pageTitles;
const title = page.of;

/** Routes of the tile «Anwesenheit» under `/termine`, lazy loaded. */
export const ATTENDANCE_ROUTES: Routes = [
  {
    path: '',
    title: title(page.events),
    loadComponent: () => import('./events').then((m) => m.Events),
  },
  {
    path: 'kalender',
    title: title(page.calendar),
    loadComponent: () => import('./calendar').then((m) => m.CalendarPage),
  },
  {
    path: 'neu',
    title: title(page.createEvent),
    loadComponent: () => import('./event-form').then((m) => m.EventForm),
  },
  {
    path: ':eventId',
    title: title(page.event),
    canActivate: [notificationOpenedGuard],
    loadComponent: () => import('./event').then((m) => m.EventPage),
  },
  {
    path: ':eventId/aufgebot',
    title: title(page.callUp),
    loadComponent: () => import('./call-up').then((m) => m.CallUpPage),
    canDeactivate: [unsavedChangesGuard],
  },
  {
    path: ':eventId/praesenz',
    title: title(page.attendanceCheck),
    loadComponent: () => import('./attendance-check').then((m) => m.AttendanceCheckPage),
    canDeactivate: [unsavedChangesGuard],
  },
  {
    path: ':eventId/bearbeiten',
    title: title(page.editEvent),
    loadComponent: () => import('./event-form').then((m) => m.EventForm),
  },
];

/** Series under `/serien` (TER-05, TER-07). */
export const SERIES_ROUTES: Routes = [
  {
    path: ':seriesId',
    title: title(page.series),
    loadComponent: () => import('./series').then((m) => m.SeriesPage),
  },
  {
    path: ':seriesId/bearbeiten',
    title: title(page.editSeries),
    loadComponent: () => import('./event-form').then((m) => m.EventForm),
  },
];
