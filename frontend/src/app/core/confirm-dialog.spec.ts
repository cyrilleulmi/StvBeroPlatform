import { TestBed } from '@angular/core/testing';
import { ConfirmDialog } from './confirm-dialog';

describe('ConfirmDialog', () => {
  beforeAll(() => {
    // jsdom has no modal dialogs
    HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
      this.setAttribute('open', '');
    };
    HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
      this.removeAttribute('open');
      this.dispatchEvent(new Event('close'));
    };
  });

  it('runs the action once on a double click and stays open while it runs', async () => {
    const fixture = TestBed.createComponent(ConfirmDialog);
    fixture.detectChanges();
    let finish!: () => void;
    const action = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)));
    fixture.componentInstance.ask({ title: 'Sicher?', text: 'Wirklich?', confirm: 'Ja', action });
    fixture.detectChanges();
    const dialog: HTMLDialogElement = fixture.nativeElement.querySelector('dialog');
    const yes: HTMLButtonElement = fixture.nativeElement.querySelector('[data-testid="confirm-dialog-confirm"]');

    // Both clicks arrive before the button shows as disabled
    yes.click();
    yes.click();
    await Promise.resolve();
    expect(action).toHaveBeenCalledTimes(1);
    expect(dialog.open).toBe(true);

    finish();
    await fixture.whenStable();
    expect(dialog.open).toBe(false);
  });
});
