# 06 · swiss unihockey connection

Where possible, match days should be filled with the match data from swiss unihockey instead of being entered by hand.

Status legend: see [README](../../README.md#requirement-status).

## Requirements

| ID | Requirement | Status |
|---|---|---|
| SUH-01 | Where possible, the match data is taken from swiss unihockey. | Decided |
| SUH-02 | A coach or an admin links a team to the corresponding team at swiss unihockey, in a dialog that offers the teams of the club at swiss unihockey («Team verknüpfen»). The team ID can also be typed by hand. Linking loads the matches and the league right away. (Changed with E-84: before, only admins linked, by typing the ID.) | Decided |
| SUH-03 | The matches of the season are imported and synced daily. | Accepted |
| SUH-04 | Matches of the same team on the same day in the same hall are combined into one match day (tournament format, see [05](05-match-days-call-up.md)). | Assumption |
| SUH-05 | If an imported match changes (date, time, location), the match day is updated and everyone affected is notified. | Accepted |
| SUH-06 | Meeting point, notes, responses and call-up are our own data. The sync never overwrites them. | Accepted |
| SUH-07 | The Google Maps link of the venue is set automatically for imported match days. | Accepted |
| SUH-08 | Results are taken over after the match, if they are provided. | Assumption |
| SUH-09 | If the interface cannot be reached or returns unexpected data, the app keeps working normally. The sync is retried later. | Assumption |
| SUH-10 | Match days entered by hand are not touched by the sync. | Accepted |
| SUH-11 | A link applies to one season. A team can have several links in a season, and other ones in the next season: the team at swiss unihockey changes from season to season. The sync takes the matches of all links; a team at swiss unihockey belongs to at most one team per season. The league page shows the first link. | Decided (several links), Assumption (league of the first link) |
| SUH-12 | If swiss unihockey changes a match (time, hall, opponent, home/away) or no longer delivers it, coaches and admins see a warning on the match day: in the event list, in the overview and on the match itself with the values before and after. The change is applied right away (SUH-05); the warning stays until a coach of the team or an admin marks it «Gesehen». A match that swiss unihockey lists as «Abgesagt» counts as no longer delivered. A match day left without matches because all of them moved to other existing match days stays, says where they went and counts as a warning in the event list until a coach cancels or deletes it (E-142). | Decided |
| SUH-13 | If the last sync of a link failed, the app says so: on the link («Letzter Abgleich am … fehlgeschlagen») and as a hint on the start page of coaches and admins. Everything else keeps working (SUH-09). | Decided |
| SUH-14 | Responses of swiss unihockey can be cached for a while (`STV_SU_CACHE_DIR`, `STV_SU_CACHE_TTL`), so that restarts in development do not ask the free interface each time. Off in production. | Assumption |
| SUH-15 | People are never synced with swiss unihockey: players and coaches are managed in the app only. | Decided |
| SUH-16 | The page «swiss unihockey» (`/swissunihockey`, tile on the start page; changed with E-116) opens the overview of the current team right away: league and group, table, upcoming matches and latest results as loaded from swiss unihockey, with «Auf swissunihockey.ch ansehen» to the team page there. The current team is the first own team of the season (as a player first, then as a coach, like `/fahrerliste`, DRV-24); admins without a team start with the first team by name. Whoever has several teams (coaches and admins: every team of the season) switches with «Team»; the choice is in the URL (`?team=<id>`). If the team is not linked, the page says so and how to link it: coaches of the team and admins get «Team verknüpfen», which opens the dialog (SUH-02) right there; everyone else reads «Frag deinen Coach oder einen Admin.» Coaches and admins unlink, add links and sync under «Verbindung verwalten» on the same page (SUH-02, SUH-11). `/teams/:id/liga` shows the same overview for one team. | Decided (Cyrille, 28.11.2026), Assumption (which team is current, the switch) |
| SUH-17 | «Teamvergleich» (`/teams/:id/vergleich/:suTeamId`): the own team and one opponent of its league table side by side, for preparing a match. It opens from the other teams of the table and from the matches on the page «swiss unihockey» and the league page, and from the matches of a match day («Teamvergleich» next to the rank of the opponent). It shows, from swiss unihockey: the two rows of the table with goal difference and points per match; the next match between the two with the link to the match day; the form (last five matches, the run of equal outcomes); the balance of the season over all, home and away matches (cup included) with the highest win and loss; goals scored and conceded per match and per period; who scores (goals, assists, points, goals in the last three matches; at most ten per team, the opponent first), counted from the match reports, with the number of matches that have one; each with first name, surname and jersey number from the line-ups of the matches: «Nr.» is the number of the latest match, and whoever wore another one in this season is marked «vorher Nr. <n>»; no number and only the name of the report («A. Muster») if no line-up has the player or if two players of the team fit that name; the matches between the two over the seasons («Direktbegegnungen») with their balance; the teams both have played in this season with the results of both; who scores first and what becomes of it, and the penalties per match; all results and the next matches of the opponent; the latest five seasons of both teams (league, rank, playoff, cup); the link to the opponent at swissunihockey.ch. «Gegner» switches to another team of the table. Everyone who may see the team sees its comparisons. The data of the opponent is loaded when a comparison is opened and kept (match list three hours, a report with goals and a line-up for the season, the rest twelve hours to seven days), so the first view takes a moment; people are still not synced (SUH-15): the names come from the match reports and are only shown. If swiss unihockey is not reachable, the comparison shows what is known and says that a part is missing (SUH-09). | Decided (Cyrille, 29.11.2026: «a jump to the team comparison with a lot of useful information for the match preparation; rather too much, we cut afterwards»; jersey numbers: «add the jersey numbers of the players, and mark a change if there are several»), Assumption (which figures, how long data is kept, how a change is marked) |

## What is known about the interface

As of 21.11.2026, checked live against the real interface.

- **Free:** `https://wc.swissunihockey.ch`, the interface of the official web components. No key. Only some endpoints are allowed: `/seasons`, `/clubs`, `/clubs/:id/statistics`, `/teams` (by club), `/teams/:id`, `/teams/:id/statistics`, `/groups`, `/games` (modes `team`, `club`, `list`, `current`, `direct`), `/games/:id`, `/games/:id/summary`, `/rankings`, `/cups`. The app uses this address by default (E-83).
- **Partners:** `https://office.swissunihockey.ch/api/legacy` with key and secret (token from `POST /api/legacy/bo/session/auth`). Needed for leagues, match events, players, top scorers, national players and the official calendar. Access is requested from the IT of swiss unihockey (`it@swissunihockey.ch`). The app does not need it.
- **Old address:** `https://api-v2.swissunihockey.ch/api` answers every data endpoint with 401, although its documentation still calls them public.
- Teams of a club: `GET /teams?mode=by_club&season=…&club_id=…`, a «dropdown» with `entries[].text` and `entries[].set_in_context.team_id`. The club is «Eintracht Beromünster», club ID `417058`, with ten teams in 2026/27.
- Matches of a team: `GET /games?mode=team&team_id=…&season=…&games_per_page=500`. One row per match: date and time, hall and town with the coordinates of the hall (`link.x`, `link.y`, no map address), home team, away team, result. Cancelled matches have «Abgesagt» instead of date and time and «???» as the hall.
- League table of a team: `GET /rankings?team_id=…&season=…`. The title is e.g. «Tabelle Damen KF 1. Liga Gruppe 2 2026/27 per 21.11.2026»; the app reduces it to league and group. Every row names its team (`data.team.id`), so the match list of every opponent can be fetched the same way.
- A match that is running has a score with a star («0:0*») in the match list; it is no result yet (checked on 29.11.2026).
- Report of a finished match: `GET /games/:id/summary`. One row with the title «Heim - Gast 5:1 (4:0, 1:1, 0:0)» (result and periods; matches of two periods are filled up with «0:0»), the subtitle (hall, spectators, referees) and free text: «Tore: 12. A. Muster (L. Beispiel) 1:0. 14. …» (minute, scorer, assist in brackets, running score; «???» for an unknown scorer) and «Strafen: 1mal 2 Minuten gegen <Team>.». Many matches of the lower leagues and of the juniors have no goals in the report. A match that is not finished answers with an error («Only for finished games»).
- Line-up of a team in a match: `GET /games/:id/teams/:index/players`, index `0` for the home team and `1` for the away team (the interface calls the value `is_home`, but `0` is the home team; checked with a match in each direction). Title «Aufstellung <Team>», one row per player with jersey number, position (mostly empty) and first name and surname. A match without a line-up has no rows.
- Earlier matches between two teams: `GET /games?mode=direct&game_id=…&amount=…` («Direktbegegnungen»), over the seasons; the interface takes a match of the two, not two teams.
- Earlier seasons of a team: `GET /teams/:id/statistics`: season, league, rank after the qualification, playoff, cup.
- Not allowed in the free interface: top scorers (`/topscorers`), players (`/players`, `/teams/:id/players` only for NLA, NLB and L-UPL) and match events (`/game_events`). The team comparison therefore counts the scorers from the match reports (SUH-17).
- The season of swiss unihockey 2026/27 has matches from June 2026 (cup).
- The responses are built as generic tables (rows and cells), not as domain objects. Evaluating them therefore needs its own translation layer.

Recorded responses for the tests: `backend/src/test/resources/swissunihockey/live-*.json` (in the match report and the line-up the names of the players and the referee are made up).

Documentation:

- Overview of the APIs: https://api-v2.swissunihockey.ch/api/doc
- Partner interface: https://office.swissunihockey.ch/api/legacy/doc

## State after the batch «club data»

- In production the app talks to the address from `STV_SU_URL` (default `https://wc.swissunihockey.ch`), with the club from `STV_SU_CLUB_ID` (default `417058`).
- In the `dev` profile it does the same with the club data set, and talks to a simulator with the test data set; the `test` profile always uses the simulator ([test-data.md](../test-data.md#data-sets)).
- The sync is described in [states.md](../states.md#match-from-swiss-unihockey).

## Still to check

| Point | Why |
|---|---|
| Terms of use | No terms found for using the free interface directly. Clarify with swiss unihockey whether regular fetching is allowed for a club app (O-23). |
| Opponents outside of the table | The comparison (SUH-17) opens for teams of the league table only. A cup opponent of another group has no team ID in the match list; `GET /games/:id` would name it (O-105). |
| How are match days in tournament format represented? | The interface has no grouping; the app groups by day and hall (SUH-04). Works with the real data of the ten teams. |
