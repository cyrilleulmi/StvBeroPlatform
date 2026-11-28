import { inject } from '@angular/core';
import { CanActivateFn, RedirectCommand, Router } from '@angular/router';
import { NotificationsService } from './notifications.service';

/** Query parameter of the links in e-mails and pushes: the notification that was opened (E-139). */
export const OPENED_NOTIFICATION = 'benachrichtigung';

/**
 * An event opened from an e-mail or a push (`/termine/<id>?benachrichtigung=<id>`) marks its notification as read,
 * like a click in the list does (states.md, E-139). The parameter is removed from the address right away; the
 * page does not wait for the request, and a failure (e.g. someone else's notification) changes nothing.
 */
export const notificationOpenedGuard: CanActivateFn = (route, state) => {
  const id = route.queryParamMap.get(OPENED_NOTIFICATION);
  if (!id) return true;
  void inject(NotificationsService).markOpened(id);
  const router = inject(Router);
  const target = router.parseUrl(state.url);
  delete target.queryParams[OPENED_NOTIFICATION];
  return new RedirectCommand(target, { replaceUrl: true });
};
