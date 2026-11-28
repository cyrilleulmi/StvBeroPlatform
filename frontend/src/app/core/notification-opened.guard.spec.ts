import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { notificationOpenedGuard } from './notification-opened.guard';
import { NotificationsService } from './notifications.service';

@Component({ template: '' })
class EventStub {}

async function open(url: string) {
  const markOpened = vi.fn().mockResolvedValue(undefined);
  TestBed.configureTestingModule({
    providers: [
      provideRouter([
        { path: 'termine/:eventId', canActivate: [notificationOpenedGuard], component: EventStub },
      ]),
      { provide: NotificationsService, useValue: { markOpened } },
    ],
  });
  const harness = await RouterTestingHarness.create();
  await harness.navigateByUrl(url);
  return { markOpened, url: TestBed.inject(Router).url };
}

describe('notificationOpenedGuard (E-139)', () => {
  it('marks the notification of an e-mail or push as read and removes the parameter', async () => {
    const { markOpened, url } = await open('/termine/e1?benachrichtigung=n1&freiwillig=aus');
    expect(markOpened).toHaveBeenCalledWith('n1');
    expect(url).toBe('/termine/e1?freiwillig=aus');
  });

  it('does nothing without the parameter', async () => {
    const { markOpened, url } = await open('/termine/e1');
    expect(markOpened).not.toHaveBeenCalled();
    expect(url).toBe('/termine/e1');
  });
});
