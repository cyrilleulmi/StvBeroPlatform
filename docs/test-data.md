# Test data (seed)

There are two data sets (E-85). The **test data set** is the fixed starting state for automated tests and the test agent: `POST /api/test/reset` restores exactly this state. The **club data set** is what a developer sees after starting the app: the real teams of the club with matches that follow the clock. This file describes the test data set first; the club data set is described under [Data sets](#data-sets).

The data is chosen so that the core cases become visible: shared practice of two teams, dual roles, lines, goalies, «Ohne Linie», all four response states, match day with call-up.

**Rules**

- IDs are fixed. Tests and the test agent may use them, e.g. for deep links.
- Whoever changes the seed updates this file in the same PR. Existing IDs and counter values only change for a good reason, because tests rely on them.
- Names are made up.

## Data sets

| | Test data set | Club data set |
|---|---|---|
| Loaded by | `POST /api/test/reset` (also `?dataset=TEST`), start in the `test` profile, start in `dev` with `STV_SIMULATION=true` | Start in the `dev` profile, `POST /api/test/reset?dataset=CLUB`, button «Vereinsdaten laden» on `/dev-login` |
| Clock | Fixed: Monday, 16.11.2026, 06:00 | Runs: the real time |
| swiss unihockey | [Simulator](#simulated-swiss-unihockey-data) | [Mock](#mocked-swiss-unihockey), no requests. With `STV_SU_LIVE=true` the real interface `wc.swissunihockey.ch`, in `dev` cached for one hour in `.local/su-cache` |
| Routing | [Simulator](#simulated-routing) | Real: Google Maps with a key, otherwise OpenStreetMap (DRV-15) |
| Content | Three invented teams, 17 people, everything below | Ten real teams, 106 invented people, see [Club data set](#club-data-set) |
| Used by | All automated tests, the test agent | Trying things out by hand |

`GET /api/test/dataset` says which one is loaded (`dataset`), whether the outside world is simulated (`simulated`), where the matches come from (`swissUnihockey`: `SIMULATOR`, `MOCK` or `LIVE`, also on `/dev-login`), whether the club data is still loading (`loading`) and which service calculates routes (`routing`). The E2E tests reset to the test data set, so after a test run the running app holds the test data set until someone loads the club data again.

## Clock

| | |
|---|---|
| Default "now" after reset | **Monday, 16.11.2026, 06:00** (Europe/Zurich) |
| Time zone | Europe/Zurich |
| Default response deadline | 24 hours before start (assumption for O-11) |
| Reminder | 12 hours before the response deadline (assumption) |

## ID scheme

All IDs are UUIDs. The first digit shows the type, the last two the number.

| Type | Pattern |
|---|---|
| Team | `10000000-0000-4000-8000-0000000000NN` |
| Person | `20000000-0000-4000-8000-0000000000NN` |
| Group (line, goalies) | `30000000-0000-4000-8000-0000000000NN` |
| Event | `40000000-0000-4000-8000-0000000000NN` |
| Match | `50000000-0000-4000-8000-0000000000NN` |
| Season | `60000000-0000-4000-8000-0000000000NN` |
| Series | `70000000-0000-4000-8000-0000000000NN` |
| Account | `80000000-0000-4000-8000-0000000000NN` (same number as the person) |
| Notification | `90000000-0000-4000-8000-0000000000NN` |
| Push device | `a0000000-0000-4000-8000-0000000000NN` |
| Car (driver list) | `b0000000-0000-4000-8000-0000000000NN` |
| Link to swiss unihockey | `c0000000-0000-4000-8000-0000000000NN` (number of the team) |

## Seed contents

The seed grows with the features. What is in the seed today:

| Feature | Content |
|---|---|
| F-00 | Seasons, all people with account and key, clock at the default "now". E-mail of every person: `<loginKey>@example.ch` |
| LGN | **Sara** (08) and **Zoe** (14) have never signed in (LGN-10): their coaches see «Noch nie angemeldet». Everyone else signed in first on 01.11.2026 20:00. Signing in (also `POST /api/test/login`) notes the login. The e-mails with a login code are kept in memory and emptied by the reset. In the club data set nobody has signed in yet |
| F-01 | Teams 01–03 (season 2026/27), Team 01 also in season 2025/26, team memberships with team role as in the table "People", still **without lines** (all players «ohne Linie»). Vera: player in Team 1, only season 2025/26. Alex is in no team. The team name applies per season: if Team 1 is renamed, 2025/26 still shows «Team 1» (SAI-02, follow-up fix #21) |
| F-02 | Groups 01–08 and line assignments as in the tables "Groups" and "People". Kim has no line. In addition group 09: goalies of Team 1 in season 2025/26 (empty, Vera has no line there) |
| F-03 | Series 01–03 with all their events within the validity period (including past ones), exception «Weihnachtsferien» for series 01, events 01–08 as in the table "Events with fixed IDs". Event 03 cancelled («Halle besetzt»). Match days 04 and 05 with venue, Google Maps link and meeting point, still without matches and call-up. Response deadline 24 hours everywhere |
| F-04 | Responses to events 01, 02, 04 and 05 as in the tables below (event 02: Anna «dabei»), all entered on 15.11.2026 20:00 by the person themselves, none late. Other events without responses |
| F-05 | Matches 01–03 and the call-ups of events 04 (draft) and 05 (published on 15.11.2026 21:00) as in the tables below. Matches 01 and 02 come from swiss unihockey (SU match ID `5000001` and `5000002`), match 03 was entered manually. No results yet |
| F-06 | Notifications 01–18 as in the table "Notifications" below. No reminders yet |
| F-07 | No new records. Team 1 is linked with team ID `900001`; after reset the simulator delivers exactly matches 01 and 02 (see [Simulated swiss unihockey data](#simulated-swiss-unihockey-data)) |
| F-14 | Events 09 and 10 get fixed IDs (series 02, Thu 12.11. and Thu 05.11.2026) and have the switch «Präsenz erfassen» on; all other events and all series have it off. Responses to 09 and 10 as in the tables below, given two days before the event. Attendance of event 10 recorded by Petra on Thu 05.11.2026 21:00; event 09 has nothing recorded |
| F-15 | Every team membership has a day of joining: the start of its season, except Kim in Team 1 (2026/27): **01.10.2026**. Responses to event 07 as below (given 08.11.2026 20:00); Anna's «nicht dabei» is a **late cancellation** (changed 10.11.2026 17:00, after the response deadline). Expected statistics in scenarios S44–S47 |
| F-16 | No new records. Every team has the default minimums for warnings (1 goalie, 10 field players for match days, 6 for practices, 3 per line). **Event 02** is the upcoming practice of Team 1 where no goalie responded «dabei» (only Anna responded). Expected warnings in scenarios S48–S51 |
| F-17 | League data of Team 1 as loaded by the daily sync on **Mon 16.11.2026 04:30**: «Herren Kleinfeld 3. Liga», «Gruppe 12», table with eight teams and ten matches (see [League of Team 1](#league-of-team-1)). The simulator delivers the same league after the reset. Teams 2 and 3 are not linked and have no league data |
| F-18 | Anna has a calendar address with the fixed token `seed-anna-calendar-000000000000000000000005` (created 15.11.2026 20:00), so her feed is `/api/calendar/seed-anna-calendar-000000000000000000000005.ics` (through the frontend: `http://localhost:4200/api/calendar/…`). Everybody else gets a random address on the first visit of «Profil». Expected feed in scenario S56 |
| F-19 | **Kim** switched e-mails off (`notification_preference`); everybody else has e-mails on by default, to `<loginKey>@example.ch`. **Lea** has push on one phone: device `a0000000-0000-4000-8000-000000000001`, «Chrome auf Android», endpoint `https://push.example.test/seed-lea-phone`, registered 15.11.2026 20:00. Nobody else has a push device. The seed notifications 01–18 have no e-mails or pushes. Scenarios S57–S59 |
| F-20 | Driver list of match day 04 (see [Event 04](#event-04-match-day-sun-22112026-team-1)): car 01 of Petra with 3 seats, full with Anna, Lea, Mia; car 02 of Sara with 3 seats, empty. Jana («dabei») has no seat. No route is stored: it is calculated by the [routing simulator](#simulated-routing) on the first view. Match day 05 has no cars |
| E-92 | The history of the driver plan (DRV-26) starts with one entry «Eingetragen: <Name> fährt am Spieltag So 22.11.» per seed car of match day 04 (Petra Keller and Sara Brun, by the driver, 15.11.2026 20:00 like the responses); the club data set has one such entry per car. No swaps and no other trips in the seed. |
| E-93 | **Sara** is on holiday Mon 14.12.–Sun 20.12.2026 (absence `d0000000-0000-4000-8000-000000000001`, «Ferien», note «Skiferien», entered 15.11.2026 20:00). Her practices Tue 15.12. (series 01) and Thu 17.12. (series 02) are «nicht dabei» with the comment «Abwesend: Ferien · Skiferien», set by the absence. Nobody else has an absence. Scenarios S64–S67 |
| E-114 | Event 06 «Teamessen» is **pinned** to the start page (TER-26), by Petra on 15.11.2026 20:00 (`event.pinned_at`, `pinned_by`; loaded by `SeedPins` after the seed). Nothing else is pinned. The club data set has a pinned «Teamessen» of «Damen KF 1. Liga» (see [Club data set](#club-data-set)). Scenarios S39, S40 |
| F-12 | No new records. Coach rights follow from the existing team roles: Petra, Marc and Ruth are coaches and manage all teams; Anna and the other players keep their rights (scenarios S37, S38) |
| ERR | Achievements are **switched off** after a reset, like in a club whose admin switched them off before they were used (they are on by default, ERR-01, E-248), so that the tests of everything else see none of them; no team is a junior team, nothing is awarded, no vote exists. A test switches them on as `alex` (`PUT /api/achievements/settings/enabled`): then «today» (16.11.2026) is the day from which things count (ERR-06). Useful afterwards: Anna has answered practice 02 and match day 04, so answering practice 01 makes her week 16.–22.11. on time (level 1 on Mon 23.11.); match day 04 ends Sun 22.11. 13:00 with Anna, Lea, Sara, Jana and Petra «dabei» (vote open until Wed 25.11. 13:00) and the cars of Petra and Sara; match 03 of match day 05 can get a result from Sat 28.11. 14:00 on. |

Series events without a fixed ID have the ID `UUID.nameUUIDFromBytes("termin-<Serie>-<Datum>")`, e.g. for series 02 on 26.11.2026 `termin-2-2026-11-26`. They are called «Training», location as in the series.

In the `dev` profile the seed is loaded when the backend starts. Every restart (including live reload) resets the data.

The prefix `termin-` stays, so that these IDs did not change with the English schema (F-10). All other seed IDs are unchanged as well.

A local database created before F-10 must be reset once with `scripts/db-start.sh reset`, then start the backend again. The Flyway migrations were rewritten with English table and column names instead of adding rename migrations, because there is no production data (issue #49, E-74).

## Seasons

| No. | Season | Period | Status |
|---|---|---|---|
| 01 | 2025/26 | 01.07.2025–30.06.2026 | archive |
| 02 | 2026/27 | 01.07.2026–30.06.2027 | **current** |

## Teams (season 2026/27)

| No. | Team | swiss unihockey |
|---|---|---|
| 01 | Team 1 | linked in 2026/27 with team ID `900001` «Herren KF 3. Liga» (simulated), link `c0000000-0000-4000-8000-000000000001`, last synced 16.11.2026 04:30 |
| 02 | Team 2 | not linked |
| 03 | Team 3 | not linked |

Every team has the default match day settings (TML-02, TML-03, AUF-32): a match takes 50 minutes, arrival 70 minutes before the first match, no usual meeting point.

Every team has the four standard event variants (VAR-01) with their defaults, with one exception: in the test data set the match day variants of all three teams make a **call-up** (VAR-11), so that the call-up can be tested; a team created during a test does not. The automatic departure is on (TML-09): match day 04 keeps its meeting time 08:00 because it was entered by hand. IDs of the standard variants are derived from team and kind (`md5(<team id> || <kind>)` as UUID). Everyone can drive and has 5 places (DRV-18). There are no special line-ups, nobody travels on her own, and no team is invited without obligation; tests create these.

## Groups

| No. | Team | Group | Order |
|---|---|---|---|
| 01 | Team 1 | Linie 1 | 1 |
| 02 | Team 1 | Linie 2 | 2 |
| 03 | Team 1 | Goalies | – |
| 04 | Team 2 | Linie 1 | 1 |
| 05 | Team 2 | Linie 2 | 2 |
| 06 | Team 2 | Goalies | – |
| 07 | Team 3 | Linie 1 | 1 |
| 08 | Team 3 | Goalies (empty) | – |
| 09 | Team 1, season 2025/26 | Goalies (empty, archive) | – |

## People

The **key** is used for `/dev-login` and `POST /api/test/login`. «Oft gebraucht» on `/dev-login` pins, by role (E-112): Alex (admin), Marc (coach, the first by name who only coaches), Ella (the first player of Marc's team), Petra (coach and player) and Vera (no team this season).

Gender and year of birth (PTF-15): Alex has neither; Marc is a man; everyone else is a woman. The year of birth is 1985 plus the number (Petra 1987, Marc 1988, … Vera 2002). In the club data set the players have the gender of their team, adults are born 1988 to 2004 and juniors two years per team (Junioren A 2006/07 down to Junioren E 2014/15).

| No. | Key | Name | Team 1 | Team 2 | Team 3 | Admin |
|---|---|---|---|---|---|---|
| 01 | `alex` | Alex Admin | – | – | – | ✓ |
| 02 | `petra` | Petra Keller | **Coach** | Player · Linie 1 | – | – |
| 03 | `marc` | Marc Huber | – | **Coach** | – | – |
| 04 | `ruth` | Ruth Meier | – | – | **Coach** | – |
| 05 | `anna` | Anna Muster | Player · Linie 1 | – | – | – |
| 06 | `lea` | Lea Graf | Player · Linie 1 | Player · Linie 2 | – | – |
| 07 | `mia` | Mia Frei | Player · Linie 1 | – | – | – |
| 08 | `sara` | Sara Brun | Player · Linie 2 | – | – | – |
| 09 | `nina` | Nina Roth | Player · Linie 2 | – | – | – |
| 10 | `jana` | Jana Wyss | Player · Goalies | – | – | – |
| 11 | `kim` | Kim Baumann | Player · no line | – | – | – |
| 12 | `eva` | Eva Steiner | – | Player · Linie 1 | – | – |
| 13 | `lara` | Lara Suter | – | Player · Linie 1 | – | – |
| 14 | `zoe` | Zoe Kaufmann | – | Player · Linie 2 | – | – |
| 15 | `ella` | Ella Fischer | – | Player · Goalies | – | – |
| 16 | `tina` | Tina Bucher | – | – | Player · Linie 1 | – |
| 17 | `vera` | Vera Studer | only season 2025/26: player | – | – | – |

Special cases:

- **Petra** has a dual role: coach in Team 1, player in Team 2.
- **Lea** is a player in two teams, with a different line in each.
- **Kim** is not assigned to any line.
- **Vera** exists only in the archive.
- **Kim** joined Team 1 on 01.10.2026 (F-15); all other memberships count from the start of their season.

## Series

The three series end on a fixed day (TER-23), so the app creates no further events for them (TER-22).

| No. | Series | Teams | Period | Exception |
|---|---|---|---|---|
| 01 | «Training» Tue 18:30–20:00, Sporthalle Nord | Team 1 + Team 2 | 18.08.2026–27.04.2027 | «Weihnachtsferien» 21.12.2026–03.01.2027 |
| 02 | «Training» Thu 19:00–20:30, Sporthalle Nord | Team 1 | 20.08.2026–29.04.2027 | – |
| 03 | «Training» Wed 18:00–19:30, Turnhalle Dorf | Team 3 | 19.08.2026–28.04.2027 | – |

## Events with fixed IDs

The series generate further events. These ones have fixed IDs and defined responses.

| No. | Event | Teams | Special |
|---|---|---|---|
| 01 | Practice Tue 17.11.2026 18:30 (series 01) | Team 1 + Team 2 | **Main example**, all response states |
| 02 | Practice Thu 19.11.2026 19:00 (series 02) | Team 1 | Only Anna has responded |
| 03 | Practice Tue 24.11.2026 18:30 (series 01) | Team 1 + Team 2 | **cancelled** («Halle besetzt») |
| 04 | Match day Sun 22.11.2026 09:30–13:00 | Team 1 | From swiss unihockey, 2 matches, call-up in **draft** |
| 05 | Match day Sat 28.11.2026 14:00–16:00 | Team 2 | Entered manually, 1 match, call-up **published** |
| 06 | Other event Fri 11.12.2026 19:00–22:00 «Teamessen» | Team 1 + 2 + 3 | Nobody has responded, no location; **pinned** to the start page by Petra on 15.11.2026 20:00 (TER-26) |
| 07 | Practice Tue 10.11.2026 18:30 (series 01) | Team 1 + Team 2 | Past, Anna cancelled late (F-15) |
| 08 | Practice Tue 12.05.2026 18:30–20:00 | Team 1 (season 2025/26) | Archive, with Vera |
| 09 | Practice Thu 12.11.2026 19:00 (series 02) | Team 1 | Past, **attendance check on**, nothing recorded |
| 10 | Practice Thu 05.11.2026 19:00 (series 02) | Team 1 | Past, **attendance check on**, recorded by Petra |

The start of a match day is the start time of the first match (assumption F-03).

### Event 01: Practice Tue 17.11.2026, Team 1 + Team 2

Responses:

| Person | Response | Comment |
|---|---|---|
| Anna | «dabei» | |
| Lea | «dabei» | |
| Mia | «nicht dabei» | «Krank» |
| Sara | «dabei» | |
| Nina | «offen» | |
| Jana | «dabei» | |
| Kim | «dabei» | |
| Petra | «dabei» | |
| Eva | «vielleicht» | «Komme evtl. später» |
| Lara | «dabei» | |
| Zoe | «nicht dabei» | |
| Ella | «offen» | |
| Marc | «nicht dabei» | «Ferien» |

**Expected overview** (this is the most important check of the app; UI text in German):

```
Training Di 17.11. 18:30 · Team 1 + Team 2     7 dabei · 2 nicht dabei · 1 vielleicht · 2 offen

Team 1                                         5 dabei · 1 nicht dabei · 0 vielleicht · 1 offen
  Linie 1      Anna ✓   Lea ✓   Mia ✗
  Linie 2      Sara ✓   Nina ?
  Goalies      Jana ✓
  Ohne Linie   Kim ✓
Team 2                                         3 dabei · 1 nicht dabei · 1 vielleicht · 1 offen
  Linie 1      Petra ✓  Eva ~   Lara ✓
  Linie 2      Lea ✓    Zoe ✗
  Goalies      Ella ?

Coaches        Petra ✓ (Team 1)   Marc ✗ (Team 2)
```

- Total: 12 different players. Lea counts in both teams, once in the overall total ([ANM-32](requirements/04-responses.md)).
- Petra appears in the coach block (Team 1) and as a player in Team 2, with the same response ([ANM-30, ANM-31](requirements/04-responses.md)).
- Coaches do not count as players ([PTF-07](requirements/01-people-teams-roles.md)).
- Within a group, people are sorted by last name.

### Event 04: Match day Sun 22.11.2026, Team 1

| | |
|---|---|
| Source | swiss unihockey (simulated) |
| Venue | Sporthalle Seefeld, Musterdorf, with Google Maps link |
| Meeting point | 08:00, Parkplatz Sporthalle Nord |
| Notes | «Weisse Trikots mitnehmen» |
| Match 01 | 09:30 · Team 1 – UHC Musterdorf (home), SU match ID `5000001` |
| Match 02 | 11:45 · Unihockey Beispielstadt – Team 1 (away), SU match ID `5000002` |

Responses: Anna «dabei», Lea «dabei», Mia «vielleicht» («Muss evtl. arbeiten»), Sara «dabei», Nina «offen», Jana «dabei», Kim «nicht dabei», Petra (coach) «dabei».

Call-up in draft: Anna, Lea, Mia, Sara, Jana. Players see «noch kein Aufgebot».

**Expected call-up screen** (`/termine/40000000-0000-4000-8000-000000000004/aufgebot` as `petra`):

```
Entwurf · 5 aufgeboten
Linie 1      ☑ Mia ~ «Muss evtl. arbeiten»   ☑ Lea ✓   ☑ Anna ✓
Linie 2      ☑ Sara ✓   ☐ Nina ?
Goalies      ☑ Jana ✓
Ohne Linie   ☐ Kim ✗
```

Petra (coach) is not in the selection (AUF-28).

**Driver list (F-20):**

| Car | Driver | Seats | Passengers |
|---|---|---|---|
| 01 `b0000000-0000-4000-8000-000000000001` | Petra Keller | 3 | Mia, Lea, Anna (full) |
| 02 `b0000000-0000-4000-8000-000000000002` | Sara Brun | 3 | – (3 free) |

Route «Parkplatz Sporthalle Nord → Sporthalle Seefeld»: 23.4 km, about 26 minutes (simulator); credit 46.8 km per car. «Ohne Platz» (call-up in draft, so the players with «dabei»): Jana. Mia («vielleicht») sits in Petra's car anyway.

```
Strecke    Parkplatz Sporthalle Nord → Sporthalle Seefeld · 23.4 km · etwa 26 Min. Fahrzeit
Autos      Sara Brun     3 von 3 Plätzen frei · Gutschrift 46.8 km
           Petra Keller  voll · Gutschrift 46.8 km   Mia Frei, Lea Graf, Anna Muster
Ohne Platz Jana Wyss
```

«Fahrten» (`/fahrten`) as `petra`: Sara Brun 1 · 46.8 km, Petra Keller 1 · 46.8 km. As `anna`: 0 Fahrten · 0.0 km.

### Event 05: Match day Sat 28.11.2026, Team 2

| | |
|---|---|
| Source | entered manually |
| Venue | Turnhalle Weid, Beispielstadt, with Google Maps link |
| Meeting point | 12:30, Sporthalle Nord |
| Match 03 | 14:00 · Team 2 – UH Testingen (home) |

Responses: Petra «dabei», Lea «dabei», Eva «dabei», Lara «dabei», Zoe «nicht dabei», Ella «dabei», Marc (coach) «dabei».

Call-up published on Sat 15.11.2026 21:00: Petra, Eva, Lara, Ella. Lea is «nicht aufgeboten».

### Event 09: Practice Thu 12.11.2026, Team 1, attendance check without record

Responses (10.11.2026 20:00): Anna «dabei», Lea «dabei», Mia «nicht dabei» («Krank»), Sara «dabei», Nina «vielleicht» («Knie schmerzt»), Jana «dabei», Kim «offen».

**Expected attendance screen** (`/termine/40000000-0000-4000-8000-000000000009/praesenz` as `petra`), preselection from the responses:

```
Noch keine Präsenz erfasst.
Linie 1      Mia ✗ «Krank» → abwesend   Lea ✓ → anwesend   Anna ✓ → anwesend
Linie 2      Sara ✓ → anwesend   Nina ~ «Knie schmerzt» → abwesend
Goalies      Jana ✓ → anwesend
Ohne Linie   Kim ? → abwesend
4 anwesend · 3 abwesend · 0 entschuldigt
```

Petra (coach) is not in the list (PRS-05).

### Event 10: Practice Thu 05.11.2026, Team 1, attendance recorded

Responses (03.11.2026 20:00): Anna, Lea, Sara, Nina, Jana «dabei», Mia «nicht dabei» («Ferien»), Kim «offen».

Attendance recorded by Petra on Thu 05.11.2026 21:00: Anna, Lea, Nina, Jana «anwesend», Mia «entschuldigt», Sara «abwesend» (responded «dabei»), Kim «abwesend». Summary «4 anwesend · 2 abwesend · 1 entschuldigt». Sara sees «Deine Präsenz: abwesend», Anna «anwesend», nobody sees the values of others.

### Event 07: Practice Tue 10.11.2026, Team 1 + Team 2, for the statistics (F-15)

Responses (08.11.2026 20:00): Lea «dabei», Mia «dabei», Eva «vielleicht» («Komme später»). Anna «nicht dabei» («Krank») on 10.11.2026 17:00, after the response deadline: late cancellation, Petra sees «kurzfristig abgemeldet». All others «offen». No attendance check.

### Expected statistics (F-15)

Default "now" Mon 16.11.2026 06:00. Team 1 in season 2026/27 has **26 past events**: 13 Tuesdays of series 01 (18.08.–10.11.) and 13 Thursdays of series 02 (20.08.–12.11.), no past match day. Only event 10 has recorded attendance with the check on.

`/statistik?team=<Team 1>` as `petra` (columns: Termine · dabei · nicht dabei · vielleicht · offen · Zusagequote · kurzfristig abgemeldet · anwesend · abwesend · entschuldigt · Präsenzquote):

```
26 Termine im Zeitraum. Die Präsenzquote beruht auf 1 Termin mit erfasster Präsenz.
Linie 1      Mia Frei     26  1  2  0  23   4 %  0  0  0  1    0 %
             Lea Graf     26  3  0  0  23  12 %  0  1  0  0  100 %
             Anna Muster  26  2  1  0  23   8 %  1  1  0  0  100 %
Linie 2      Sara Brun    26  2  0  0  24   8 %  0  0  1  0    0 %
             Nina Roth    26  1  0  1  24   4 %  0  1  0  0  100 %
Goalies      Jana Wyss    26  2  0  0  24   8 %  0  1  0  0  100 %
Ohne Linie   Kim Baumann  13  0  0  0  13   0 %  0  0  1  0    0 %
Teamschnitt             24.1 1.6 0.4 0.1 22.0 6 % 0.1 0.6 0.3 0.1 57 %
```

Petra (coach) is not listed. Kim counts only from 01.10.2026 (13 events).

## Notifications

Texts as in production. `GET /api/test/notifications` returns them too; newly created ones have IDs that do not start with `90000000`.

| No. | Kind | Event | Recipients | Created | Read |
|---|---|---|---|---|---|
| 01–12 | `EVENT_CANCELLED` «Training Di 24.11. ist abgesagt: Halle besetzt» | 03 | Marc, Anna, Lea, Mia, Sara, Nina, Jana, Kim, Eva, Lara, Zoe, Ella (in this order; all members of Team 1 and 2 except Petra, who cancelled) | Sat 14.11.2026 10:00 | only Mia (no. 04) |
| 13–18 | `CALL_UP_PUBLISHED` «Das Aufgebot für Spieltag Sa 28.11. ist da: Du bist (nicht) aufgeboten.» | 05 | Petra, Lea (not called up), Eva, Lara, Zoe (not called up), Ella | Sun 15.11.2026 21:00 | only Petra (no. 13) |

Unread after reset: Lea, Eva, Lara, Zoe, Ella 2 each; Marc, Anna, Sara, Nina, Jana, Kim 1 each; Petra, Mia, Alex, Ruth, Tina 0.

## Simulated swiss unihockey data

In the `dev`/`test` profiles the app does not talk to swiss unihockey but to a simulator (F-07). After reset it delivers exactly match 01 and match 02 of event 04 for team ID `900001`, and no matches for all other team IDs, except the seven other teams of the group of Team 1 (see [The whole group](#the-whole-group)). A sync directly after the reset therefore changes nothing («2 unverändert»). With `PUT /api/test/swiss-unihockey/matches` other data or an outage (`"unavailable": true`) can be set; `POST /api/test/reset` resets the simulator.

| SU match ID | Start time | Home team | Away team | Hall | Location |
|---|---|---|---|---|---|
| `5000001` | Sun 22.11.2026 09:30 | Team 1 | UHC Musterdorf | Sporthalle Seefeld | Musterdorf |
| `5000002` | Sun 22.11.2026 11:45 | Unihockey Beispielstadt | Team 1 | Sporthalle Seefeld | Musterdorf |

Both with Google Maps link `https://www.google.com/maps/search/?api=1&query=Sporthalle+Seefeld+Musterdorf`, without result. The simulator calls the own team «Team 1» as in the app; at swiss unihockey it has a different name, and the sync recognizes it because it appears in every match (assumption F-07).

Match days newly created by the sync are called «Spieltag», have the venue from swiss unihockey, start with the first start time and end 75 minutes after the last one.

### Teams of the club

The link dialog asks the simulator for the teams of the club (SUH-02). After reset it lists:

| Team ID | Name | Linked with |
|---|---|---|
| `900001` | Herren KF 3. Liga | Team 1 |
| `900002` | Damen KF 2. Liga | – |
| `900003` | Junioren B | – |

`PUT /api/test/swiss-unihockey/club` sets other teams (`teams`) or an outage of the list (`"unavailable": true`); the matches of a team ID are set with `PUT /api/test/swiss-unihockey/matches`.

### League of Team 1

The league page (F-17) shows the cached data; the seed holds it as loaded on Mon 16.11.2026 04:30 (`loadedAt`), the simulator delivers the same for team ID `900001` (`league` in `PUT /api/test/swiss-unihockey/matches`). The simulator keeps the matches of the league view apart from the matches of the sync, so that a sync after the reset still changes nothing; the real client uses the same match list for both.

League «Herren Kleinfeld 3. Liga», group «Gruppe 12» (2 points per win, 1 per draw):

| Rank | Team | SU team ID | Matches | Wins | Draws | Losses | Goals | Points |
|---|---|---|---|---|---|---|---|---|
| 1 | UHC Musterdorf | `900011` | 6 | 5 | 1 | 0 | 38:17 | 11 |
| 2 | **Team 1** (own team) | `900001` | 6 | 4 | 1 | 1 | 31:22 | 9 |
| 3 | Unihockey Beispielstadt | `900012` | 6 | 4 | 0 | 2 | 29:24 | 8 |
| 4 | Floorball Seetal | `900013` | 6 | 3 | 1 | 2 | 27:25 | 7 |
| 5 | UHC Waldberg | `900014` | 6 | 2 | 1 | 3 | 22:25 | 5 |
| 6 | Unihockey Bergdorf | `900015` | 6 | 2 | 0 | 4 | 21:30 | 4 |
| 7 | STV Hügelwil | `900016` | 6 | 0 | 2 | 4 | 15:27 | 2 |
| 8 | UH Talmatt | `900017` | 6 | 0 | 2 | 4 | 14:27 | 2 |

Matches of Team 1 in the league view:

| SU match ID | Start time | Home team | Away team | Hall, place | Result |
|---|---|---|---|---|---|
| `5000011` | Sat 19.09.2026 14:00 | Team 1 | STV Hügelwil | Sporthalle Nord, Beromünster | 7:2 |
| `5000012` | Sun 04.10.2026 10:00 | UH Talmatt | Team 1 | Turnhalle Talmatt, Talmatt | 3:6 |
| `5000013` | Sat 17.10.2026 15:30 | Team 1 | Floorball Seetal | Sporthalle Nord, Beromünster | 4:4 |
| `5000014` | Sun 25.10.2026 11:00 | UHC Waldberg | Team 1 | Mehrzweckhalle Waldberg, Waldberg | 2:5 |
| `5000015` | Sat 07.11.2026 13:00 | UHC Musterdorf | Team 1 | Sporthalle Seefeld, Musterdorf | 6:3 |
| `5000016` | Sun 15.11.2026 10:30 | Team 1 | Unihockey Bergdorf | Sporthalle Nord, Beromünster | 6:5 |
| `5000001` | Sun 22.11.2026 09:30 | Team 1 | UHC Musterdorf | Sporthalle Seefeld, Musterdorf | – (match 01, event 04) |
| `5000002` | Sun 22.11.2026 11:45 | Unihockey Beispielstadt | Team 1 | Sporthalle Seefeld, Musterdorf | – (match 02, event 04) |
| `5000017` | Sat 12.12.2026 14:00 | Team 1 | UH Talmatt | Sporthalle Nord, Beromünster | – |
| `5000018` | Sun 10.01.2027 10:00 | Floorball Seetal | Team 1 | Seehalle, Seetal | – |

So after the reset «Kommende Spiele» shows 01, 02 (both link to event 04), 17 and 18, «Letzte Resultate» shows 16, 15, 14, 13, 12. The past matches are only in the league view, not match days in the app.

### The whole group

For the team analysis (SUH-17) the simulator knows the whole «Gruppe 12»: for the team IDs `900011` to `900017` it delivers the table above and the matches of that team, as long as nothing else was set for the ID. The results of the championship add up to the table. Six rounds are played; Team 1 has not met «Unihockey Beispielstadt» yet in this season.

| SU match ID | Start time | Home team | Away team | Result |
|---|---|---|---|---|
| `5000101` | Sat 19.09.2026 16:00 | Unihockey Beispielstadt | UHC Musterdorf | 3:5 |
| `5000102` | Sun 20.09.2026 10:00 | Floorball Seetal | Unihockey Bergdorf | 3:1 |
| `5000103` | Sun 20.09.2026 14:00 | UHC Waldberg | UH Talmatt | 1:1 (no goals in the report) |
| `5000104` | Sat 03.10.2026 14:00 | Unihockey Bergdorf | STV Hügelwil | 3:1 |
| `5000105` | Sat 03.10.2026 17:00 | UHC Musterdorf | UHC Waldberg | 7:3 |
| `5000106` | Sun 04.10.2026 13:00 | Floorball Seetal | Unihockey Beispielstadt | 3:8 |
| `5000107` | Sat 24.10.2026 11:00 | Unihockey Bergdorf | UHC Musterdorf | 3:9 |
| `5000108` | Sun 18.10.2026 10:00 | Unihockey Beispielstadt | UHC Waldberg | 5:3 |
| `5000109` | Sun 18.10.2026 14:00 | STV Hügelwil | UH Talmatt | 3:3 |
| `5000110` | Sat 24.10.2026 14:00 | Unihockey Bergdorf | Unihockey Beispielstadt | 7:5 |
| `5000111` | Sat 24.10.2026 17:00 | STV Hügelwil | UHC Musterdorf | 3:3 |
| `5000112` | Sun 25.10.2026 14:00 | UH Talmatt | Floorball Seetal | 3:6 |
| `5000113` | Sat 07.11.2026 16:00 | Unihockey Beispielstadt | UH Talmatt | 3:2 |
| `5000114` | Sun 08.11.2026 10:00 | STV Hügelwil | Floorball Seetal | 2:6 |
| `5000115` | Sun 08.11.2026 14:00 | UHC Waldberg | Unihockey Bergdorf | 6:2 |
| `5000116` | Sat 14.11.2026 14:00 | STV Hügelwil | Unihockey Beispielstadt | 4:5 |
| `5000117` | Sat 14.11.2026 17:00 | Floorball Seetal | UHC Waldberg | 5:7 |
| `5000118` | Sun 15.11.2026 14:00 | UH Talmatt | UHC Musterdorf | 2:8 |
| `5000119` | Sat 28.11.2026 14:00 | Unihockey Bergdorf | UH Talmatt | – |
| `5000120` | Sat 28.11.2026 17:00 | STV Hügelwil | UHC Waldberg | – |
| `5000121` | Sun 29.11.2026 14:00 | UHC Musterdorf | Floorball Seetal | – |

Every match is played in the hall of its home team. The six played matches of Team 1 (`5000011` to `5000016`) belong to the group too.

**A cup match in summer.** swiss unihockey lists it in the season 2026/27; the team analysis counts it for 2025/26, because it is played before 1 September (E-194). It is in the match lists of «UHC Musterdorf» and «UH Talmatt», not in the table. Its competition is «Mobiliar Ligacup Männer 1/64-Final 2026/27» and its report has three periods; every other match is one of «Herren KF 3. Liga Gruppe 1» with two periods (and a third «0:0» as swiss unihockey fills it up), E-201.

| SU match ID | Start time | Home team | Away team | Result |
|---|---|---|---|---|
| `5000090` | Sat 22.08.2026 18:00 | UHC Musterdorf | UH Talmatt | 9:4 |

**The season before.** Asked for the season 2025 (2025/26), the simulator delivers these matches to the teams that play in them; for every season before that it delivers nothing.

| SU match ID | Start time | Home team | Away team | Result |
|---|---|---|---|---|
| `4900003` | Sat 18.10.2025 14:00 | UH Talmatt | UHC Musterdorf | 1:4 |
| `4900008` | Sat 08.11.2025 13:30 | UHC Musterdorf | Team 1 | 7:3 |
| `4900012` | Sat 29.11.2025 16:30 | Team 1 | Unihockey Beispielstadt | 5:5 |
| `4900015` | Sat 13.12.2025 14:00 | UHC Musterdorf | Unihockey Beispielstadt | 6:2 |
| `4900021` | Sat 14.02.2026 15:00 | Team 1 | UHC Musterdorf | 4:5 |
| `4900030` | Sat 21.03.2026 11:00 | Unihockey Beispielstadt | Team 1 | 2:4 |

So «UHC Musterdorf» has eleven played matches: six of the championship 2026/27, the cup match and four of 2025/26. Its last ten are all but `4900003` (9 wins, 1 draw, 65:30 goals); «Nur diese Saison» is the six of the championship (38:17); «Letzte 2 Saisons» is all eleven (69:31). Team 1 has ten: six of 2026/27 and four of 2025/26.

**Match reports.** Every played match of the group, of the cup and of the season before has a report with two periods of twenty minutes; its goals (order, minutes, scorers, assists) and penalties are drawn from the match ID by a fixed rule, so they are the same on every start. Each team has five scorers, the first one scores most often. `5000103` has no goals in its report.

| Team | Scorers of the championship 2026/27, most points first: jersey number, name (goals + assists) |
|---|---|
| Team 1 | 7 Anna Muster (14+3), 11 Lea Graf (9+3), 4 Mia Frei (5+1), 15 Nina Roth (2+4), 9 Sara Brun (1+5) |
| UHC Musterdorf | 19 Reto Zeller (16+2), 21 Dario Gisler (6+8), 8 Tim Amrein (9+4), 13 Fabio Imhof (3+6), 5 Pascal Stalder (4+4) |
| Unihockey Beispielstadt | 10 Marco Arnold (11+2), 17 Simon Bieri (10+0), 22 Luca Wicki (4+5), 3 Jonas Odermatt (4+3), 6 Carlo Felber (0+5) |

**Scorers of the group (SUH-18).** `/teams/<Team 1>/liga/skorer` as `anna`: 24 played matches of the championship, 23 with goals in their report, R. Zeller first with 16+2; the cup match `5000090` does not count.

**Line-ups.** Every team has the same five players in every match, with first name, surname and jersey number; the reports name them «R. Zeller». Reto Zeller of «UHC Musterdorf» wore the 9 until the end of October 2026 and wears the 19 since, so the analysis marks him «vorher Nr. 9».

**Earlier matches between two teams** («Direktbegegnungen»): the played matches of this season and of the season before, and one of 2024/25 that only the «Direktbegegnungen» know. Between Team 1 and its two next opponents:

| SU match ID | Start time | Home team | Away team | Result |
|---|---|---|---|---|
| `4900021` | Sat 14.02.2026 15:00 | Team 1 | UHC Musterdorf | 4:5 |
| `4900008` | Sat 08.11.2025 13:30 | UHC Musterdorf | Team 1 | 7:3 |
| `4800017` | Sat 25.01.2025 10:00 | Team 1 | UHC Musterdorf | 6:4 |
| `4900030` | Sat 21.03.2026 11:00 | Unihockey Beispielstadt | Team 1 | 2:4 |
| `4900012` | Sat 29.11.2025 16:30 | Team 1 | Unihockey Beispielstadt | 5:5 |

**Earlier seasons:** every team of the group has three: 2026/27 with its rank of the table, 2025/26 and 2024/25.

**A day with two matches (E-201).** On Sat 24.10.2026 «Unihockey Bergdorf» plays at 11:00 (`5000107`) and at 14:00 (`5000110`), «UHC Musterdorf» at 11:00 (`5000107`, 9:3 won) and at 17:00 (`5000111`, 3:3): the first and the second match of a day.

**Line-ups (E-201).** Every team has five players. In a played match with an odd match ID the last two of them are missing in the line-up unless they have a point in it: «Pascal Stalder» of «UHC Musterdorf» played five of the six matches of 2026/27.

An outage set for a team ID (`"unavailable": true`) also applies to the reports, the line-ups, the competitions and the earlier matches of the matches of that team and to its earlier seasons.

The team ID `999999` is one the simulated swiss unihockey does not know: it answers table, matches and seasons with «not found», like the real interface for a mistyped team ID (HTTP 404). The team analysis then says «swiss unihockey kennt kein Team mit der ID 999999.» instead of reporting an outage.

## Simulated routing

In the `dev`/`test` profiles the app does not ask OpenRouteService but a simulator (F-20, DRV-06). It matches the pair of places by label (text of the meeting point, name of the venue, case ignored). After reset it knows:

| From | To | Distance | Driving time | Match day |
|---|---|---|---|---|
| Parkplatz Sporthalle Nord | Sporthalle Seefeld | 23.4 km | 26 min | 04 |
| Sporthalle Nord | Turnhalle Weid | 12.6 km | 16 min | 05 |

Every other pair has no route («Für Treffpunkt und Spielort wurde keine Strecke gefunden.»). `PUT /api/test/routing` adds pairs (`routes`, without `distanceKm`: no route) or simulates an outage (`"unavailable": true`); `POST /api/test/reset` resets the simulator.

## Scenarios for tests

Every scenario starts with `POST /api/test/reset`.

| No. | Scenario | Steps | Expected | Reference |
|---|---|---|---|---|
| S1 | Overview of shared practice | As `petra` open event 01 | Overview exactly as above | ANM-20–32 |
| S2 | Response with one tap | As `nina` tap «dabei» for event 01 in the event list | Response saved, Team 1 shows 6 «dabei», 0 «offen» | ANM-08 |
| S3 | Maybe without comment | As `nina` choose «vielleicht» for event 01, leave the comment empty | Saving not possible, error message at the field | ANM-04 |
| S4 | Comments only for coaches | As `anna` open event 01 | No comment visible. As `petra`: «Krank» visible for Mia | ANM-07 |
| S5 | Late cancellation | Clock to 16.11.2026 19:00. As `anna` change to «nicht dabei» for event 01 | Response with `lateCancellation: true`, Petra sees «kurzfristig abgemeldet» for Anna (F-04). Petra (coach Team 1) receives «Anna Muster hat sich kurzfristig für Training Di 17.11. abgemeldet.», Marc does not (assumption O-17) | ANM-10, BEN-02 |
| S6 | Reminder | Clock to 16.11.2026 06:31 | Nina and Ella receive a reminder for event 01, nobody else. Set the clock again (e.g. 07:00): no further one | BEN-01, BEN-13 |
| S7 | Respond on behalf | As `petra` enter «nicht dabei» for Nina for event 01 | Saved, «eingetragen von Petra Keller» is visible for Nina | ANM-11, ANM-12 |
| S8 | Responding on behalf for other teams | As `marc` respond for Anna for event 01; as `anna` try to respond for Mia | Marc: saved, «eingetragen von Marc Huber» (F-12). Anna: action not offered, API 403 | RR-03, RR-06 |
| S9 | Publish call-up | As `petra` event 04 → call-up → publish | Anna sees «aufgeboten», Kim «nicht aufgeboten». All 7 players of Team 1 are notified, Kim with «nicht aufgeboten» | AUF-23, AUF-24 |
| S10 | Called-up player withdraws | As `eva` change to «nicht dabei» for event 05 | Marc receives «Eva Steiner ist für Spieltag Sa 28.11. aufgeboten und hat sich abgemeldet.» | AUF-26, BEN-04 |
| S32 | Open a notification | As `anna` open `/benachrichtigungen`, tap the entry for event 03 | Event 03 opens, the counter in the navigation disappears, the entry is read | BEN-12 |
| S11 | Call-up only for coaches | As `anna` open `/termine/40000000-0000-4000-8000-000000000004/aufgebot` | Notice «Keine Berechtigung», API 403 | RR-03 |
| S12 | Rescheduling by swiss unihockey | Simulator: match 02 to 12:15. As `alex` at `/verwaltung/teams/<Team 1>?bereich=einstellungen` «Jetzt abgleichen» | «Abgleich fertig: 0 neu, 1 geändert, 0 nicht mehr bei swiss unihockey, 1 unverändert.» Match 02 shows 12:15, meeting point, notes, responses and call-up unchanged. All 8 members of Team 1 receive «Spieltag So 22.11. wurde geändert: Spiel gegen Unihockey Beispielstadt neu um 12:15.» | SUH-05, SUH-06, BEN-06 |
| S13 | Cancelled event | As `anna` open event 03 | Recognizable as cancelled, with reason. Responding not possible | TER-06 |
| S14 | Change line | As `petra` assign Kim to Linie 2 in Team 1 | Kim appears in event 01 under Linie 2 of Team 1, «Ohne Linie» is empty and not shown | LIN-07, LIN-06 |
| S15 | One line per team | As `petra` additionally assign Anna to Linie 2 in Team 1 | Anna moves to Linie 2 and is no longer in Linie 1 | LIN-02 |
| S24 | Delete line | As `alex` at `/teams/<Team 1>/linien` confirm «Linie 2 löschen» (Petra does not see the button, F-12) | Sara and Nina are listed under «Ohne Linie», Linie 1 and Goalies unchanged | LIN-06, LIN-07 |
| S25 | Goalies stay | As `alex` try to delete the goalies of Team 1 (`DELETE /api/teams/<Team 1>/groups/<Gruppe 03>`) | UI does not offer it, API 409 with rule LIN-05 | LIN-05 |
| S26 | Lines read-only | As `anna` open `/teams/<Team 1>/linien`; as `marc` the same | Anna sees the assignment without controls. Marc (coach of Team 2) assigns and renames, but sees no «löschen» (F-12) | LIN-07, RR-03, RR-08 |
| S16 | Archive | As `alex` at `/verwaltung/saisons` click «Teams ansehen» for 2025/26, open Team 1 | Notice «Archiv: nur lesend», Vera visible as player, no editing possible (API 409). Vera sees event 08 under `/termine?ansicht=vergangen` | SAI-02 |
| S17 | Login in test mode | Open `/profil` without login, choose «Petra Keller» on `/dev-login` | Redirect to `/dev-login?ziel=%2Fprofil`, afterwards back to `/profil` | F-00 |
| S18 | Tiles by role | As `anna` and as `alex` open `/` | Both see the tile «Anwesenheit». Only `alex` has «Verwaltung» in the navigation (coaches such as `petra` too, F-12) | NF-12, RR-05 |
| S20 | Dual role | As `petra` open `/teams` | Team 1 «Coach», Team 2 «Spielerin». In Team 2 Petra is listed among the players, in Team 1 among the coaches | PTF-04, PTF-07, PTF-12 |
| S21 | New season | As `alex` at `/verwaltung/saisons` create 2027/28 with carry-over from 2026/27, make it current | Teams and memberships taken over, 2026/27 becomes archive | SAI-04, SAI-06 |
| S22 | One team role per team | As `alex` try to add Petra to Team 1 again | UI: «(schon im Team)», not selectable. API: 409 with rule PTF-04 | PTF-04 |
| S23 | No current season | `DELETE /api/test/current-season`, as `anna` open `/teams` | Redirect to `/keine-saison?ziel=%2Fteams` with notice «Noch keine aktuelle Saison», `GET /api/me` answers 409 with rule SAI-03 | SAI-03 |
| S27 | Event for two teams | As `petra` at `/termine/neu` create an event for Team 1 + Team 2 | Appears for `anna` and `eva`. As `anna` (player): API 403 | TER-01, TER-11 |
| S28 | Exclude holidays | As `petra` add exception 30.11.–06.12.2026 to series 01 | Practice Tue 01.12. disappears (no responses). With a response: cancelled with the reason of the exception | TER-07 |
| S29 | Reschedule series event | As `petra` move event 02 to Fri 20.11. 19:00 | «verschoben», series 02 unchanged, Thu 26.11. stays | TER-06 |
| S30 | Create match day | As `petra` at `/termine/neu` kind «Spieltag», Team 1, venue with Google Maps link, meeting point, notes, two matches | Event shows matches by start time, meeting point and «In Google Maps öffnen» (new tab) | AUF-10–AUF-16 |
| S31 | Enter result | Test clock on Sun 22.11.2026 10:00 (before the match starts there is no button, E-178), as `petra` event 04 → «Resultat erfassen: Team 1 – UHC Musterdorf» → 5:3; afterwards the button reads «Resultat ändern» | Match 01 shows «Resultat 5:3», also for `anna`. Changing the opponent of a match from swiss unihockey: API 409 rule SUH-06 | AUF-15 |
| S33 | Match day from swiss unihockey | Simulator for `900001`: match 01, 02 and two matches on Sun 06.12.2026 10:00 and 12:30 in «Sporthalle Nord», Beromünster. Trigger sync | One new match day Sun 06.12. with both matches, venue with Google Maps link | SUH-04, SUH-07 |
| S34 | Match missing at swiss unihockey | Simulator for `900001` only match 01. Trigger sync | Match 02 stays, marked «swiss unihockey liefert dieses Spiel nicht mehr.», coach can delete it | SUH-06 |
| S35 | swiss unihockey not reachable | Simulator for `900001` with `"unavailable": true`. Trigger sync | Message «swiss unihockey ist im Moment nicht erreichbar. …», API 502, nothing changed | SUH-09 |
| S19 | Theme | As `anna` at `/profil` choose «Dunkel», reload | Stays dark. «System» follows the system setting: light «Hell», dark «Dunkel» | NF-06, NF-08 |
| S36 | Theme Dunkel | As `anna` at `/profil` choose «Dunkel» while the system is light, go to `/`, reload | `data-theme` on the document is `dark`, the colors also apply when the system is light, and stay after reload. No contrast finding | NF-08 |
| S37 | Coach manages another team | As `marc` (coach of Team 2): `/termine?team=<Team 1>`, open event 02, «Termin bearbeiten», save; `/verwaltung/teams/<Team 1>` → «Team ansehen» → «Linien einteilen», assign Anna to Linie 2; event 01: «Antwort für Nina Roth eintragen» | All saved, Mia's comment «Krank» visible in event 01 | RR-03, E-69 |
| S38 | Coach does not delete | As `petra`: `/teams/<Team 1>/linien`, `/verwaltung/teams/<Team 1>`, `/verwaltung/personen/<Anna>` | No «löschen», no admin checkbox; `/verwaltung` without «Saisons». «<Name> entfernen» and the section «swiss unihockey» are there (E-103, E-84). API: delete line 403 | RR-04, RR-08 |
| S39 | Start page: the next seven days (E-203) | As `nina` open `/`; then `anna`, `petra`, `lea`, `ruth` | Nina (nothing answered): one list by date, every card open: event 01 (Tue 17.11.), event 02 (Thu 19.11.), match day 04 (Sun 22.11., «Nächster Spieltag»), event 06 «Teamessen» (Fri 11.12., «Angeheftet»). `anna` (answered all but the «Teamessen»): the first three folded to one line with a tick, the «Teamessen» open. `petra`: event 01 and the match days 04 and 05 folded, event 02 («Coaching: Training») and event 06 open with the pencil. `lea`: event 01 with «Team 1 + Team 2», event 02 with «Team 1» only. `ruth` (coach Team 3): Wed 18.11. and the «Teamessen» | TER-25, AUF-35, TER-26 |
| S40 | Start page later in the week | Clock to 17.11.2026 20:30, as `anna`: events 02, 04, 06. Clock to 20.11.2026 08:00: match day 04, then «Nächste Woche» Thu 26.11. (Tue 24.11. is cancelled), then 06. As `eva`, clock to 21.11.2026 08:00: match day 05, «Woche vom 30.11.» Tue 01.12., 06; clock to 15.12.2026 21:00: «Woche vom 04.01.2027» Tue 05.01.2027 (Christmas holidays). Clock to 28.04.2027 06:00 as `anna`: only Thu 29.04.2027 | TER-25 |
| S41 | Record attendance | As `petra` open event 09 → «Präsenz erfassen», set Mia to «entschuldigt», «Präsenz speichern» | «Die Präsenz ist gespeichert.», «Zuletzt gespeichert von Petra Keller am …». Mia sees «Deine Präsenz» «entschuldigt», her response stays «nicht dabei» | PRS-03, PRS-04, PRS-06 |
| S42 | No attendance without the switch | Clock to 17.11.2026 19:00. As `petra` open event 01 | No section «Präsenz»; `PUT /api/events/<01>/attendance` 409 rule PRS-07 | PRS-07 |
| S44 | Statistics of Anna | As `petra` open `/verwaltung` → «Statistik» (E-111) | Team 1, whole season: Anna 26 · 2 · 1 · 0 · 23 · 8 % · 1 · 1 · 0 · 0 · 100 %, base «26 Termine im Zeitraum. Die Präsenzquote beruht auf 1 Termin mit erfasster Präsenz.» Period 01.11.–15.11.2026: Anna 4 · 2 · 1 · 0 · 1 · 50 % · 1. «Spieltage»: 0 events, rates «–» | STA-02–STA-05, STA-09 |
| S45 | Player's events | As `petra` in `/statistik` click «Anna Muster» | 26 events newest first: Thu 12.11. «dabei» (no attendance), Tue 10.11. «nicht dabei» «kurzfristig abgemeldet», Thu 05.11. «dabei» «anwesend», then «offen» | STA-06 |
| S46 | What counts | Kim in `/statistik`; clock to 25.11.2026 07:00 | Kim 13 events («Im Team seit 01.10.2026.»). On 25.11.: 29 events (17.11., 19.11., match day 22.11. added, cancelled 24.11. left out) | STA-07 |
| S47 | Own numbers only | As `anna` `/profil` → «Meine Statistik»; `/statistik`; `GET /api/statistics/persons/<Mia>` | Same numbers as S44 under «Meine Statistik». `/statistik`: «Keine Berechtigung», no link «Statistik» in `/termine`; API 403 | STA-08 |
| S48 | Warnings of event 02 | As `petra` open event 02 | Above the teams the section «Warnungen»: «Kein Goalie angemeldet», «Nur 1 Feldspielerin angemeldet», «In Linie 1 nur 1 angemeldet». `/termine`: event 02 «3 Warnungen», event 01 «7 Warnungen», events 03 (cancelled) and 06 («Anlass») none. As `anna`: no warnings, API without `warnings`/`warningCount` | ANM-40, ANM-42, ANM-43, ANM-45 |
| S49 | Warnings per team | As `alex` open event 01 | «Team 1: Nur 4 Feldspielerinnen angemeldet», «Team 1: In Linie 1 nur 2 angemeldet», «Team 1: In Linie 2 nur 1 angemeldet», «Team 2: Kein Goalie angemeldet», «Team 2: Nur 3 Feldspielerinnen angemeldet», «Team 2: In Linie 1 nur 2 angemeldet», «Team 2: In Linie 2 nur 1 angemeldet» | ANM-46 |
| S50 | Warnings in the call-up | As `petra` event 04 → «Aufgebot bearbeiten» | «Nur 4 Feldspielerinnen aufgeboten», «In Linie 2 nur 1 aufgeboten». Untick Jana: «Kein Goalie aufgeboten» is added. «Veröffentlichen»: the dialog lists the warnings under «Achtung:», publishing works | AUF-30, AUF-31 |
| S51 | Change minimums | As `petra` at `/teams/<Team 1>` section «Warnungen»: «Goalies mindestens» 0, «Feldspielerinnen im Training mindestens» 1, «Pro Linie mindestens» 2, «Mindestzahlen speichern» | «Die Mindestzahlen sind gespeichert.» Event 02 shows only «In Linie 1 nur 1 angemeldet». `anna` sees no section «Warnungen»; API `PUT /api/teams/<Team 1>/warning-minimums` 403 | ANM-41 |
| S52 | League of Team 1 | As `anna` `/teams/<Team 1>` → «Liga ansehen» | «Herren Kleinfeld 3. Liga · Gruppe 12», «Stand: Mo 16.11.2026, 04:30». Table with 8 teams, Team 1 on rank 2 with «Unser Team», 9 points. «Kommende Spiele»: 4, the first two link to event 04. «Letzte Resultate»: 5, first «Team 1 – Unihockey Bergdorf 6:5» «Sieg» | F-17 |
| S53 | Reload by hand | Simulator for `900001` with another `league`. As `alex` `/teams/<Team 1>/liga` → «Neu laden» | «Die Ligadaten sind neu geladen.», new league and table, «Stand: Mo 16.11.2026, 06:00». As `petra`: no «Neu laden», API `POST /api/teams/<Team 1>/league/refresh` 403 | F-17 |
| S54 | swiss unihockey not reachable | Simulator for `900001` with `"unavailable": true`. As `alex` «Neu laden» | Error «swiss unihockey ist im Moment nicht erreichbar. …» (API 502), table stays, notice «swiss unihockey war am Mo 16.11.2026, 06:00 nicht erreichbar. Angezeigt wird der Stand vom Mo 16.11.2026, 04:30.» | SUH-09 |
| S55 | Team without link | As `marc` `/teams/<Team 2>`; as `alex` the same | Section «Liga» with «Dieses Team ist nicht mit swiss unihockey verknüpft. …»; for `alex` also «In der Verwaltung verknüpfen» | F-17 |
| S56 | Calendar feed of Anna | Open `/api/calendar/seed-anna-calendar-000000000000000000000005.ics` without login | `text/calendar`; events 01, 02, 03 (`STATUS:CANCELLED`, «Abgesagt: Training · Team 1 + Team 2»), 04, 06, 07, 09, 10 and all series events of Team 1 from Tue 20.10.2026 on (Thu 15.10. ended more than 30 days ago); not 05 (Team 2), not 08 (archive). Event 04: «Spieltag · Team 1», 09:30–13:00 Europe/Zurich, «Sporthalle Seefeld, Musterdorf», description with «Treffpunkt: 08:00, Parkplatz Sporthalle Nord», both matches, «Notizen: Weisse Trikots mitnehmen», «Deine Antwort: dabei» and the link to `/termine/40000000-0000-4000-8000-000000000004`. No «Muss evtl. arbeiten» (Mia) | CAL-02–CAL-05, CAL-08 |
| S57 | Cancellation by e-mail and push | Petra cancels event 01 («Halle gesperrt»), then `GET /api/test/notifications` | 12 notifications in the app; 11 e-mails (not Kim) with subject «Abgesagt: Training Di 17.11.», text «Training Di 17.11. ist abgesagt: Halle gesperrt», path `/termine/40000000-0000-4000-8000-000000000001?benachrichtigung=<notification id>` (opening it marks the notification as read, E-139), status `SENT`; one push to Lea's phone | BEN-14, BEN-20, BEN-21 |
| S58 | Mail server down | `PUT /api/test/delivery` `{"failing":["EMAIL"]}`, Petra cancels event 01 | Cancellation goes through (200), e-mails `PENDING` with 1 attempt and next attempt 06:01; after `{}` and clock 06:01 `SENT` with 2 attempts | BEN-19 |
| S59 | Lea's phone is gone | `PUT /api/test/delivery` `{"expiredEndpoints":["https://push.example.test/seed-lea-phone"]}`, Petra cancels event 01 | Push `DISCARDED`, Lea has no device any more; her e-mail is `SENT` | BEN-19 |
| S57 | Renew the address | As `anna` at `/profil/kalender` «Adresse erneuern» → «Erneuern» | «Neue Adresse erstellt. Die bisherige funktioniert nicht mehr.», the field shows a new address; the seed address answers 404 | CAL-07 |
| S43 | Attendance not before the start | As `petra` create an event for Fri 20.11. with «Präsenz erfassen» | Event shows «Die Präsenz lässt sich ab Beginn des Termins erfassen.», no link; API 409 rule PRS-02. Clock to 20.11. 18:00: link «Präsenz erfassen» | PRS-02 |
| S60 | Ride along | As `jana` at event 04 «Bei Sara Brun mitfahren» | «Du fährst bei Sara Brun mit.», Sara's car «2 von 3 Plätzen frei», «Alle haben einen Platz.»; Sara receives «Jana Wyss fährt am Spieltag So 22.11. bei dir mit.» | DRV-03, DRV-04, DRV-11 |
| S61 | Full car | As `jana` at event 04: Petra's car shows «voll» and no «mitfahren»; API `PUT …/cars/b0000000-0000-4000-8000-000000000001/passengers/<Jana>` | 409 rule DRV-03 | DRV-03 |
| S62 | Routing outage | `PUT /api/test/routing` `{"unavailable":true}`, change the meeting point of event 04, open it as `petra` | Hint «Die Strecke lässt sich gerade nicht berechnen …», no credits; «Kilometer erfassen» 21.5 → «21.5 km von Hand erfasst», credit 43.0 km | DRV-07 |
| S63 | Cancelled match day | Cancel event 04, open it | Notice, cars kept, no credits, list read-only; `/fahrten` empty | DRV-10 |
| S64 | Combined calendar | As `lea` open `/termine/kalender?monat=2026-11` | Team 1 and Team 2 chosen, 22.11. (match day 04) and 28.11. (match day 05) with one event each; no «Alle Teams» | KAL-03 |
| S65 | Coach calendar | As `petra` open `/termine/kalender` | Team 1 (coach) and Team 2 (player) chosen (E-157), 28.11. with match day 05; «Alle Teams» adds the Wednesday practices of Team 3 | KAL-04 |
| S66 | Enter an absence | As `anna` enter «Verletzung» 17.–20.11.2026, note «Knie» | «Eingetragen. 2 Trainings sind abgesagt.»; events 01 and 02 «nicht dabei» «Abwesend: Verletzung · Knie»; match day 04 unchanged | ABS-03 |
| S67 | Holiday in the seed | As `sara` open `/profil/abwesenheiten`, then delete the absence | «Ferien», «2 Trainings abgesagt»; after deleting the practices of 15.12. and 17.12. are «offen» | ABS-05 |
| S68 | Profile hub | As `petra`, then `alex`, then `sara` open `/profil` | Petra: chips «Team 1 · Coach», «Team 2 · Spielerin»; rows «Meine Statistik», «Abwesenheiten» («Keine Abwesenheit eingetragen»), «Benachrichtigungen» («E-Mail an · Push auf diesem Gerät aus»), «Kalender abonnieren», «Fahren» («Kann fahren · 5 Plätze»). Alex: chip «Admin», no «Meine Statistik». Sara: «Nächste: Ferien 14.12.2026 – 20.12.2026» | E-109 |
| S69 | Administration hub | As `petra`, then `marc`, then `alex` open `/verwaltung`; as `petra` open «Team 1» and switch «Bereich» | Petra: «Saison 2026/27», «Meine Teams» with Team 1 only and «Mitglieder», «Termine überarbeiten», «Linien einteilen», «Fahrerliste»; «Verein» with «Personen» («17 Personen»), «Alle Teams» («3 Teams in der Saison 2026/27»), «Teamzuteilung», no «Saisons». Marc: «Meine Teams» with Team 2. Alex: no «Meine Teams», «Saisons» («Aktuell: 2026/27»). Team 1: «Mitglieder» first (8 people, one row each), «Termine» (`?bereich=termine`) with «Termine überarbeiten», «Terminvarianten», «Spieltage», «Einstellungen» (`?bereich=einstellungen`) with «Teamname» and «swiss unihockey» | E-110 |
| S70 | Compact event list | As `petra` open `/termine` at 375px; untick «Team 1»; as `kim` after Petra gave her a special permission for event 01 | One row «Termine» with the icons «Kalender», «Überarbeiten», «Termin erfassen»; chips «Team 1», «Team 2» on, «Team 3» off; untick «Team 1» → `?teams=<Team 2>`, «Team 2» cannot be switched off; pencil «Training Di 17.11. 18:30 bearbeiten» on event 01 and the other planned events, none on the cancelled event 03; `anna` sees no pencil; `kim` sees it on event 01 only | E-111, TER-24, RR-09 |
| S71 | Test mode login | Open `/dev-login`, search «mus»; load the club data | «Oft gebraucht»: Alex, Marc, Ella, Petra, Vera; «Alle Personen» 17, the search leaves Anna (`?suche=mus`). Club data: Alex, Reto, a player of «Herren KF 3. Liga», Petra; 106 people | E-112 |
| S72 | Team analysis | As `anna` `/swissunihockey` → «UHC Musterdorf» in the table; «Zeitraum» → «Nur diese Saison»; «Letzte Saisons»; as `anna` event 04 → «Teamanalyse» at the first match | «Teamanalyse» of «UHC Musterdorf» alone: «1.», «Herren Kleinfeld 3. Liga · Gruppe 12», «Letzte 10 Spiele», nothing about Team 1; «Bilanz» «9 S · 1 U · 0 N, 65:30»; «Wer bei UHC Musterdorf trifft»: «19» Reto Zeller with «vorher Nr. 9»; «Spiele von UHC Musterdorf» ten, with «Sa 22.08.2026 UHC Musterdorf – UH Talmatt 9:4». «Nur diese Saison» (`?zeitraum=saison`): «Saison 2026/27», six matches without the one of 22.08., «5 S · 1 U · 0 N, 38:17», Reto Zeller 16 goals and 2 assists. «Letzte Saisons»: «Anzahl Saisons» 2, eleven matches. From the match day: the analysis of UHC Musterdorf | SUH-17, E-194 |
| S73 | Team analysis without swiss unihockey | Simulator for `900011` with `"unavailable": true`. As `anna` `/teams/<Team 1>/analyse/900011?zeitraum=saison&vergleich=an` | Notice «swiss unihockey war nicht erreichbar. Ein Teil der Angaben fehlt oder ist nicht aktuell.»; the table (11 and 9 points) and the scorers of Team 1 are there, the matches and scorers of «UHC Musterdorf» are missing | SUH-09, SUH-17 |
| S74 | Team analysis next to the own team | As `anna` `/teams/<Team 1>/analyse/900011?zeitraum=saison` → «Mit Team 1 vergleichen»; then «Team» → «3. Unihockey Beispielstadt» | `?vergleich=an`, the button pressed; rank 1 next to rank 2; tables with the columns «Angabe», «UHC Musterdorf», «Team 1» (points 11 and 9); «Nächstes Spiel gegeneinander» So 22.11.2026 · 09:30 with «Zum Spieltag»; «Direktbegegnungen» «1 Sieg · 0 Unentschieden · 3 Niederlagen · 16:22 Tore»; «Gemeinsame Gegner» UHC Waldberg, Unihockey Bergdorf, STV Hügelwil, UH Talmatt. Beispielstadt: «1 Sieg · 1 Unentschieden · 0 Niederlagen · 9:7 Tore» | SUH-17, E-194 |
| S75 | Team analysis of any team | As `anna` `/swissunihockey` → «Anderes Team analysieren»; paste «https://www.swissunihockey.ch/de/team-detail/?team_id=900012» → «Analysieren»; then «Musterdorf»; then «900001»; as `anna` `/teams/<Team 1>/analyse/900002` | «Wähle ein Team oder gib eine Team-ID ein.»; the analysis of «Unihockey Beispielstadt»; «Das ist keine Team-ID und kein Link mit einer Team-ID.»; the analysis of Team 1 itself without «Mit Team 1 vergleichen»; `900002`: «swiss unihockey kennt kein Team mit der ID 900002.» | SUH-17, E-194 |
| S76 | Event list without labels | As `petra` create «Donnerstagstraining» Do 19.11.2026 19:00–20:30 for Team 1 (erwartet) and Team 2 (freiwillig). As `eva` `/termine`; «Mehr anzeigen»; untick «Zusatzinfos». As `anna` `/termine` | No chip with the kind of event on any card. Eva: «Freiwillig: Donnerstagstraining», closed: «Do 19.11. · 19:00–20:30» and the counts, no buttons, no time bar; «Mehr anzeigen» shows time bar, teams and the buttons. «Zusatzinfos» off (`?zusatzinfos=aus`): the practices show day and time as text, no place, no teams; the match day keeps everything. Anna: «Donnerstagstraining» without the prefix, open | TER-17, TER-36, E-195 |
| S77 | Start page without voluntary practices | As `petra` create the practice of S76. As `eva`, then `anna` open `/` | Eva: «Donnerstagstraining» is not on the start page (it is on `/termine`); Anna: it is, between the other practices of the week | TER-25, E-196 |
| S78 | Team analysis without cup matches | As `anna` `/teams/<Team 1>/analyse/900011` → «Ohne Cupspiele»; «Zeitraum» → «Nur diese Saison» | `?cup=aus`, «Letzte 10 Spiele, ohne Cupspiele», the match of 22.08.2026 is gone and «3. Drittel» with it; with the cup «3. Drittel» says «(1 Spiel)». «Nur diese Saison»: «1. Spiel des Tages» «1 S · 0 U · 0 N, 9:3», «2. Spiel des Tages» «0 S · 1 U · 0 N, 3:3»; «Pascal Stalder» «Spiele» 5; no «Heimspiele», no «Zuletzt» | SUH-17, E-201 |
| S79 | Start page: answered cards fold | As `nina` open `/`: «Dabei» at event 02; the pencil; «Nicht dabei» → «Überspringen»; «Vielleicht» with a comment at the match day; load again | The card of event 02 folds to one line «Training · Do 19.11. · 19:00» with a tick and the pencil «Antwort ändern»; the pencil opens it with «Dabei» pressed, the arrow folds it. «Nicht dabei»: the card stays open while the dialog is, then folds with a cross; the match day with a question mark. After loading again the answered ones are still there, folded. The tiles of «Was möchtest du tun?» stand two in a row | TER-25, E-203 |
| S80 | Start page of a phone, and an «Anlass» with its time | As `anna` on a phone open `/`, scroll, open `/termine`. As `petra` create «Chlausfest» (Anderes, Sa 05.12.2026, Team 1) with «Auf der Startseite anzeigen» «Ab 2 Wochen vorher»; as `anna` open `/`; clock to 21.11.2026 | The bell stands at the right of «Hallo Anna» and scrolls away; `/termine` has none. The tiles of a row are equally high. «Chlausfest» is not on the start page on 16.11., from 21.11. it is; with «Immer» at once | TER-25, TER-38, E-204 |

## Club data set

The unihockey section of STV Beromünster as swiss unihockey lists it for «Eintracht Beromünster» (club ID `417058`), the season of today (June to May; on 2.1.2027: 2026/27, archive 2025/26; the dates below are for that season). **All people are invented**: players and coaches are never taken from swiss unihockey (SUH-15). The clock runs, so dates are relative to today.

### Teams

| No. | Team | swiss unihockey | In the data set |
|---|---|---|---|
| 01 | Herren KF 3. Liga | `428216` | **linked**; one upcoming match is stored 30 minutes too early, so that the next «Jetzt abgleichen» shows a change happening |
| 02 | Herren KF 4. Liga II | `428649` | open; eight match days **entered by hand** (works without swiss unihockey) |
| 03 | Damen KF 1. Liga | `428361` | **linked**; warnings already visible, cars on the next match day |
| 04 | Damen KF 3. Liga II | `432100` | **linked** (E-128); its matches are loaded from swiss unihockey like those of the other linked teams |
| 05 | Junioren A | `428055` | **linked** |
| 06 | Junioren B | `428960` | open |
| 07 | Junioren C | `428603` | open |
| 08 | Junioren D | `422353` | open |
| 09 | Junioren E | `432685` | open |
| 10 | Juniorinnen B | `430452` | open |

Team IDs in the app are `10000000-0000-4000-8000-0000000000NN` with the number above. The six open teams are there to try out the link dialog. In the archive 2025/26 «Herren KF 3. Liga» and «Damen KF 2. Liga» exist; the women were linked with another team at swiss unihockey then (`419730`), which shows that links belong to a season (SUH-11).

Every team has the usual meeting point «Oberstufenschulhaus Beromünster» (the home hall, AUF-32), a match duration of 50 minutes and an arrival lead of 70 minutes.

Event variants (VAR-11): only «Herren KF 3. Liga», the first men's team, makes a **call-up** on its match days; all other teams work with the responses alone. The automatic departure is on everywhere, so the match days from swiss unihockey get their meeting time by themselves as soon as they are looked at.

Special line-ups (LIN-13): «Herren KF 3. Liga» and «Damen KF 1. Liga» each have «Überzahl 1» (three places: «Center», «Flügel links», «Flügel rechts»), «Überzahl 2» (the third place empty) and «Unterzahl» (two places without a position).

Driving (DRV-18): the adults can drive with 5 places; the players of the six junior teams cannot. One player of the men has 7 places, one of the women 4, and one of the women cannot drive.

### People

The key for `/dev-login` is the first name in lower case (`petra`, `reto`, `luca`, …). `/dev-login` lists everyone once by name; «Oft gebraucht» pins Alex (admin), Reto (coach), a player of «Herren KF 3. Liga» and Petra (coach and player); there is nobody without a team (E-112).

| Key | Name | Role |
|---|---|---|
| `alex` | Alex Admin | Admin |
| `reto` | Reto Amrein | Coach of Herren KF 3. Liga and Herren KF 4. Liga II |
| `bruno` | Bruno Felder | Coach of Herren KF 4. Liga II |
| `petra` | Petra Keller | Coach of Damen KF 1. Liga, player in Damen KF 3. Liga II (dual role) |
| `monika` | Monika Stalder | Coach of Damen KF 3. Liga II |
| `marc` | Marc Huber | Coach of Junioren A |
| `ruth` | Ruth Meier | Coach of Junioren B |
| `thomas` | Thomas Egli | Coach of Junioren C and Junioren D |
| `daniela` | Daniela Koch | Coach of Junioren D and Junioren E |
| `nadia` | Nadia Lang | Coach of Juniorinnen B |

Players: the four adult teams have 12 each (Linie 1 and Linie 2 with four, two goalies, two without a line), the six junior teams 8 each (three, three, one goalie, one without a line). Two players of «Herren KF 3. Liga» (`luca`, `noah`) also play in «Herren KF 4. Liga II». In total 106 people.

### Events

- **Practices:** every team trains once or twice a week from 17.08.2026 to 30.04.2027 (Christmas break 21.12.–03.01.) in «Oberstufenschulhaus Beromünster». The men's teams share the Tuesday practice, the two women's teams share three practices (series 03, 04 and 11, E-117): **Monday 19:00–20:30** (series 03; «Damen KF 3. Liga II» is expected, «Damen KF 1. Liga» is invited without obligation, «freiwillig», TER-15; no pre-training), **Thursday 20:20–21:50** (series 04; «Damen KF 1. Liga» is expected, «Damen KF 3. Liga II» is invited; **pre-training «Joggen» at 20:00**) and **Friday 19:15–20:45** (series 11; both expected; **pre-training «Kraft & Stabilität» at 19:00**). Of an invited team only a few responded. The pre-training (TER-29, TER-30) is stored on the series (`pre_training_title`, `pre_training_time`) and on each of its events (`pre_training_title`, `pre_training_starts_at`), set by `SeedPreTrainings` after the seed. Of the people who are «dabei» at a practice with a pre-training about six in ten are at the pre-training too, two in ten are not and two in ten have not said yet (`response.pre_training_status`, ANM-14; the same people after every load). The next Tuesday practice of the men is changed the same way for this one event: «Herren KF 3. Liga» is expected, «Herren KF 4. Liga II» is invited. Practices of the last four and the next two weeks have responses; the Thursday practice of «Herren KF 3. Liga» and the Monday practice of the women (series 03) record attendance, with records for the last eight weeks (statistics, F-15).
- **Match days from swiss unihockey** (linked teams): loaded in the background right after the start, visible a few seconds later. They start with the usual meeting point and no meeting time, so their timeline shows a suggested departure (TML-04).
- **Match days entered by hand** («Herren KF 4. Liga II», events `40000000-0000-4000-8000-00000000000N`, N = 1 to 8): Sundays 9, 6, 3 and 1 weeks ago and in 1, 4, 7 and 10 weeks, two matches each, in real halls of the league with invented opponents. The past ones have a meeting time, results and two cars each (Bruno Felder drives most often); the next one has a meeting time, a draft call-up, a full car, a car with free seats and players without a seat; the later ones have only the usual meeting point.
- **Vereinsessen:** an event of the type «Anderes» for the adult teams, on a Friday about three weeks from now.
- **Teamessen:** an event of the type «Anderes» of «Damen KF 1. Liga» on the Friday of next week, 19:00–22:00, without a place, **pinned** by Petra Keller (TER-26), so that its players and Petra see it on their start page. ID `UUID.nameUUIDFromBytes("teamessen-damen")`.

### Mocked swiss unihockey

Without a setting nothing in the club data set asks swiss unihockey (E-275): team list, match lists, table, reports, line-ups, competitions, «Direktbegegnungen» and earlier seasons come from a mock (`swissunihockey/mock`). `STV_SU_LIVE=true` switches to the real interface; on Fly.io it is a GitHub variable ([deployment.md](deployment.md)). Production ignores the setting.

- **Groups:** each of the ten teams, with its real team ID, plays in a group of ten (adults) or eight (juniors). Clubs and halls are real; pairings, results and **all names of players are invented**. Opponents have the team IDs 990101 to 991007, those of «Damen KF 1. Liga» their real ones.
- **Season:** everybody plays everybody twice, on nine or seven Sundays from September to April, two matches per team on a day, the whole group in one hall. Once the group plays in the home hall. «Herren KF 3. Liga» and «Damen KF 1. Liga» also have a cup match at the end of August. Seasons from 2022/23 on exist.
- **Clock:** matches, dates and results are fixed by season and group; the clock only decides what is visible. A match has result, report and line-up 50 minutes after its start, and the table follows. To try out a match day set the clock, e.g. `PUT /api/test/clock` with `{"now":"2027-01-17T13:00:00+01:00"}`. In summer the finished season has its final table; from June on the next one is listed, unplayed.
- **Special cases:** the group of «Damen KF 1. Liga» has one forfeit (5:0, no report) on its second match day; «Junioren A» have one match on the fifth that is cancelled 14 days before and then missing in the list. The best scorer of every team wears another number in every second season.
- **Match IDs** are `7SSGGNNN` (season, group, number), far above the real ones, and never change, so a database that keeps its data stays consistent from day to day.
- **Changing the source of a kept database:** at the next start the imported matches of the other source are removed with their match days (and the responses, call-ups and cars on them), the kept answers of swiss unihockey are emptied and the matches of the new source are loaded. Match days entered by hand stay, and so does one with a match somebody added.

### What is prepared for the warnings

After loading, «Damen KF 1. Liga» is changed and synced once more, so that the warnings of SUH-12 are visible without waiting for swiss unihockey to change something:

- the first match of its next match day shows «Von swiss unihockey geändert» with the time (30 minutes earlier before) and the opponent («UHC Beispiel (alter Gegner)» before), until a coach clicks «Gesehen»;
- an invented third match «Unihockey Erfunden» is marked «swiss unihockey liefert dieses Spiel nicht mehr».

### Achievements

Switched on since the start of the season 2026/27, so that what the data set holds counts (ERR-06). «Junioren E» takes no part (ERR-78), Livia Zemp (`livia`, Damen KF 3. Liga II) has switched the achievements off for herself (ERR-79); in the same team Julia Suter (`julia`) shows her initials and Chiara Steiner (`chiara`) a photo, a drawn face (ERR-81). The six junior teams are marked as junior teams (ERR-03). «Damen KF 1. Liga» and «Damen KF 3. Liga II» have picked the look «Kuuuchen» for the tenth goal and have the proposed names for the opponents they beat (ERR-35, the list in [19-achievements.md](requirements/19-achievements.md)). «Herren KF 3. Liga» has every «Löli» switched on. Where no coach of a team came to a practice of the last four weeks (without the ones with an attendance check), a coach gave a player who came the special permission for it two days before, so that somebody led it and has «Chefin vom Dienst / Chef vom Dienst» (ERR-30). Once the match days of the two women's teams are loaded from swiss unihockey, eight of ten of their members have answered «dabei» to each one that is over: who was at a win has the banner of that opponent, with its own icon, and its gadget, e.g. the «Sonnenmaske» for Wild Goose (ERR-35). Without swiss unihockey there are no such match days and no such gadgets to see, except on the overview of what gives which gadget (ERR-77). Everybody has a made-up answer series (levels 0 to 6, the short steps, some with a higher one of them reached once), always the same for the same person: the previews are for people, and nothing that is hard to get shall show there (E-246); the awards themselves come from the responses, matches and cars of the data set when a person opens the app, so the first visit tells of them with one banner and marks them as new. The points come from those awards. Two of three were given a few cheap gadgets of the shop (bought for 0 points, up to 50 points each in the shop) and wear them, a colour, something for the head, the face or the hand and parts of the stick, always the same for the same person; the others wear what belongs to their level. Every shelf is the plain one.

### Without swiss unihockey

Only with `STV_SU_LIVE=true`: if swiss unihockey cannot be reached while loading, the linked teams have no match days, their links say «Letzter Abgleich am … fehlgeschlagen» and coaches and admins see the hint on the start page (SUH-13). Everything else works, including driver list, timeline and season plan of «Herren KF 4. Liga II» (routes need the routing service; without it the kilometres can be entered by hand, DRV-07).
