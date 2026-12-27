import type { Car, DriverList, PersonSummary } from '@stv/api/types';
import { declinedDrivers, seatNote, seatSummary } from './driver-list-model';

const person = (firstName: string): PersonSummary =>
  ({ id: firstName, firstName, lastName: 'Muster' }) as PersonSummary;

const car = (driver: string, seats: number, passengers: string[], declined = false): Car =>
  ({
    id: driver,
    driver: person(driver),
    seats,
    freeSeats: declined ? 0 : seats - passengers.length,
    passengers: passengers.map(person),
    declined,
  }) as Car;

const list = (cars: Car[], needSeat: string[] = []): DriverList =>
  ({ cars, needSeat: needSeat.map(person) }) as unknown as DriverList;

describe('seatSummary', () => {
  it('counts drivers, passengers and everyone without a seat (DRV-32)', () => {
    expect(seatSummary(list([car('Petra', 3, ['Anna'])], ['Jana']))).toEqual({
      places: 4,
      people: 3,
      missing: 0,
      state: 'enough',
    });
  });

  it('gives a declined car no places and does not count its driver (E-143)', () => {
    expect(seatSummary(list([car('Petra', 3, []), car('Sara', 3, ['Jana'], true)]))).toEqual({
      places: 4,
      people: 2,
      missing: 0,
      state: 'enough',
    });
    expect(seatSummary(list([car('Sara', 3, ['Jana', 'Lea'], true)])).state).toBe('short');
  });

  it('is empty without a list', () => {
    expect(seatSummary(null).state).toBe('none');
  });
});

describe('declinedDrivers', () => {
  it('names the drivers who are not coming (E-143)', () => {
    expect(declinedDrivers(list([car('Petra', 3, []), car('Sara', 3, [], true)]))).toBe(
      'Sara Muster',
    );
    expect(declinedDrivers(list([car('Petra', 3, [])]))).toBe('');
  });
});

describe('seatNote', () => {
  it('says nothing is missing on a home match day or one left out (DRV-30, DRV-35)', () => {
    const home = { ...list([], ['Jana', 'Lea']), noTrip: true } as DriverList;
    expect(seatSummary(home)).toEqual({ places: 0, people: 2, missing: 0, state: 'none' });
    expect(seatNote(home, seatSummary(home))).toBe('Heimspiel: niemand muss fahren.');
    const left = { ...list([], ['Jana']), ignored: true } as DriverList;
    expect(seatNote(left, seatSummary(left))).toBe('In der Fahrerliste der Saison ausgelassen.');
    const away = list([], ['Jana']);
    expect(seatNote(away, seatSummary(away))).toBe('Es fehlt 1 Platz.');
  });
});
