import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import type { Notification } from '../api/types';
import { AuthService } from '../core/auth.service';
import { NotificationsService } from '../core/notifications.service';
import { Notifications } from './notifications';

function notification(id: string): Notification {
  return {
    id,
    type: 'EVENT_CANCELLED',
    eventId: null,
    text: `Text ${id}`,
    createdAt: '2026-11-16T05:00:00Z',
    read: false,
  } as Notification;
}

/** Access to the protected members the template uses. */
interface Page {
  list: () => Notification[];
  error: () => string | null;
  markAllRead: () => Promise<void>;
}

describe('Notifications «Alle als gelesen markieren» (review N11)', () => {
  it('keeps what was marked when a later request fails', async () => {
    const markRead = vi
      .fn()
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error('offline'));
    TestBed.configureTestingModule({
      providers: [
        {
          provide: NotificationsService,
          useValue: { all: async () => ['n1', 'n2', 'n3'].map(notification), markRead },
        },
        { provide: Router, useValue: { navigate: vi.fn() } },
        { provide: AuthService, useValue: { me: signal(null) } },
      ],
    });
    const fixture = TestBed.createComponent(Notifications);
    await fixture.componentInstance.ngOnInit();
    const page = fixture.componentInstance as unknown as Page;

    await page.markAllRead();

    expect(page.list().map((n) => n.read)).toEqual([true, false, false]);
    expect(page.error()).not.toBeNull();
    expect(markRead).toHaveBeenCalledTimes(2);
  });
});
