import type { DriverList, Route } from '@stv/api/types';
import { dateTime, name } from '@stv/core/format';
import { TEXTS } from '@stv/core/texts';

/** How many places the cars of a match day have for how many people, and whether some are missing (DRV-32). */
export interface SeatSummary {
  places: number;
  people: number;
  missing: number;
  state: 'none' | 'short' | 'enough';
}

/**
 * Places of all cars (drivers included) and the people who travel together: drivers, passengers and everyone
 * who still needs a seat; whoever travels on her own does not count (DRV-20, DRV-32). A car whose driver is not
 * coming offers no places, and she does not travel (E-143).
 */
export function seatSummary(d: DriverList | null | undefined): SeatSummary {
  if (!d) return { places: 0, people: 0, missing: 0, state: 'none' };
  const places = d.cars.reduce((sum, car) => sum + (car.declined ? 0 : car.seats + 1), 0);
  const people =
    d.cars.reduce((sum, car) => sum + (car.declined ? 0 : 1) + car.passengers.length, 0) +
    d.needSeat.length;
  // A home match day or one left out of the season plan needs no cars: nothing is missing (DRV-30, DRV-35)
  const quiet = d.noTrip || d.ignored;
  const missing = quiet ? 0 : Math.max(0, people - places);
  return {
    places,
    people,
    missing,
    state: people === 0 || quiet ? 'none' : missing > 0 ? 'short' : 'enough',
  };
}

/** Drivers who answered «nicht dabei» but still have a car entered, by name; empty without (E-143). */
export function declinedDrivers(d: DriverList | null | undefined): string {
  return (d?.cars ?? [])
    .filter((car) => car.declined)
    .map((car) => name(car.driver))
    .join(', ');
}

/** How the driving time came about, one sentence per line (DRV-22). */
export function routeInfoLines(r: Route): string[] {
  const s = TEXTS.driverList;
  const lines: string[] = [];
  lines.push(r.provider ? s.infoProvider(s.providers[r.provider]) : s.infoByHand);
  lines.push(r.departureTimeUsed ? s.infoDepartureUsed : s.infoDepartureNotUsed);
  lines.push(s.infoCalculatedAt(dateTime(r.calculatedAt)));
  if (r.durationManual) {
    lines.push(
      s.infoManual(
        r.durationChangedBy ? name(r.durationChangedBy) : '',
        r.durationChangedAt ? dateTime(r.durationChangedAt) : '',
        r.calculatedMinutes ?? null,
      ),
    );
  }
  return lines;
}

/** The line below the places: missing places, enough, or why none are needed (DRV-30, DRV-35). */
export function seatNote(d: DriverList, summary: SeatSummary): string {
  const s = TEXTS.driverList;
  if (d.noTrip) return s.seatNoTrip;
  if (d.ignored) return s.seatIgnored;
  return summary.missing > 0 ? s.seatMissing(summary.missing) : s.seatEnough;
}
