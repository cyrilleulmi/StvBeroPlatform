import { TestBed } from '@angular/core/testing';
import { ConfirmDialog } from './confirm-dialog';

describe('ConfirmDialog', () => {
  function open(destructive?: boolean): HTMLButtonElement {
    const fixture = TestBed.createComponent(ConfirmDialog);
    fixture.detectChanges();
    const dialog = fixture.nativeElement.querySelector('dialog') as HTMLDialogElement;
    dialog.showModal = () => dialog.setAttribute('open', '');
    fixture.componentInstance.ask({
      title: 'Löschen?',
      text: 'Das lässt sich nicht rückgängig machen.',
      confirm: 'Löschen',
      destructive,
      action: async () => undefined,
    });
    fixture.detectChanges();
    return fixture.nativeElement.querySelector(
      '[data-testid="confirm-dialog-confirm"]',
    ) as HTMLButtonElement;
  }

  it('shows the confirm button of a destructive confirmation in the destructive style (E-173)', () => {
    const button = open(true);
    expect(button.classList).toContain('button-destructive');
    expect(button.classList).not.toContain('button-primary');
  });

  it('keeps the primary style for every other confirmation', () => {
    const button = open();
    expect(button.classList).toContain('button-primary');
    expect(button.classList).not.toContain('button-destructive');
  });
});
