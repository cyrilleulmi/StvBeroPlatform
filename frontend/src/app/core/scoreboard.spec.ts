import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ResponseCounts, Scoreboard } from './scoreboard';

function setup(counts: ResponseCounts): ComponentFixture<Scoreboard> {
  const fixture = TestBed.createComponent(Scoreboard);
  fixture.componentRef.setInput('counts', counts);
  fixture.detectChanges();
  return fixture;
}

const cells = (fixture: ComponentFixture<Scoreboard>) =>
  Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('.score')).map((el) => ({
    key: el.getAttribute('data-counter'),
    number: el.querySelector('.score-number')?.textContent,
    label: el.querySelector('.score-label')?.textContent,
  }));

describe('Scoreboard', () => {
  it('shows number and word of the four counters in order', () => {
    const fixture = setup({ attending: 8, declined: 3, maybe: 1, pending: 2 });
    expect(cells(fixture)).toEqual([
      { key: 'attending', number: '8', label: ' dabei' },
      { key: 'declined', number: '3', label: ' nicht dabei' },
      { key: 'maybe', number: '1', label: ' vielleicht' },
      { key: 'pending', number: '2', label: ' offen' },
    ]);
  });

  it('keeps the text readable for screen readers as «8 dabei · 3 nicht dabei · …»', () => {
    const fixture = setup({ attending: 8, declined: 3, maybe: 1, pending: 2 });
    const text = (fixture.nativeElement as HTMLElement).textContent?.replace(/\s+/g, ' ').trim();
    expect(text).toBe('8 dabei · 3 nicht dabei · 1 vielleicht · 2 offen');
  });

  it('splits the label correctly for multi-digit and zero counts', () => {
    const fixture = setup({ attending: 12, declined: 0, maybe: 100, pending: 7 });
    expect(cells(fixture).map((c) => [c.number, c.label])).toEqual([
      ['12', ' dabei'],
      ['0', ' nicht dabei'],
      ['100', ' vielleicht'],
      ['7', ' offen'],
    ]);
  });

  it('renders a separator between the counters, but not after the last one', () => {
    const fixture = setup({ attending: 1, declined: 1, maybe: 1, pending: 1 });
    expect((fixture.nativeElement as HTMLElement).querySelectorAll('.separator')).toHaveLength(3);
  });

  it('updates when the counts change', () => {
    const fixture = setup({ attending: 1, declined: 0, maybe: 0, pending: 0 });
    fixture.componentRef.setInput('counts', { attending: 2, declined: 0, maybe: 0, pending: 0 });
    fixture.detectChanges();
    expect(cells(fixture)[0].number).toBe('2');
  });

  it('flips a changed number like a scoreboard card, but not on the first render (E-122)', async () => {
    const fixture = setup({ attending: 8, declined: 0, maybe: 0, pending: 0 });
    const host = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
    expect(host.querySelector('[data-flipping]')).toBeNull();

    fixture.componentRef.setInput('counts', { attending: 9, declined: 0, maybe: 0, pending: 0 });
    fixture.detectChanges();
    await Promise.resolve();
    fixture.detectChanges();
    const flip = host.querySelector('.score[data-counter="attending"] .flip');
    expect(flip?.getAttribute('data-flipping')).toBe('up');
    const flaps = Array.from(flip!.querySelectorAll('.flip-flap')).map((f) => f.getAttribute('data-value'));
    expect(flaps).toEqual(['8', '8', '9']);
    // The text keeps the number once, the flaps draw theirs with CSS
    expect(cells(fixture)[0].number).toBe('9');
    // The other counts did not change and do not move
    expect(host.querySelectorAll('[data-flipping]').length).toBe(1);
  });

  it('flips the other way when a number goes down (E-122)', async () => {
    const fixture = setup({ attending: 8, declined: 3, maybe: 0, pending: 0 });
    const host = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
    fixture.componentRef.setInput('counts', { attending: 9, declined: 2, maybe: 0, pending: 0 });
    fixture.detectChanges();
    await Promise.resolve();
    fixture.detectChanges();
    const direction = (key: string) =>
      host.querySelector(`.score[data-counter="${key}"] .flip`)?.getAttribute('data-flipping');
    expect(direction('attending')).toBe('up');
    expect(direction('declined')).toBe('down');
  });
});
