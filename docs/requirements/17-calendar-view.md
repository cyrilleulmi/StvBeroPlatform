# 17 · Calendar view

A month calendar in the app (E-93), next to the list of events. Not to be confused with the calendar subscription ([13](13-calendar.md)), which brings the events into the phone's own calendar.

Status legend: see [README](../../README.md#requirement-status).

| ID | Requirement | Status |
|---|---|---|
| KAL-01 | `/termine/kalender` («Kalender», link from `/termine`) shows a month grid Monday to Sunday with the events of the chosen teams, past and upcoming together, and below it (side by side from 1400px) the events of the chosen day with time, title, place, teams, variant and the own response. Today comes from the backend clock. Month and day are in the address (`?monat=2026-11&tag=2026-11-17`); without them the current month and today. On a phone the grid shows one dot per event in the colour of its variant, from 768px time and title. An event over several days (over midnight, a weekend) is on every day it touches; on its first day with the begin, on the following ones «bis 14:00» (on the last day) or «bis So 14:00»; its period names both days, «Fr 18:00 – So 14:00» (E-158). A practice with a pre-training begins with the pre-training (as in the calendar subscription, unless the person skips it, ANM-14), and the agenda names it («Vortraining 20:00 · Joggen», TER-31). | Decided (asked for), Assumption (layout) |
| KAL-02 | The teams shown can be chosen with the chips of the event list (TER-24, E-187): one chip per team in a row, `?teams=<id>,<id>`; at least one stays chosen. The default carries nothing in the address. «Liste» and «Kalender» hand the chosen teams over to each other. | Decided (chips as in the list, E-187), Assumption (hand-over) |
| KAL-03 | A player in several teams sees all her teams together by default (combined view). | Decided |
| KAL-04 | Coaches and admins can show any team of the season, one chip each (E-187; `?alle=ja` of earlier links still shows all teams). Everyone starts with all own teams, as the event list does; a coach also with the teams she plays in (E-157); an admin without a team starts with all teams. Players can choose only their own teams; other teams and «all» answer 403. | Decided (asked for), Assumption (admin without a team, start of a coach E-157) |
| KAL-05 | The own absences ([ABS](18-absences.md)) are marked in the grid (hatched days, part of the accessible name «…, abwesend») and named above the events of the chosen day («Du bist abwesend: Ferien · Skiferien»). | Assumption |

## API

`GET /api/events/calendar?from=&to=&team=…&all=` delivers the teams to choose from, the default teams, the teams shown, the events (`EventSummary`, as in the list) and the own absences of the period. A period has at most 42 days (six weeks of a month grid).
