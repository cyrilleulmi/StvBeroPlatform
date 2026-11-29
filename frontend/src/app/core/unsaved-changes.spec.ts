import { TestBed } from '@angular/core/testing';
import { ConfirmDialog } from './confirm-dialog';
import { askToLeave } from './unsaved-changes';
import { TEXTS } from './texts';

function dialog() {
  const fixture = TestBed.createComponent(ConfirmDialog);
  fixture.detectChanges();
  const element: HTMLDialogElement = fixture.nativeElement.querySelector('dialog');
  // jsdom has no modal dialogs: open and close like the browser, `close` fires the close event
  element.showModal = () => element.setAttribute('open', '');
  element.close = () => {
    element.removeAttribute('open');
    element.dispatchEvent(new Event('close'));
  };
  const button = (testId: string) =>
    element.querySelector<HTMLButtonElement>(`[data-testid="${testId}"]`) ??
    [...element.querySelectorAll('button')].find((b) => b.textContent?.trim() === testId)!;
  return { fixture, component: fixture.componentInstance, element, button };
}

describe('askToLeave (E-153)', () => {
  it('leaves right away without unsaved changes', () => {
    expect(askToLeave(false, undefined)).toBe(true);
    expect(askToLeave(false, {} as ConfirmDialog)).toBe(true);
  });

  it('asks with the question of the page and leaves on «Verlassen»', async () => {
    const { fixture, component, element, button } = dialog();
    const answer = askToLeave(true, component) as Promise<boolean>;
    fixture.detectChanges();
    expect(element.hasAttribute('open')).toBe(true);
    expect(element.textContent).toContain(TEXTS.unsavedChanges.title);
    button('confirm-dialog-confirm').click();
    expect(await answer).toBe(true);
  });

  it('stays on «Abbrechen» or Escape', async () => {
    const { fixture, component, element, button } = dialog();
    const cancelled = askToLeave(true, component) as Promise<boolean>;
    fixture.detectChanges();
    button(TEXTS.common.cancel).click();
    expect(await cancelled).toBe(false);

    const escaped = askToLeave(true, component) as Promise<boolean>;
    fixture.detectChanges();
    element.close();
    expect(await escaped).toBe(false);
  });
});
