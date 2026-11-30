# Navigation and screens

Map of the UI for humans and agents. The test agent uses it to jump straight to the right place by URL. Whoever changes a route or a fixed test ID updates this file in the same PR.

Status: target state for the core. The column «Feature» states with which feature from the [backlog](../pipeline/backlog.md) a screen arrives. Built are F-00 (foundation: `/anmelden`, `/dev-login`, `/`, `/termine` as empty state, `/profil`), F-01 (`/teams`, `/teams/:id`, `/verwaltung` with people, teams and seasons), F-02 (`/teams/:id/linien`, `/teams/:id` by line), F-03 (`/termine` with filters, `/termine/neu`, `/termine/:id` with details, `/termine/:id/bearbeiten`, `/serien/:id`, `/serien/:id/bearbeiten`), F-04 (responses in `/`, `/termine` and `/termine/:id`, overview by team and line), F-05 (match day in the form with matches, meeting point and Google Maps link; matches, results and call-up status in `/termine/:id`; `/termine/:id/aufgebot`) and F-06 (`/benachrichtigungen`, bell with counter in the navigation). F-14: switch «Präsenz erfassen» in the event and series form, section «Präsenz» in `/termine/:id`, `/termine/:id/praesenz`. F-12: coaches (coach of at least one team in the current season) see «Verwaltung» and manage all teams; delete actions, «Saisons», swiss unihockey and the admin checkbox stay with admins (RR-03, RR-08). F-15: `/statistik`, `/statistik/:personId`, `/profil/statistik`, link «Statistik» in `/termine` (since E-111 a row in `/verwaltung`) and `/teams/:id`, section «Meine Statistik» in `/profil`. F-16: warnings in the overview of `/termine/:id`, in `/termine/:id/aufgebot` and its confirmation dialog, marker «<n> Warnungen» in `/termine`, section «Warnungen» with the minimums in `/teams/:id` (coaches and admins only). F-17: section «Liga» in `/teams/:id`, `/teams/:id/liga`. F-18: «Kalender abonnieren» (since E-109 `/profil/kalender`). F-19: «Benachrichtigungen» (since E-109 `/profil/benachrichtigungen`). F-20: section «Fahrerliste» in `/termine/:id` for match days, `/fahrten`, «Fahrten ansehen» (since E-109 in `/profil/fahren`). E-94: part «Was im Kalender erscheint» in «Kalender abonnieren». E-109: `/profil` is a hub: who you are in the club, the groups «Meine Saison» and «Einstellungen» with one row per page and its current state, «Darstellung», «Abmelden»; the settings moved to `/profil/benachrichtigungen`, `/profil/kalender` and `/profil/fahren`. E-95: checkbox «Grund bei «nicht dabei» verlangen» in the dialog of a variant; with it, «nicht dabei» asks for the reason first. E-96: «Sonderberechtigungen» in «Angaben» of `/termine/:id` and as a section of `/serien/:id`. E-110: `/verwaltung` is a hub like the profile: «Meine Teams» (coaches) with direct actions per team, «Verein» with one row per page and its state; `/verwaltung/teams/:id` is split into the areas «Mitglieder», «Termine» and «Einstellungen» (`?bereich=`); «Teams verwalten» is called «Alle Teams»; `/verwaltung/personen` has a toolbar and a count.

## Navigation

- **Mobile:** bottom navigation with «Start», «Termine», «Teams», «Profil». Admins and coaches also see «Verwaltung» (F-12).
- **Desktop (from 1024px):** the same entries as a side navigation on the left.
- **Notifications (F-06):** its own link in the navigation, outside the list of main entries. On mobile a round bell at the top right in a fixed header, the content scrolls underneath (name «Benachrichtigungen», label for screen readers only); from 1024px an entry «Benachrichtigungen» above «Start». With unread notifications it shows the number (`notifications-counter`), and the name then reads e.g. «Benachrichtigungen 2 ungelesen». The counter is reloaded on every page change.
- **Desktop, coaches (E-92):** below the main entries a list «Meine Teams verwalten» (`nav-manage-teams`) with one entry «<Team> verwalten» per team the person coaches in the current season (`nav-manage-team-<id>`, to `/verwaltung/teams/:id`). Not on mobile.
- The active entry has `aria-current="page"`.
- The navigation is a `nav` with `aria-label="Hauptnavigation"`.
- Order: «Start», «Termine», «Teams», «Profil», («Verwaltung»). Page title in the browser: «<Seite> · STV Bero».

```mermaid
flowchart LR
    Login["/anmelden"] --> Start["/ Start"]
    DevLogin["/dev-login (dev/test only)"] --> Start
    Start --> Events["/termine"]
    Start -->|Attendance tile| Events
    Start -->|next event| Detail
    Events --> Detail["/termine/:id"]
    Detail --> CallUp["/termine/:id/aufgebot (coach, match day)"]
    Detail --> AttendanceCheck["/termine/:id/praesenz (coach, check on, from the start)"]
    Detail --> EditEvent["/termine/:id/bearbeiten (coach)"]
    Events -->|pencil on a card| EditEvent
    Admin -->|Verein: Statistik| Statistics["/statistik (coach)"]
    Statistics --> PersonStatistics["/statistik/:personId (coach)"]
    Events --> NewEvent["/termine/neu (coach)"]
    EditEvent --> Series["/serien/:id (coach)"]
    Series --> EditSeries["/serien/:id/bearbeiten (coach)"]
    Start --> Teams["/teams"]
    Teams --> Team["/teams/:id"]
    Team --> Lines["/teams/:id/linien (coach)"]
    Team --> League["/teams/:id/liga"]
    League -->|match in the app| Detail
    Team --> Statistics
    Start --> Profile["/profil"]
    Profile --> MyStatistics["/profil/statistik (player)"]
    Profile --> Absences["/profil/abwesenheiten"]
    Profile --> ProfileNotifications["/profil/benachrichtigungen"]
    Profile --> ProfileCalendar["/profil/kalender"]
    Profile --> ProfileDriving["/profil/fahren"]
    ProfileDriving -->|Fahrten ansehen| Trips["/fahrten"]
    Start -->|tile Fahrerliste| Plan["/fahrerliste → /teams/:id/fahrerliste"]
    Start -->|tile swiss unihockey| Su["/swissunihockey"]
    Start -->|tile Teamanalyse| Ana["/teamanalyse → /teams/:id/analyse"]
    Detail -->|Zur Fahrerliste| Plan
    Su --> League
    Su -->|team of the table, opponent of a match, Anderes Team analysieren| Analysis["/teams/:id/analyse/:suTeamId"]
    League --> Analysis
    Detail -->|Teamanalyse at a match| Analysis
    Detail -->|Fahrten der Saison| Trips
    Start --> Notifications["/benachrichtigungen"]
    Notifications -->|click| Detail
    Start --> Admin["/verwaltung (admin, coach)"]
    Admin --> People["/verwaltung/personen"]
    People --> NewPerson["/verwaltung/personen/neu"]
    People --> PersonDetail["/verwaltung/personen/:id"]
    Admin --> ATeams["/verwaltung/teams (Alle Teams)"]
    ATeams --> ATeam["/verwaltung/teams/:id (Mitglieder)"]
    Admin -->|Meine Teams| ATeam
    Admin -->|Meine Teams: Termine überarbeiten| Rework["/termine/ueberarbeiten?team=:id"]
    Admin -->|Meine Teams| Lines
    Admin -->|Meine Teams: Fahrerliste| TeamPlan["/teams/:id/fahrerliste"]
    ATeam -->|Bereich| ATeamEvents["?bereich=termine"]
    ATeam -->|Bereich| ATeamSettings["?bereich=einstellungen"]
    ATeamEvents -->|Termine überarbeiten| Rework
    ATeam -->|Team ansehen| Team
    Admin --> Assignment["/verwaltung/zuteilung"]
    Admin --> Seasons["/verwaltung/saisons (admin)"]
    Seasons -->|view teams| ATeams
```

## Routes

| Route | Screen | Who | Content | Feature |
|---|---|---|---|---|
| `/anmelden` | «Anmelden» (login) | everyone | Login (method open, O-01). In test mode link «Zur Anmeldung im Testmodus». `?ziel=` is passed on | F-00 |
| `/dev-login` | «Testmodus-Anmeldung» (test mode login) | only `dev`/`test` (development build) | Seed persons (`GET /api/test/persons`); one click logs in and leads to `?ziel=` or `/`. Since E-112: one compact line right under the intro, «Datensatz: Testdaten · Vereinsdaten laden» (the current data set as text, a text button for the other one, the explanation as tooltip); the group «Oft gebraucht» with tiles chosen by role in both data sets (admin, coach, a player of that coach's team, a coach who also plays, a person without a team), each «<Name>» and why («Coach Team 1, Spielerin Team 2»); then «Alle Personen»: one list, everybody once by name with a muted line of teams and roles, search «Person suchen» by name (`?suche=`) | F-00, E-112 |
| `/` | «Start» | logged in | Greeting, then one list of cards sorted by date (`start-events`, TER-25, E-113): the practices of the own teams in the week of the next practice that are not over yet (the current week, otherwise the next one with practices; without the practices that are voluntary for the person, E-196), the next match day whenever it is (AUF-35, `next-match-day`) and pinned events (TER-26, marker «Angeheftet» `event-pinned`); cancelled events left out. Above the first practice «Diese Woche», «Nächste Woche» or «Woche vom 30.11.» (`start-week`), above the match day «Nächster Spieltag». Every card: title, «Di 17.11. · 18:30–20:00», place, teams, counts, «Meine Antwort»; the pencil for those who may edit (`event-edit-<eventId>`). Of these events only the ones the person has not answered yet show (E-202); a card leaves the list a moment after its answer is complete. All answered: one card «Alle Termine beantwortet» with a tick (`start-done`). Empty: «Keine kommenden Termine» (`start-empty`). Link «Alle Termine», tiles depending on role, two in a row at every width with large icons (E-202). From 1024px two cards side by side | F-00, F-04, F-13, E-113, E-114, E-202 |
| `/termine` | «Termine» (events) | logged in | Title row with the actions as icon links (44px, name in `aria-label` and `title`, E-111): «Kalender» to `/termine/kalender` (KAL-01); coaches and admins also «Überarbeiten» (TER-21) and «Termin erfassen» (primary). No link «Statistik» since E-111 (it is in `/verwaltung`). Upcoming events of all own teams by month, switch «Kommend»/«Vergangen» (`nav` «Ansicht», `?ansicht=vergangen`), then one row of chips (group «Filter», scrolls sideways at 375px): «Zusatzinfos» (`extras-filter`, name «Zusatzinfos der Trainings anzeigen», on by default; off: `?zusatzinfos=aus`, the cards of practices show «Di 24.11. · 20:00–21:30» as text (`event-when`) and neither time bar nor place nor teams, TER-36), «Freiwillige» (`optional-filter`, TER-17, only if there are voluntary events) and the group «Teams» with one checkbox chip per team (`team-chip-<teamId>`, E-111): the own teams are on by default; coaches and admins choose from all teams of the season and then see their events (F-12); several can be on (`?teams=<id>,<id>`, the old `?team=<id>` is still read); the last team that is on cannot be switched off; no team chips for a person with one team only. From F-04 own response can be changed directly, only on events of own teams (events of other teams show no «Meine Antwort», F-12). Since E-105 every event is a card like on the start screen (`event-card-<eventId>`, `data-tag` with the colour of its kind): title, «Di 24.11. · 20:00–21:30», place, teams, chips (`event-pinned` «Angeheftet» TER-26, `event-status`, `event-warnings`; the name of the event variant and «Freiwillig» are no chips any more, E-195), the counts as a scoreboard (`event-counter`), «Meine Antwort». An event that is voluntary for the person is titled «Freiwillig: <Titel>» and closed (`data-collapsed="true"`): only the title, «Do 19.11. · 19:00–20:30» (`event-when`) and the counts; the button «Mehr anzeigen» (`event-expand-<eventId>`, name «Mehr anzeigen: <Karte>», `aria-expanded`) opens it and becomes «Weniger anzeigen» (TER-17); for coaches, admins and people with a special permission for the event or its series a pencil at the end of the chip row (`event-edit-<eventId>`, «<Titel> <Datum> <Beginn> bearbeiten», to `/termine/:id/bearbeiten`, E-111) | F-03, F-04, E-105, E-111 |
| `/termine/:id` | «Termin» (event) | members of the teams involved, coach, admin | Under the time bar the place (`event-place`, with «In Google Maps öffnen» `event-place-map` where there is a link, E-181). Details (date, time, teams, location, meeting point, response deadline, notes, series), status «Abgesagt: <Grund>» or «verschoben», coaches: «Termin bearbeiten», «Serie ansehen». Below the title the chips (variant, «Angeheftet» `event-pinned` for everybody) and, for whoever may edit, «An Startseite anheften» / «Nicht mehr anheften» (`event-pin`, `data-pinned`; status message, TER-28, E-114). From F-04: own response, overview by team and line, coach block. For a match day from F-05: matches, own call-up status. From F-14 with the switch «Präsenz erfassen» on: coaches and admins see the section «Präsenz» (before the start only «Die Präsenz lässt sich ab Beginn des Termins erfassen.», from the start «Noch keine Präsenz erfasst.» / «Präsenz ist erfasst.» and the link «Präsenz erfassen» / «Präsenz korrigieren»); players with a recorded value see «Deine Präsenz» . For a match day from F-20 the section «Fahrerliste» (`driver-list`, below the matches): without meeting point or venue only «Die Fahrerliste ist bereit, sobald Treffpunkt und Spielort erfasst sind. Es fehlt: …» (coaches also «Ergänze die Angaben unter «Termin bearbeiten».»); otherwise «Strecke» (route, distance and driving time, chips «von Hand erfasst» and «Fahrzeit angepasst», «So wird die Fahrzeit berechnet», credit per car; coaches and admins: «Kilometer erfassen», «Fahrzeit anpassen», «Automatisch berechnen», «Strecke neu berechnen»), then «Autos» with only «<n> Plätze für <m> Personen» (`driver-seat-summary`, without those who travel on their own) and the button «Plätze zuweisen» (`driver-assign`, everyone of the team) that opens the cars as bubbles (`seat-board-<eventId>`, DRV-32: tap a person, then «<Vorname> hier einsteigen»; «<Name> austragen» with a question if the car has passengers; seats per car; «Fahrerin oder Fahrer hinzufügen»; «Alle verteilen»), «Reist individuell an» (list, «Ich reise individuell an»), «Zur Fahrerliste» (`driver-plan-link`) and «Fahrten der Saison». Cancelled: notice, no credits, the cars only to look at («Autos zeigen»). Feedback as `role="status"` (E-98). Opened from an e-mail or a push with `?benachrichtigung=<notification id>`: that notification is marked as read and the parameter is removed from the address (E-139) | F-03, F-04, F-05, F-14, F-20 |
| `/termine/kalender` | «Kalender» (calendar view) | logged in | Links «Abwesenheiten» and «Liste». The row of team chips of `/termine` (`calendar-teams`, group «Teams» with one checkbox chip per team `calendar-team-<teamId>`, `?teams=<id>,<id>`, at least one stays chosen, E-187): players their own teams, coaches and admins all teams of the season; «Liste» keeps the chosen teams. Card with the month (`h2` «November 2026», `‹`/`›` «Vorheriger Monat»/«Nächster Monat», «Heute», `?monat=`), a table Mo–So, one link per day (name «Di 17.11.: 2 Termine[, abwesend]», `aria-current="date"` on the chosen day, `?tag=`). Card of the chosen day: «Du bist abwesend: …» and the events with time, place, teams, variant and the own response; an event over several days is on each of its days with «Fr 18:00 – So 14:00» (E-158), a practice begins with its pre-training (TER-31). Players see only their teams («Keine Berechtigung» otherwise) | KAL (E-93) |
| `/termine/ueberarbeiten` | «Termine überarbeiten» (TER-21) | admin, coach (others «Keine Berechtigung») | Link «Alle Termine», select «Team» (`?team=<id>`, default the first team one coaches), notice «Hier passt du die Termine eines Teams an. Änderungen gelten immer nur für kommende Termine …» (`rework-intro`). Card «Trainings und Serien» (`rework-series`, «Neue Serie» `rework-new-series` with form `series-new`) with one card per series (`series-card-<seriesId>`: rule, place, period, chip `series-upcoming` «12 kommende Termine · nächster Do 19.11.», exceptions; «Serie ansehen», «Ändern» `series-change-<id>` with «Auswirkung prüfen» `series-check`, preview `series-preview` (`data-state` `ok`/`warn`) and «Änderungen übernehmen» `series-apply`; «Ausnahme hinzufügen» `series-holidays-<id>` with the fields «Von», «Bis», «Grund, z.B. Herbstferien» (errors at the field, as on the series page, E-183) and the dialog «Ausnahme hinzufügen?» (how many events go, E-167); «Serie beenden» `series-end-<id>` with «Weiter» `series-end-check-<id>` and the dialog «Serie beenden?» `series-end-dialog`; changed by someone else since the page was loaded: the message of the 409 with «Aktuellen Stand laden» `series-conflict-reload`, TER-35). Card «Nächste Einzeltermine» (`rework-single`, «Bearbeiten» per event, «Neuer Termin»). Card «Spieltage» (`match-day-settings`). The swiss unihockey section. Disclosure «Terminvarianten» (`rework-variants`) | E-101 |
| `/termine/neu` | «Termin erfassen» (create event) | coach, admin | Choice «Einzelner Termin» / «Serie (jede Woche)» (`?art=serie`), type (Training, Spieltag, Anlass), title, date or weekday and period, start, end, for a single event that is no match day «Enddatum» (`event-endDate`, by default the day it begins; switch `multiDayEvents`, E-170), teams (checkboxes), location, Google Maps link, notes, response deadline, checkbox «Präsenz erfassen» (off by default, F-14). For «Spieltag»: location is called «Spielort», group «Treffpunkt» (time, place), group «Spiele» with one group «Spiel n» each (opponent, start time, «Heim oder auswärts», «Spiel n entfernen») and «Spiel hinzufügen» | F-03, F-05 |
| `/termine/:id/bearbeiten` | «Termin bearbeiten» (edit event) | coach (any team), admin | Change details, postpone (other date or other time), «Termin absagen» (dialog with reason). For admins «Termin löschen» (`event-delete`, dialog «Termin löschen?» `event-delete-dialog`, RR-08, E-168): only while nobody has responded, otherwise the message of the 409. For series events notice «gilt nur für diesen Termin». Switching «Präsenz erfassen» off while attendance is recorded asks «Präsenz ausschalten?» («Ausschalten und speichern», «Abbrechen»; F-14). Match day: matches as when creating; matches from swiss unihockey read-only; if swiss unihockey no longer delivers a match, it shows «swiss unihockey liefert dieses Spiel nicht mehr.» and the button «Spiel <n> entfernen» (#44). Changed by someone else since it was loaded: above the buttons the message of the 409 «Jemand hat diesen Termin in der Zwischenzeit geändert. …» (`event-conflict`) with «Aktuellen Stand laden» (`event-conflict-reload`); what was typed stays until then (TER-35, E-177) | F-03, F-05 |
| `/termine/:id/aufgebot` | «Aufgebot» (call-up) | coach (any team), admin (otherwise «Keine Berechtigung»; not a match day: «Nur ein Spieltag hat ein Aufgebot.»; a match day whose variant makes no call-up: «Für diese Terminvariante gibt es kein Aufgebot. Es zählen die An- und Abmeldungen.», VAR-06) | Status (`call-up-status`, `call-up-count`), selection grouped by lines (one group each with the group name, checkbox with the player's name, response status and comment next to it), a draft saves immediately (feedback «<Name> ist aufgeboten.»), «Veröffentlichen» with confirmation. A published call-up collects the changes (`call-up-changes`: «2 Änderungen sind noch nicht gespeichert.», «Änderungen speichern und mitteilen», «Verwerfen»); saving asks «Änderungen mitteilen?» naming who is added and removed (E-152); leaving with unsaved changes asks (`leave-dialog`, E-153). Coaches are not in the selection (AUF-28). Cancelled or past: read-only | F-05 |
| `/termine/:id/praesenz` | «Präsenz erfassen» (attendance check) | coach (any team), admin (otherwise «Keine Berechtigung»; check off, cancelled: «Für diesen Termin lässt sich keine Präsenz erfassen.»; before the start: «Die Präsenz lässt sich ab Beginn des Termins erfassen.») | State (`attendance-state`: «Noch keine Präsenz erfasst.» or «Zuletzt gespeichert von <Name> am <Datum> <Zeit>.»), players of the involved teams by team (`h3` with the team name, teams by name as in the overview) and within the team by line (`h4` with the group name; a player in two teams appears in both, with one status), each with response status, comment and a radio group «Präsenz von <Name>» with «anwesend», «abwesend», «entschuldigt». Preselection: «dabei» → «anwesend», otherwise «abwesend». Summary «4 anwesend · 3 abwesend · 0 entschuldigt», «Noch nicht gespeichert.» after changes, button «Präsenz speichern» (feedback «Die Präsenz ist gespeichert.»). Leaving with unsaved choices asks first (`leave-dialog`, E-153). Archived season with recorded attendance: read-only, «Die Saison ist abgeschlossen. Die Präsenz lässt sich nur noch ansehen.», choices disabled, no button (E-155). Coaches are not in the list (PRS-05) | F-14 |
| `/serien/:id` | «Serie» (series) | members of the teams of the series, coaches and admins (coaches and admins with editing) | Rule, period, «Termine angelegt bis …» (`series-events-until`, while the series runs on beyond it), teams (all teams of the series, including those one is not in), response deadline, exceptions (list and form «Ausnahme hinzufügen», which first asks in the dialog «Ausnahme hinzufügen?» `series-dialog` how many events go; for admins «Entfernen» `exception-remove-<id>` per exception with the dialog «Ausnahme entfernen?», E-167), link «Serie bearbeiten», «Serie beenden» (`series-end`, «Weiter» `series-end-check`, dialog «Serie beenden?» `series-dialog`, TER-20, E-169), section «Sonderberechtigungen» (RR-10, E-96) | F-03 |
| `/serien/:id/bearbeiten` | «Serie bearbeiten» (edit series) | coach (any team), admin | Like «Termin erfassen» as a series; applies to future events (TER-08), also the switch «Präsenz erfassen» (PRS-01). The button «Auswirkung prüfen» (`event-save`) first shows the preview `series-preview` as on the series card (TER-19); then it reads «Änderungen übernehmen» and saves. Changing a field drops the preview (E-165). Changed by someone else since it was loaded: `event-conflict` as on «Termin bearbeiten» (TER-35) | F-03, F-14 |
| `/statistik` | «Statistik» (statistics) | coach (any team), admin (otherwise «Keine Berechtigung») | Subtitle «Team 1 · Saison 2026/27». Filters (`statistics-filter`, all in the URL): select «Team» (`?team=`, all teams of the season), date fields «Von» (`?von=`) and «Bis» (`?bis=`, default the whole season, button «Ganze Saison» when changed), select «Art» («Alle Termine», «Trainings» `?art=training`, «Spieltage» `?art=spieltag`). Card with the period, `statistics-base` («26 Termine im Zeitraum. Die Präsenzquote beruht auf 1 Termin mit erfasster Präsenz.»), hint what counts, select «Sortieren nach» («Name», «Zusagequote» `?sortierung=zusage`, «Präsenzquote» `?sortierung=praesenz`). One card per group (`h2` line, «Goalies», «Ohne Linie») with a table (name «Statistik <Gruppe>», scrolls sideways in a focusable region of the same name, name column stays visible): row header = name (link to `/statistik/:personId` with the same filters), columns «Termine», «dabei», «nicht dabei», «vielleicht», «offen», «Zusagequote», «kurzfristig abgemeldet», «anwesend», «abwesend», «entschuldigt», «Präsenzquote» (rates «8 %», without base «–»). Card «Teamschnitt» with one row (counts «24.1») | F-15 |
| `/statistik/:personId` | «Statistik» of a player | coach (any team), admin; the person herself (otherwise «Keine Berechtigung») | `h1` name, link «Zur Statistik» (keeps the filters; the person herself without coach rights sees «Zum Profil» instead), filters as above («Team»: the teams she plays in), card `statistics-numbers` (list of the same 11 values as the table, `dt`/`dd`), `statistics-base` («Präsenzquote auf Basis von 1 Termin mit erfasster Präsenz.», «Im Team seit 01.10.2026.» if she joined after the season start), list «Termine im Zeitraum» (`statistics-events`), newest first: link «Training Do 12.11. 19:00» to the event, chips «Antwort: dabei», «kurzfristig abgemeldet», «Präsenz: anwesend» (only where recorded) | F-15 |
| `/profil/abwesenheiten` | «Abwesenheiten» (absences) | logged in | Link «Zum Profil», form «Abwesenheit eintragen» / «Abwesenheit bearbeiten» (Erster Tag, Letzter Tag, group «Grund» with radios «Ferien», «Verletzung», «Anderes», «Bemerkung (freiwillig)» or «Bemerkung» for «Anderes», button «Eintragen»/«Speichern»), list «Deine Abwesenheiten» (`li` named «Ferien 14.12.2026 – 20.12.2026», «2 Trainings abgesagt», «… bearbeiten», «… löschen» with dialog «Abwesenheit löschen?») | ABS (E-93) |
| `/profil/statistik` | «Meine Statistik» (own statistics) | logged in | Same content as `/statistik/:personId` for the own person, link «Zum Profil». Without a team as player: «Du spielst in dieser Saison in keinem Team.» | F-15 |
| `/teams` | «Meine Teams» (my teams) | logged in | Own teams of the current season with own team role (PTF-12), link to `/teams/:id` | F-01 |
| `/teams/:id` | «Team» | members, coach, admin | Coaches and players separate (PTF-07), players by line (lists with the group name, empty groups are missing). Coaches and admins see the link «Linien einteilen» and, in the current season, «Statistik» (to `/statistik?team=<id>`, F-15) and the section «Warnungen» with the fields «Goalies mindestens», «Feldspielerinnen am Spieltag mindestens», «Feldspielerinnen im Training mindestens», «Pro Linie mindestens» (whole numbers 0–99, error «Bitte eine Zahl von 0 bis 99 eingeben.» at the field) and the button «Mindestzahlen speichern» (feedback «Die Mindestzahlen sind gespeichert.», F-16). In the current season the section «Liga» (F-17): linked teams «Tabelle, kommende Spiele und Resultate von swiss unihockey.» and the link «Liga ansehen» (to `/teams/:id/liga`); other teams «Dieses Team ist nicht mit swiss unihockey verknüpft. Darum gibt es keine Ligadaten.», admins also the link «In der Verwaltung verknüpfen» (to `/verwaltung/teams/:id?bereich=einstellungen`). `?saison=<id>` shows another season (archive with notice). Without team membership (and not coach or admin) «Keine Berechtigung» | F-01, F-02, F-12, F-16, F-17 |
| `/teams/:id/liga` | «Liga» (league) | members, coach, admin | League data from swiss unihockey of the current season, from the cache of the daily sync (never live). Section with «<Liga> · <Gruppe>» as heading, «Stand: Mo 16.11.2026, 04:30», «Die Daten werden jeden Morgen neu geladen.»; admins: button «Neu laden» (feedback «Die Ligadaten sind neu geladen.» as `role="status"`, failure as `role="alert"`). swiss unihockey not reachable at the last attempt: notice «swiss unihockey war am <Datum, Zeit> nicht erreichbar. Angezeigt wird der Stand vom <Datum, Zeit>.»; never loaded: «Es sind noch keine Daten von swiss unihockey geladen.» (after a failed attempt also «Der letzte Versuch am … hat nicht geklappt: swiss unihockey war nicht erreichbar.»). «Tabelle» (`table`, columns «Rang», «Team», «Punkte», «Spiele», «Siege», «Unentschieden», «Niederlagen», «Tore»; on a phone rank, team and points are visible, the rest scrolls inside the card; own team bold with a bar and the chip «Unser Team»). «Kommende Spiele» (next five: date · time, «Heim gegen <Gegner>» / «Auswärts bei <Gegner>», hall and place; a match that belongs to a match day in the app is a link to `/termine/:id` with «Zum Spieltag»). «Letzte Resultate» (last five: date, «<Heim> – <Gast> <Resultat>», chip «Sieg», «Unentschieden» or «Niederlage»). Team not linked: «Dieses Team ist nicht mit swiss unihockey verknüpft. …», admins with «In der Verwaltung verknüpfen». Without team membership (and not coach or admin) «Keine Berechtigung» | F-17 |
| `/teamanalyse` | – | logged in | Route of the tile «Teamanalyse» (E-198): sends on to `/teams/<current team>/analyse` (the first own team as a player, then as a coach); without an own team to `/swissunihockey` | SUH-17, E-198 |
| `/teams/:id/analyse/:suTeamId` | «Teamanalyse» (team analysis, SUH-17) | members, coach, admin | A team of swiss unihockey (`suTeamId`: its team ID there) over a time span; on request the own team next to it. Back link «Zurück zu swiss unihockey» (`/swissunihockey?team=<id>`), intro, then the card «Team und Zeitraum»: select «Team» with the teams of the own table («<Rang>. <Team>», the own one «<Rang>. <Team> (unser Team)»; a team from outside of the table stands first with its name; missing without league data), the field «Team-ID oder Link von swissunihockey.ch» with the button «Analysieren» (a link like «…/team-detail/?team_id=428535»; anything without a team ID: «Das ist keine Team-ID und kein Link mit einer Team-ID.» as `role="alert"`), select «Zeitraum» («Letzte Spiele», «Letzte Saisons», «Nur diese Saison») with the number field «Anzahl Spiele» (1–50, 10 without a choice) or «Anzahl Saisons» (1–5, 2 without a choice), the hint «Eine Saison beginnt am 1. September. …», the button «Ohne Cupspiele» (`aria-pressed`, E-201) and, if the own team can be compared, the button «Mit <Team> vergleichen» (`aria-pressed`). Everything is in the URL: the team in the path, `?zeitraum=spiele\|saisons\|saison`, `?anzahl=<n>`, `?cup=aus`, `?vergleich=an`; what is the default is left out. `/teams/:id/analyse` without a team shows the card and «Wähle ein Team oder gib eine Team-ID ein.». While loading «Lädt … Beim ersten Mal dauert es einen Moment.». Sections in this order: the head with rank, name, league and group of the team (a scoreboard panel), the time span («Letzte 10 Spiele», «Letzte 2 Saisons», «Saison 2026/27») and «Stand»; «Tabelle»; «Form» (letters «S», «U», «N» of the last five matches, each with its match as text, and «2 Siege in Folge»); «Bilanz»; «Tore»; «Tore und Assists» (table «Wer bei <Team> trifft»: «Nr.» (jersey number of the latest match), «Name» (first name and surname; a player who changed the number has the chip «vorher Nr. <n>»), «Spiele» (matches played, «–» if the line-ups do not name her), «Tore», «Assists», «Punkte», «Tore/Spiel», «Assists/Spiel»; «Aus den Spielberichten von x von y Spielen.»); «Spielverlauf»; «Spiele von <Team>» (the played matches of the time span); «Nächste Spiele von <Team>»; «Frühere Saisons»; the link «<Team> auf swissunihockey.ch ansehen». The figures stand in tables with the columns «Angabe» and the team. With «Mit <Team> vergleichen» on: the own team in the head and as a second column of every table, its form, scorers and seasons after those of the analysed team, and three more sections: «Nächstes Spiel gegeneinander» with «Zum Spieltag» (only if there is one, after the head), «Direktbegegnungen» (balance and the matches with «Sieg», «Unentschieden», «Niederlage» from the view of the own team) and «Gemeinsame Gegner» (both after «Tore und Assists»). swiss unihockey not reachable: notice «swiss unihockey war nicht erreichbar. Ein Teil der Angaben fehlt oder ist nicht aktuell.». A team swiss unihockey does not know: «swiss unihockey kennt kein Team mit der ID <n>.» | SUH-17, E-194 |
| `/teams/:id/linien` | «Linien» (lines) | coach (any team), admin (other members read-only) | Add, rename, sort («<Linie> nach oben/unten»), delete (dialog, admins only, RR-08) lines, assign players by drag and drop or select field «Linie von <Name>»; saves immediately. Without team membership (and not coach or admin) «Keine Berechtigung». Current season | F-02, F-12 |
| `/fahrerliste` | «Fahrerliste» (driver plan, DRV-24) | logged in | Opens `/teams/:id/fahrerliste` of the own team (first team as player, otherwise the first team); without a team «Du bist in dieser Saison in keinem Team. …» (`driver-plan-no-team`) with a link «Teams» | E-92 |
| `/swissunihockey` | «swiss unihockey» (SUH-16, E-116) | logged in | Opens the overview of the current team right away: the first own team of the season (player before coach; admins without a team: first team by name), under the intro «Liga, Tabelle, kommende Spiele und Resultate deines Teams bei swiss unihockey.». With more than one team (coaches and admins: every team of the season, players: their own) the select «Team» (`su-team-select`) switches; the choice is `?team=<id>`, an unknown or foreign id falls back to the current team. Linked team: «Auf swissunihockey.ch ansehen» (`su-open-at-su`, one link `su-open-at-su-<suTeamId>` per connection, opens `https://www.swissunihockey.ch/de/team-detail/?team_id=<id>` in a new window) and the same overview as `/teams/:id/liga` (league and group, «Stand», «Tabelle», «Kommende Spiele», «Letzte Resultate», test IDs `league-*`). Coaches and admins: collapsed «Verbindung verwalten» (`su-manage`) with the section of SUH-02 (links, unlink, further link, sync); after a change the overview loads again. Team not linked: card «Noch nicht mit swiss unihockey verbunden» (`su-not-linked`) with three steps; coaches and admins get the primary button «Team verknüpfen» (`su-link-now`) that opens the dialog of SUH-02 right there, everyone else reads «Frag deinen Coach oder einen Admin.». Without a team `su-page-no-team` «Du bist in dieser Saison in keinem Team.» | E-92, E-116 |
| `/teams/:id/fahrerliste` | «Fahrerliste» (driver list of the season, DRV-14, DRV-17, DRV-24, DRV-29 to DRV-34, E-98) | members of the team, coach, admin | Link back to the team, subtitle «<Team> · Saison 2026/27», with several own teams a choice «Team». Card «Wer fährt wann» (`driver-plan-match-days`): coaches and admins first set «Personen pro Spieltag» (stepper `expected`, «Wieder alle <n>») and use «Fair verteilen» (`distribute`) and «Alle entfernen» (`remove-all`, dialog «Alle geplanten Fahrten entfernen?»). «Fair verteilen» shows the box «Vorschlag» (`distribution-proposal`: «<n> Fahrten an <m> Spieltagen …», «Vorschlag übernehmen» `distribute-accept`, «Verwerfen» `distribute-discard`) and dashed cars in the grid. The grid (`plan-grid`): one row per person (`plan-row-<personId>`, name, places of her car `plan-car-seats` or «fährt nicht»), one column per upcoming match day (`plan-day-<eventId>`: date, town, `plan-day-km-<eventId>`; «Vergangene zeigen» adds the past ones), cells «<Name> fährt am <Tag>» (`cell-<personId>-<eventId>`, `aria-pressed`; a car with passengers asks «<Name> austragen?» first), proposed cells «Vorschlag: <Name> fährt am <Tag>» (`proposal-<personId>-<eventId>`), on the right «Fahrten» and «km» per person (`plan-total`, `data-trips`; while a proposal is shown the header says «Mit Vorschlag», a person with proposed trips shows the values with the proposal, `data-changed="true"`, `data-trips-proposed`, and below «bisher <Fahrten> · <km>») and the total (`plan-total-sum`, `data-trips`, with a proposal `data-changed="true"` and `data-trips-proposed`), at the foot «Plätze / erwartet» per match day (places of the cars and the people expected, DRV-29; `plan-places-<eventId>`, `data-state` `enough`/`short`). A tap on a match day opens its card below (`plan-editor-<eventId>`, «Nächster Spieltag» by default) with «Personen an diesem Spieltag» for coaches and the cars as bubbles (`seat-board-<eventId>`, DRV-32). Card «Wer kann fahren» (`driver-plan-shares`, «Anpassen» `fairness-edit`, rows `fair-<personId>`). `?saison=<id>` shows another season | E-92, E-98 |
| `/fahrten` | «Fahrten» (trips) | logged in | Link «Zum Profil», subtitle «Saison 2026/27» (`trips-season`), card `trips` with the hint what is credited. Coaches and admins: «Fahrten pro Person», table of the same name (columns «Name», «Fahrten», «Kilometer»; rows `trips-person-<personId>` by name; «1 Fahrt ohne Kilometer» where the distance is missing), empty «In dieser Saison ist noch niemand gefahren.». Everyone else: «Deine Fahrten» with «Fahrten» and «Kilometer» (`dl`). `?saison=<id>` shows another season | F-20 |
| `/benachrichtigungen` | «Benachrichtigungen» (notifications) | logged in | Own notifications, newest first (list «Benachrichtigungen»): text, time, unread ones with «Neu». A click marks as read and opens `/termine/:id` (BEN-12). Button «Alle als gelesen markieren» (only with unread ones, feedback «Alle sind als gelesen markiert.»). Empty: «Keine Benachrichtigungen.» | F-06 |
| `/profil` | «Profil» (profile, hub, E-109) | logged in | Card with the person (`profile-identity`, `section` named by the name): initials as avatar, name, e-mail, list «Deine Rollen» (`profile-roles`) with one chip per team of the current season «Team 1 · Coach», «Team 2 · Spielerin» (by team name) and «Admin» for admins; without team and admin «In dieser Saison in keinem Team». Group «Meine Saison» (`profile-season`, `h2`): rows «Meine Statistik» (players only, to `/profil/statistik`, F-15) and «Abwesenheiten» (to `/profil/abwesenheiten`, ABS-01) with the state «Abwesend bis 20.12.2026 · Ferien», «Nächste: Ferien 14.12.2026 – 20.12.2026» or «Keine Abwesenheit eingetragen». Group «Einstellungen» (`profile-settings`, `h2`): rows «Benachrichtigungen» («E-Mail an · Push auf diesem Gerät aus»), «Kalender abonnieren» («Deine Termine im Kalender deines Handys»; nothing is loaded here, so the address is only created on `/profil/kalender`), «Fahren» («Kann fahren · 5 Plätze» / «Fährt nicht»); every row is a link with icon box, title, one muted line and chevron, its name is title and line; a state that cannot be loaded shows a general hint instead. Then the card «Darstellung» («Hell», «Dunkel», «System» in one row, each in its own colours; NF-08) and «Abmelden». From 1024px the person stays on the left, the groups on the right | F-00, E-109 |
| `/profil/benachrichtigungen` | «Benachrichtigungen» (notification settings, F-19, E-109) | logged in | Link «Zum Profil», `h1`, section `notification-settings` (named «Benachrichtigungen», no heading of its own): switches «E-Mail» (hint «An <Adresse>», without address disabled with «Für E-Mails braucht es eine E-Mail-Adresse. …») and «Push auf diesem Gerät» (asks for the browser permission; denied: notice «Mitteilungen sind für diese App blockiert» with how to allow it again; iPhone outside the home screen: notice «Auf dem iPhone zuerst zum Home-Bildschirm hinzufügen» with steps; feedback «E-Mails sind ein-/ausgeschaltet.», «Push ist auf diesem Gerät ein-/ausgeschaltet.»), `h2` «Weitere Geräte mit Push» with a list (label, «seit <Datum>», «Entfernen») | F-19, E-109 |
| `/profil/kalender` | «Kalender abonnieren» (calendar subscription, F-18, E-109) | logged in | Link «Zum Profil», `h1`, section `calendar-subscription` (named «Kalender abonnieren», no heading of its own): field «Deine Kalenderadresse» (read-only; the address is created on the first visit, CAL-01), «Adresse kopieren» (message «Die Adresse ist kopiert.»), link «Im Kalender öffnen» (`webcal:`), `h2` «Was im Kalender erscheint» (`calendar-filter`), `h2` «So gehts» with the disclosures «iPhone», «Android (Google Kalender)», «Outlook», «Adresse erneuern» with the dialog «Adresse erneuern?» («Erneuern», «Abbrechen»; message «Neue Adresse erstellt. Die bisherige funktioniert nicht mehr.») | F-18, E-109 |
| `/profil/fahren` | «Fahren» (driving, DRV-18, E-109) | logged in | Link «Zum Profil», `h1`, section `my-driving` (named «Fahren», no heading of its own) with «Kann fahren», «Plätze im Auto (mit dir)» and «Speichern» (feedback «Deine Angaben zum Fahren sind gespeichert.»), then the row «Fahrten ansehen» (`my-trips-link`, to `/fahrten`, F-20) | DRV-18, F-20, E-109 |
| `/verwaltung` | «Verwaltung» (administration, hub, E-110) | admin, coach | Subtitle «Saison 2026/27» (`manage-season`). Group «Meine Teams» (`manage-my-teams`, `h2`; only for people who coach a team in the current season, from `/api/me`): one card per team (`manage-my-team-<teamId>`, `section` named by the team) with the row «<Team>» (to `/verwaltung/teams/:id`) and the list «Direkt zu <Team>» with «Mitglieder» (to `/verwaltung/teams/:id`), «Termine überarbeiten» (to `/termine/ueberarbeiten?team=<id>`), «Linien einteilen» (to `/teams/:id/linien`), «Fahrerliste» (to `/teams/:id/fahrerliste`). Group «Verein» (`manage-club`, `h2`): rows «Personen» («17 Personen»), «Alle Teams» («3 Teams in der Saison 2026/27»), «Teamzuteilung» («Wer spielt wo? Alle Personen und Teams in einer Tabelle»), «Statistik» («Zusagen und Präsenz pro Team und Person», to `/statistik`, STA-01, E-111), for admins «Saisons» («Aktuell: 2026/27»); rows as in `/profil` (icon box, title, muted line, chevron); if a count cannot be loaded, the line says what the page is for. From 1024px both groups side by side; «Verein» alone stays a readable column. Others see «Keine Berechtigung» | F-00, F-01, F-12, E-110, E-111 |
| `/keine-saison` | «Keine aktuelle Saison» (no current season) | logged in | Notice when `GET /api/me` responds with 409 (no season set as current, SAI-03). Without navigation, buttons «Nochmals versuchen» (back to `?ziel=`) and «Abmelden». An admin sees the seasons of `/verwaltung/saisons` below the notice (`no-season-seasons`, without «Teams ansehen»): after «Zur aktuellen Saison machen» she goes on to `?ziel=` (E-135). In this state every route redirects here with `?ziel=`. Opened directly: without login to the login page, with a current season straight on to the target | Follow-up fix #13 |
| `/nicht-erreichbar` | «Nicht erreichbar» (unreachable, E-171) | everyone | Never opened by a link: when a page cannot be opened because the backend does not answer (5xx, network) or a part of the app cannot be loaded, the app shows this page instead of a blank one, and the address bar keeps the target. «Gerade nicht erreichbar» with «Die App bekommt im Moment keine Antwort vom Server. Bitte versuche es gleich nochmals.» (offline: «Keine Verbindung zum Internet. Sobald du wieder online bist, versuche es nochmals.») and «Nochmals versuchen» (`unreachable-retry`, opens `?ziel=` again). A part of the app that is missing after a new version was deployed first reloads the target address once (not again within 30 seconds). Offline, a page load shows `offline.html` of the service worker, with «Nochmals versuchen» (reloads) | E-171 |
| `/**` | «Nicht gefunden» (not found) | logged in | «Diese Seite gibt es nicht.» with link «Zur Startseite» | F-00 |
| `/verwaltung/personen` | «Personen» (people) | admin, coach | Toolbar with the search «Suchen» (`?suche=`) and the link «Person erfassen» (side by side from 560px), the count «17 Personen» / «1 von 17 Personen» while searching (`people-count`), list by last name in rows with icon box and chevron | F-01, E-110 |
| `/verwaltung/personen/neu` | «Person erfassen» (create person) | admin, coach | First name, last name, e-mail, «Geschlecht (freiwillig)» and «Jahrgang (freiwillig)» (PTF-15, at most the current year), admin (checkbox for admins only). After saving on to `/verwaltung/personen/:id`. Someone with the same name or e-mail exists: the box «Gibt es diese Person schon?» (`person-duplicates`) lists her (`person-duplicate-<personId>`, button «Zu <Name>») with «Nein, trotzdem neu erfassen» (`person-duplicates-create`) and «Abbrechen» (E-134); the same box in «Neue Person erfassen» of the team assistant, there with «<Name> nehmen» | F-01, E-134 |
| `/verwaltung/personen/:id` | «Person bearbeiten» (edit person) | admin, coach | Change details (admin checkbox for admins only), team memberships of all seasons. For admins and a person in no team: «Person löschen» (`person-delete`, dialog `person-delete-dialog` with `person-delete-dialog-confirm`), then back to `/verwaltung/personen` with «<Name> ist gelöscht.» (PTF-18) | F-01, E-134 |
| `/verwaltung/teams` | «Alle Teams» (all teams; «Teams verwalten» before E-110) | admin, coach | Select «Saison» (`?saison=<id>`), teams of the season, card «Neues Team» with «Team erstellen» (`team-wizard-link`, opens the assistant, PTF-14). Archive read-only. Linked teams with chip «swiss unihockey» (`su-linked-<teamId>`) | F-01, F-07 |
| `/verwaltung/teams/neu` | «Neues Team» (assistant, PTF-13) | admin, coach | Steps as pills (`wizard-steps`, `wizard-step-<key>`, current with `aria-current="step"`) and «Schritt n von 7» (`wizard-progress`); one card per step (`wizard-<key>`): `name` (field «Name des Teams», select «Saison», «Team erstellen» `wizard-create`), `personen` (the table of people with the team as its one column, `membership-table`, see `/verwaltung/zuteilung`; «Im Team: 1 Coach · 8 Spielerinnen und Spieler» `membership-in-team`; «Alle n Angezeigten aufnehmen» `membership-bulk-add`; disclosure «Neue Person erfassen» `wizard-new-person` with the form `person-quick-add` (Vorname, Nachname, Geschlecht, Jahrgang, «Erfassen und als … aufnehmen» `person-quick-add-save`): the person joins the team at once, feedback in `wizard-message`), `swissunihockey` (the swiss unihockey section), `trainings` (the series of the team as cards that can be changed in place, `wizard-series` with `series-card-<seriesId>`; disclosure «Neue Serie» with the form `series-new`, open while there is no series; no «Serie ansehen» there), `spieltage` (form `match-day-settings`, disclosure `wizard-variants` with the event variants), `linien` (`wizard-lines-state`; the lines of the team right in the step, `wizard-lines` with the same parts as `/teams/:id/linien`, without its header and the special line-ups), `fertig` (checklist `wizard-checklist` with `wizard-check-<key>`, `data-done`, link «Ändern»; «Zum Team» `wizard-to-team`, «Termine überarbeiten», «Team verwalten»). «Zurück» `wizard-back`, «Weiter» `wizard-next`. Address `?team=<id>&schritt=<key>` (`?saison=<id>` for another season) | E-101 |
| `/verwaltung/teams/:id` | «Team verwalten» (manage team, E-110) | admin, coach | Header: «Alle Teams», team name, «Saison …», list «Zum Team» with «Team ansehen» (to `/teams/:id`), «Linien einteilen», «Fahrerliste der Saison» (not in the archive). Navigation «Bereich» (`team-areas`, links `team-area-members`, `team-area-events`, `team-area-settings`, the current one with `aria-current="page"`); the area is in the URL: «Mitglieder» (default, no parameter), «Termine» (`?bereich=termine`), «Einstellungen» (`?bereich=einstellungen`); switching keeps `?saison=`, an unknown value shows «Mitglieder». **Mitglieder:** form «Person aufnehmen» (select «Person», select «Funktion», «Aufnehmen»; one row from 640px), then «Coaches» and «Spielerinnen», one row per person: name, select «Funktion von <Name>», icon button «<Name> entfernen» (name in `aria-label` and `title`, coaches and admins, E-103). **Termine:** row «Termine überarbeiten» (`team-rework-link`, to `/termine/ueberarbeiten?team=<id>`), section «Terminvarianten», section «Spieltage» (form `match-day-settings`). **Einstellungen:** «Teamname» with «Umbenennen», section «swiss unihockey» (field «Team-ID bei swiss unihockey», «Verknüpfen», «Verknüpfung lösen», «Jetzt abgleichen» with result as `role="status"`, failure as `role="alert"`). Messages of an action appear in its area and go when the area changes. `?saison=<id>`; the archive is read-only and shows only the members, without «Bereich» | F-01, F-07, E-110 |
| `/verwaltung/zuteilung` | «Teamzuteilung» (PTF-15 to PTF-17) | admin, coach (others «Keine Berechtigung») | Select «Saison» (`?saison=<id>` for another season than the current one), «Neues Team», for admins «Saisons verwalten». The table `membership-table`: filters «Geschlecht» (radios `membership-gender-ALL`/`FEMALE`/`MALE`), «Name» (`membership-search`), «Jahrgang ab», «Jahrgang bis», «Team» (`membership-team-filter`: «Alle Personen», «Ohne Team in dieser Saison» `none`, teams of this season `now:<teamId>`, of the season before `prev:<teamId>`), «Sortieren nach» (`membership-sort`); radios «Aufnehmen als» (`membership-role-PLAYER`/`COACH`); disclosure «Teams wählen» (checkbox per team, `membership-column-<teamId>`); «n von m Personen» (`membership-count`, «Filter zurücksetzen»); for all shown people: select «Team für alle Angezeigten» (`membership-bulk-team`), «aufnehmen» (`membership-bulk-add`), «entfernen» (`membership-bulk-remove`), both ask in the dialog `membership-confirm` (`membership-confirm-confirm`). Rows `membership-row-<personId>` in the body `membership-rows` (name; year of birth, gender and the teams of the season before as columns, on narrow screens below the name), columns `membership-team-<teamId>` (`data-players`, `data-coaches`, `data-in-season`), fields `membership-cell-<personId>-<teamId>` (button, `aria-pressed`, `data-role` `PLAYER`/`COACH`/`none`, name «<Person> in <Team>: Spielerin oder Spieler» / «Coach» / «nicht im Team»). What happened is announced in `membership-status` (`role="status"`, not visible): «<Person> ist Spielerin oder Spieler in <Team>.», «<Person> ist nicht mehr in <Team>.», «n Personen sind neu in <Team>.» | E-102 |
| `/verwaltung/saisons` | «Saisons» (seasons) | admin (coaches see «Keine Berechtigung») | Seasons with status (current, archive, planned), «Teams ansehen», «Bearbeiten» for seasons that are not archived (`season-edit-<seasonId>`, opens the form `season-edit-form` with «Name», «Beginn», «Ende», «Speichern» `season-edit-save` and «Abbrechen», SAI-07), «Zur aktuellen Saison machen» (asks in the dialog `season-activate-dialog` «<Name> zur aktuellen Saison machen?», button `season-activate-dialog-confirm`, E-136), form «Neue Saison» with carry-over | F-01, E-133, E-136 |

Added by the batch «event variants» (E-86 to E-89), on the routes above:

- `/termine`: every entry shows the colour of its event variant (its name is on the event page, E-195); events that are voluntary for the person are titled «Freiwillig: …» and closed until «Mehr anzeigen» opens them, and the checkbox «Freiwillige Termine anzeigen» hides them (`?freiwillig=aus`). «Zusatzinfos» switched off hides time bar, place and teams of the practices (`?zusatzinfos=aus`, TER-36).
- `/termine/:id`: «Meine Antwort» first, then the sections of the event variant in its order, by default «Anmeldungen» (the overview), «Spiele», «Aufgebot» (only where the variant makes a call-up), «Zeitplan», «Fahrerliste», «Aufstellungen», «Präsenz», «Angaben». «Spiele» shows the ranks of the league table; the driver list has «Vorschlag erarbeiten» and «Reist individuell an».
- `/termine/neu`, `/termine/:id/bearbeiten`, `/serien/:id/bearbeiten`: with several teams the group «Wer wird erwartet?»; for single events the field «Variante» if the first team has variants of its own for the type.
- `/verwaltung/teams/:id?bereich=termine`: section «Terminvarianten» with a dialog per variant.
- `/teams/:id/linien`: section «Spezialaufstellungen» with a dialog (name, number of places, position and player per place).
- `/teams/:id/fahrerliste`: section «Wer kann fahren». `/profil/fahren`: section «Fahren».

Without permission a screen shows the text «Keine Berechtigung» (`role="alert"`) instead of an empty screen. Without login every route redirects to `/anmelden` (or `/dev-login` in test mode) with `?ziel=<original route>` and returns there after login. The frontend checks whether someone is logged in via `GET /api/session` (always 200), so that no errors appear in the console without login.

## Dialogs

| Dialog | Opened from | Name (heading) |
|---|---|---|
| Maybe with comment | Response «vielleicht» (field «Kommentar», required; empty: message at the field) | «Vielleicht – bitte kurz begründen» |
| Reason for declining | Response «nicht dabei», after it is already saved (field «Grund (freiwillig)», buttons «Grund speichern», «Überspringen»); before saving when the variant requires a reason (VAR-12, «Nicht dabei speichern», «Abbrechen») or when the decline notifies the coaches (E-156, «Nicht dabei speichern», «Überspringen»). The button is not «Abmelden», which is logging out (E-174) | «Nicht dabei» |
| Respond on behalf | Coach (any team) or admin in the overview, button next to a person | «Antwort für <Name> eintragen» (select «Antwort» with radio buttons, field «Kommentar (bei «vielleicht» Pflicht)», with a required reason «Kommentar (bei «vielleicht» und «nicht dabei» Pflicht)»; the comment is taken over only from «vielleicht» or «nicht dabei» and dropped when the answer changes to «dabei»; on a match day with «dabei» the checkbox «<Vorname> reist individuell an (braucht keinen Platz im Auto)», `on-behalf-travel`, ANM-13) |
| Cancel event | Edit event, «Termin absagen» | «Termin absagen» (field «Grund», required) |
| Delete line | Lines, «<Linie> löschen» (admins only) | «<Linie> löschen?» |
| Delete event variant | Event variants of a team, «Variante «<Name>» löschen» (`variant-remove-dialog`, «Termine mit dieser Variante zeigen danach die Standardvariante ihrer Art.», «Löschen», «Abbrechen», F8) | «Variante «<Name>» löschen?» |
| Unlink swiss unihockey | Section «swiss unihockey», «Verknüpfung lösen» (`su-unlink-dialog`, «Spiele und Resultate dieses Teams kommen danach nicht mehr von swiss unihockey. Bisherige Spieltage bleiben.», «Verknüpfung lösen», «Abbrechen», F8) | «Verknüpfung mit <Team> lösen?» |
| Publish call-up | Call-up, «Veröffentlichen» (buttons «Veröffentlichen», «Abbrechen»; with warnings also the section «Achtung:» with the list, F-16) | «Aufgebot veröffentlichen?» |
| Switch off attendance check | Edit event, untick «Präsenz erfassen» while attendance is recorded, «Änderungen speichern» (buttons «Ausschalten und speichern», «Abbrechen») | «Präsenz ausschalten?» |
| Enter result | Event (match day), button «Resultat erfassen», with a result «Resultat ändern» (accessible name «Resultat erfassen: <Heim> – <Gast>» / «Resultat ändern: …»), only once the match has started (E-178) (coach, admin) | «Resultat: <Heim> – <Gast>» (field «Resultat (Heim:Gast, z.B. 5:3)», empty removes it, button «Resultat speichern») |

## Test IDs

Fixed test IDs that tests rely on. Scheme and rules: [testability.md](../testability.md#4-test-ids-where-semantics-are-not-enough).

### Global

| Test ID | Element |
|---|---|
| `main-navigation` | Navigation (mobile and desktop) |
| `theme-switch` | Switch «Darstellung» in the profile: choice (radio) «Hell», «Dunkel», «System» |
| `profile-identity`, `profile-roles` | Card with the person in `/profil` and the list «Deine Rollen» (chips «Team 1 · Coach», «Admin»; without any the text «In dieser Saison in keinem Team») (E-109) |
| `profile-season`, `profile-settings` | Groups «Meine Saison» and «Einstellungen» in `/profil` (E-109) |
| `my-notifications-link`, `my-calendar-link`, `my-driving-link` | Rows «Benachrichtigungen», «Kalender abonnieren», «Fahren» in `/profil`, to `/profil/benachrichtigungen`, `/profil/kalender`, `/profil/fahren` (E-109) |
| `profile-statistics-state`, `profile-absences-state`, `profile-notifications-state`, `profile-calendar-state`, `profile-driving-state` | Muted line of a row in `/profil` with its current state (E-109) |
| `test-mode-notice` | Banner «Testmodus» (dev/test only) |
| `tile-<id>` | Tile on the start screen (link), e.g. `tile-anwesenheit` |
| `dev-login-person-<key>` | Entry of a test person in the list «Alle Personen» on `/dev-login`, e.g. `dev-login-person-petra`; everybody once (E-112). `data-role`: `admin`, `coach` (in any team) or `player` |
| `dev-login-quick`, `dev-login-quick-<role>` | Group «Oft gebraucht» on `/dev-login` and its tiles (E-112): `admin`, `coach`, `player`, `women-1`, `women-2` (a player of each of the first two women's teams, E-186), `coach-player`, `no-team` (a role nobody has in the data set is left out); `data-role` as above |
| `dev-login-no-match` | «Keine Person gefunden.» when the search on `/dev-login` finds nobody |
| `data-set`, `data-set-name`, `data-set-loading` | Line «Datensatz» on `/dev-login` (`data-dataset`: `TEST` or `CLUB`), its name («Testdaten», «Vereinsdaten») and the notice while the club data loads; one text button for the other data set: «Vereinsdaten laden» or «Testdaten laden» |
| `su-status-notice` | Hint on the start page of coaches and admins when the last sync with swiss unihockey failed (SUH-13) |
| `start-events` | The list of cards on the start screen (TER-25, E-113), sorted by start. Missing while loading and when empty. Every card is an `li` named e.g. «Training Do 19.11. 19:00» with the link to the event, teams, `event-counter`, `my-response`, `data-tag` (colour of its kind), `data-filled` (next practice, next match day) and `data-pinned`; a pinned one has `event-pinned`, those who may edit see `event-edit-<eventId>`; the marker of `/termine` `event-status` («verschoben», E-160). A card that is voluntary for the person is titled «Freiwillig: …» (E-195); voluntary practices are not on the start screen (E-196) |
| `start-practice-<id>` | Card of a practice in `start-events`. A card of an event of today that is over has `data-over="true"` and locked response buttons (E-188) |
| `start-match-day-<id>` | Card of a match day of today that is over and no longer the next one (E-188) |
| `start-pinned-<id>` | Card of a pinned event in `start-events` that is neither a practice nor the next match day (e.g. the «Teamessen») |
| `start-week` | «Diese Woche», «Nächste Woche» or «Woche vom 30.11.» above the first practice (`data-week`: `current`, `next`, `later`) |
| `start-empty` | «Keine kommenden Termine» on the start screen when there is no card; «Du bist noch in keinem Team.» for a person in no team |
| `event-pinned` | Marker «Angeheftet» (pin icon and word) of a pinned event while it is planned and not over: start page, cards of `/termine`, event page (TER-26, E-160) |
| `event-pin` | Button «An Startseite anheften» / «Nicht mehr anheften» on `/termine/:id` for whoever may edit the event (`data-pinned`, TER-27, TER-28) |
| `all-events` | Link «Alle Termine» on the start screen to `/termine` (F-13), also when the list is empty |
| `notifications-counter` | Number of unread notifications in the navigation (missing when everything is read) |
| `notification-<id>` | Entry in `/benachrichtigungen` (`li` with `data-read="true\|false"` and `data-kind`, e.g. `REMINDER`) |
| `no-season-notice` | Notice on `/keine-saison` |
| `no-season-seasons` | Seasons for admins on `/keine-saison` (E-135) |
| `unreachable`, `unreachable-retry` | Page `/nicht-erreichbar` and its button «Nochmals versuchen» (E-171) |
| `load-retry` | «Nochmals versuchen» next to a «loading failed» message (`role="alert"`) of a page or a part of it; loads that again (E-172). Missing for «Keine Berechtigung» and for a page that does not exist |

### Teams and administration (F-01)

| Test ID | Element |
|---|---|
| `team-card-<teamId>` | Entry in «Meine Teams» (`/teams`) |
| `team-coaches` | Section «Coaches» (`/teams/:id`, `/verwaltung/teams/:id`) |
| `team-players` | Section «Spielerinnen» (`/teams/:id`, `/verwaltung/teams/:id`) |
| `team-person-<personId>` | Person in `/teams/:id` |
| `team-warning-minimums` | Section «Warnungen» with the minimums in `/teams/:id` (coaches and admins, current season, F-16) |
| `member-<personId>` | Person in `/verwaltung/teams/:id` (`li` with the name as `aria-label`; one row: name, «Funktion von <Name>», icon button «<Name> entfernen», E-110; it asks in the dialog `member-remove-dialog` «<Name> aus dem Team nehmen?», button `member-remove-dialog-confirm` «Aus dem Team nehmen», E-131) |
| `team-areas`, `team-area-members`, `team-area-events`, `team-area-settings` | Navigation «Bereich» in `/verwaltung/teams/:id` and its links (`aria-current="page"` on the current area, E-110) |
| `team-rework-link` | Row «Termine überarbeiten» in the area «Termine» of `/verwaltung/teams/:id` (E-110) |
| `manage-season` | Subtitle «Saison …» in `/verwaltung` (E-110) |
| `manage-my-teams`, `manage-my-team-<teamId>` | Group «Meine Teams» in `/verwaltung` and the card of one team (`section` named by the team) (E-110) |
| `manage-club` | Group «Verein» in `/verwaltung` (E-110) |
| `manage-people-link`, `manage-teams-link`, `manage-assignment-link`, `manage-statistics-link`, `manage-seasons-link` | Rows of «Verein» in `/verwaltung`; with `-state` instead of `-link` their muted line (E-110, statistics E-111) |
| `people-count` | «17 Personen» / «1 von 17 Personen» in `/verwaltung/personen` (E-110) |
| `archive-notice` | Notice «Saison … im Archiv: nur lesend.» |
| `person-<personId>` | Entry in `/verwaltung/personen` |
| `team-<teamId>` | Entry in `/verwaltung/teams` |
| `season-<seasonId>` | Entry in `/verwaltung/saisons` (`li` with the season name as `aria-label`) |
| `season-status` | Status of a season: «aktuell», «Archiv», «geplant» |
| `swiss-unihockey` | Section «swiss unihockey» in `/verwaltung/teams/:id?bereich=einstellungen` (`section`, name «swiss unihockey») |
| `su-status` | «Nicht verknüpft.» while the team has no link |
| `su-links`, `su-link-<suTeamId>`, `su-link-sync` | List of the links, one link (`data-sync`: `ok`, `failed`, `never`) and its text «Letzter Abgleich: …» |
| `su-dialog`, `su-club-error` | Dialog «<Team> mit swiss unihockey verknüpfen» (select «Team bei swiss unihockey», switch «Team-ID von Hand eingeben») and the message when the teams of the club cannot be loaded |
| `match-day-settings` | Form «Spieltage» in `/verwaltung/teams/:id?bereich=termine`: «Dauer eines Spiels (Minuten)», «Ankunft vor dem ersten Spiel (Minuten)», «Üblicher Treffpunkt» |
| `team-driver-plan`, `team-driver-plan-link` | Section «Fahrerliste der Saison» on `/teams/:id` and its link |
| `su-linked-<teamId>` | Chip «swiss unihockey» next to a linked team in `/verwaltung/teams` |

Success messages have `role="status"`, errors `role="alert"`. In «Person aufnehmen», people already in the team are marked with «(schon im Team)» and cannot be selected (PTF-04).

### Events

| Test ID | Element |
|---|---|
| `rework-link` | Icon link «Überarbeiten» on `/termine` (coaches, admins) to `/termine/ueberarbeiten`, with `?team=<id>` when exactly one team chip is on (TER-21, E-111) |
| `team-chip-<teamId>` | Checkbox chip of a team in the group «Teams» of `/termine` (`?teams=`, E-111) |
| `event-edit-<eventId>` | Pencil «<Titel> <Datum> <Beginn> bearbeiten» on a card of `/termine` (only with `canEdit`, E-111) |
| `event-card-<eventId>` | Entry in the event list (`li` with `aria-label` «<Titel> <Datum> <Beginn>», e.g. «Training Di 17.11. 18:30», and `data-status`) |
| `my-response` | Response buttons of the logged-in person (in card, detail and start), `role="group"` with the name «Meine Antwort» or «Meine Antwort für <Titel> <Datum> <Beginn>» and `data-response`. Feedback «Gespeichert: dabei.» (`role="status"`). Cancelled: buttons `disabled`, explanation via `aria-describedby` |
| `response-attending`, `response-declined`, `response-maybe` | The three response buttons inside `my-response` (names «Dabei», «Nicht dabei», «Vielleicht», selected: `aria-pressed="true"`) |
| `late-cancellation-ahead` | Inside `my-response`, under the buttons: «dabei» after the response deadline reads «Die Antwortfrist ist vorbei. Wer jetzt absagt, gilt als kurzfristig abgemeldet.» (ANM-10, E-180), on the event page and on the cards |
| `role-dialog`, `role-PLAYER`, `role-COACH`, `response-role` | Player and coach in a practice (ANM-33): the dialog «Wie bist du dabei?» of `my-response` with the two large buttons «Als Spielerin» and «Als Coach» one under the other (`aria-pressed` for the current choice, each described by its hint) and «Abbrechen»; `response-role` under the buttons «Du bist als Coach dabei.» |
| `overview-role` | Chip «als Coach» or «als Spielerin» in an entry of the overview, `data-role` (ANM-33) |
| `event-counter` | Total counter in the card of the event list (not for cancelled events) and on the start screen (F-13) |
| `event-status` | Notice «abgesagt» or «verschoben» (as a chip in the card, as a notice with reason in the detail) |
| `event-warnings` | In the card of the event list: chip with icon «3 Warnungen» and `data-warning-count` (coaches and admins, only events with at least one warning). In the overview of `/termine/:id`: live region (`aria-live="polite"`, `data-warning-count`) with the section «Warnungen» (region with a list, one `li` per warning) above the teams; empty for players and when there is no warning (F-16) |
| `warning` | One warning (`li` with icon and text, `data-warning="GOALIES\|FIELD_PLAYERS\|LINE"`), inside `event-warnings`, `call-up-warnings` and `call-up-dialog-warnings`. Texts: «Kein Goalie angemeldet», «Nur 1 Goalie angemeldet», «Keine Feldspielerinnen angemeldet», «Nur 1 Feldspielerin angemeldet», «Nur 4 Feldspielerinnen angemeldet», «In Linie 2 nur 1 angemeldet»; in the call-up «aufgeboten» instead of «angemeldet»; in an event of several teams with «<Team>: » in front |
| `response-deadline` | Response deadline in the detail of an event, e.g. «Mo 16.11. 18:30 (24 Stunden vor Beginn)» |
| `exceptions` | Section «Ausnahmen» on `/serien/:id` |
| `overview` | Entire overview of an event |
| `overview-total` | Total counter |
| `overview-team-<teamId>` | Section of a team |
| `overview-team-<teamId>-counter` | Counter of a team |
| `overview-group-<groupId>` | Line or goalies within a team |
| `overview-no-line-<teamId>` | Group «Ohne Linie» of a team (only if not empty) |
| `overview-person-<personId>` | Entry of a person (`li`), with `data-response`, status as text, comment «…» only for those permitted, «eingetragen von …», «kurzfristig abgemeldet». Coaches (of any team) and admins see the button «Antwort für <Name> eintragen», also for coaches in the coach block (F-12). The same person can appear in several teams and in the coach block: narrow down via the section |
| `coach-block` | Block of the coaches |

Counter elements carry `data-counter="attending|declined|maybe|pending"`.

### Match day and call-up

| Test ID | Element |
|---|---|
| `matches` | List of the matches of a match day (`ol`, by start time). Without matches: text «Für diesen Spieltag sind noch keine Spiele erfasst.» |
| `match-<matchId>` | One match (`li` with `aria-label` «<Anspielzeit> <Heim> – <Gast>», e.g. «09:30 Team 1 – UHC Musterdorf»), plus «Heim»/«Auswärts» and «Resultat 5:3» |
| `meeting-point` | Meeting point (time and place), e.g. «08:00 · Parkplatz Sporthalle Nord» |
| `venue-map` | Link «In Google Maps öffnen» (`target="_blank"`) |
| `my-call-up` | Own status in the event, only for players of the team: «aufgeboten», «nicht aufgeboten», «noch kein Aufgebot». Coaches and admins see the status and the link «Aufgebot bearbeiten» instead |
| `call-up-selection` | Selection list in the call-up screen |
| `call-up-person-<personId>` | Entry in the selection (`li` with `data-response` and `data-called-up="true|false"`, checkbox with the name, response status as text next to it; `data-changed="true"` and «(nicht gespeichert)» for a change waiting to be saved, E-152) |
| `call-up-changes` | Bar of a published call-up with changes waiting (E-152): `call-up-unsaved` «<n> Änderungen sind noch nicht gespeichert.», `call-up-save` «Änderungen speichern und mitteilen» (opens `call-up-save-dialog` «Änderungen mitteilen?» with «Neu aufgeboten: … Nicht mehr aufgeboten: …», `call-up-save-dialog-confirm` «Speichern und mitteilen»), `call-up-discard` «Verwerfen» |\|false"`, checkbox with the name, response status as text next to it) |
| `call-up-publish` | Button «Veröffentlichen» (only in draft; without selection `disabled` with explanation) |
| `call-up-status` | «Entwurf», «Entwurf: noch niemand ausgewählt» or «veröffentlicht am Mo 16.11. 06:00» |
| `call-up-count` | Number of called-up players, e.g. «5 aufgeboten» |
| `call-up-warnings` | Warnings of the call-up from the selection (live region, section «Warnungen»), updated after every change (F-16) |
| `call-up-dialog-warnings` | The same warnings in the dialog «Aufgebot veröffentlichen?» (section «Achtung:») |

### Attendance check (F-14)

| Test ID | Element |
|---|---|
| `event-attendance-check` | Checkbox «Präsenz erfassen» in the event and series form |
| `attendance-section` | Section «Präsenz» in `/termine/:id`, only coaches and admins, only with the switch on and not cancelled |
| `attendance-recorded` | «Noch keine Präsenz erfasst.» or «Präsenz ist erfasst.» (`data-recorded="true\|false"`) |
| `attendance-record` | Link «Präsenz erfassen» or «Präsenz korrigieren» to `/termine/:id/praesenz` (from the start) |
| `attendance-view` | Link «Präsenz ansehen» to `/termine/:id/praesenz` for recorded attendance of an archived season; the page is read-only there (PRS-10, E-155) |
| `my-attendance` | Section «Deine Präsenz» for a player with a recorded value, «Der Coach hat dich als «anwesend» erfasst.» (`data-attendance="PRESENT\|ABSENT\|EXCUSED"`, the status from the API) |
| `attendance-list` | Form with the players in `/termine/:id/praesenz` |
| `attendance-state` | «Noch keine Präsenz erfasst.» or «Zuletzt gespeichert von Petra Keller am Do 05.11. 21:00.» (`data-recorded`) |
| `attendance-team-<teamId>` | Block of a team in `/termine/:id/praesenz` (region named after the team) |
| `attendance-group-<groupId>`, `attendance-no-line-<teamId>` | Group of a team (line, goalies, «Ohne Linie»), region named after the group |
| `attendance-person-<personId>` | Entry of a player (`li` with `aria-label` = name, `data-response`, `data-attendance="PRESENT\|ABSENT\|EXCUSED"`), radio group «Präsenz von <Name>» |
| `attendance-summary` | «4 anwesend · 3 abwesend · 0 entschuldigt» (every player once) |
| `attendance-unsaved` | «Noch nicht gespeichert.», only with changes that are not saved |
| `attendance-save` | Button «Präsenz speichern» |
| `leave-dialog` | «Seite verlassen?» before leaving `/termine/:id/praesenz` or `/termine/:id/aufgebot` in the app with unsaved changes (E-153): «Deine Änderungen sind noch nicht gespeichert. …», `leave-dialog-confirm` «Verlassen», «Abbrechen» stays. Closing the tab asks with the text of the browser |

### Statistics (F-15)

| Test ID | Element |
|---|---|
| `statistics-link` | Link «Statistik» in `/teams/:id` (coaches and admins); in `/verwaltung` the row `manage-statistics-link` (E-111) |
| `my-statistics-link` | Row «Meine Statistik» in `/profil` (players, E-109) |
| `statistics-filter` | Card with the filters «Team», «Von», «Bis», «Art» |
| `statistics-base` | Number of events and base of the attendance rate |
| `statistics-group-<groupId>`, `statistics-no-line` | Card of a group in `/statistik` (`section` named after the group) |
| `statistics-person-<personId>` | Row of a player (`tr`, row header = name, 11 cells in the order of the columns) |
| `statistics-average` | Card «Teamschnitt»; its row is `statistics-average-row` |
| `statistics-numbers` | Numbers of one player (`dl`, `dd` in the order of the columns, `data-column` per entry) |
| `statistics-events` | List «Termine im Zeitraum» |
| `statistics-event-<eventId>` | Entry (`li` with `data-response` and, where recorded, `data-attendance`) |

### Calendar subscription (F-18)

| Test ID | Element |
|---|---|
| `notification-settings` | Section «Benachrichtigungen» in `/profil/benachrichtigungen` (`section` named «Benachrichtigungen»); the switches are `role="switch"` named «E-Mail» and «Push auf diesem Gerät» (F-19) |
| `practice-push` | Switch «Push bei kurzfristigen Abmeldungen vom Training» in `notification-settings`, only for coaches, off by default (BEN-23) |
| `push-devices` | List «Weitere Geräte mit Push» in `/profil/benachrichtigungen`, one `li` per other device with the button «<Gerät> entfernen» |
| `push-denied-hint` | Notice (`role="alert"`) when the browser permission for push was denied |
| `push-iphone-hint` | Notice on an iPhone outside the home screen: add the app to the home screen first |
| `calendar-subscription` | Section «Kalender abonnieren» in `/profil/kalender` (`section` named «Kalender abonnieren») |
| `calendar-url` | Read-only field «Deine Kalenderadresse» with the absolute address of the feed |
| `calendar-help-iphone`, `calendar-help-android`, `calendar-help-outlook` | Disclosure (`details`) with the instructions |
| `calendar-filter` | Part «Was im Kalender erscheint» (CAL-10 to CAL-13): fieldsets «Termine» (`calendar-type-<TYPE>`: «Trainings», «Spieltage», «Anlässe»), «Meine Antwort» (disabled, checked ««dabei» und aufgeboten»; `calendar-response-<VALUE>`: «Noch nicht beantwortet», «Freiwillig, noch nicht beantwortet», ««vielleicht»», ««nicht dabei» und nicht aufgeboten») and, from two teams on, «Teams» (`calendar-team-<teamId>`). Every change saves at once: «Gespeichert. Dein Kalender übernimmt das beim nächsten Abgleich.» (`role="status"`); the last event type stays checked with «Wähle mindestens eine Terminart.» (`role="alert"`) |
| `grants` | «Sonderberechtigungen» (RR-09 to RR-13): in `/termine/:id` a part of «Angaben» (`h3`), in `/serien/:id` a section (`h2`). `grants-mine` («Du hast für diesen Termin eine Sonderberechtigung.»), `grants-list` (names, «· über die Serie»), `grants-empty`, button `grants-change` «Personen wählen» (coaches and admins) opening the dialog «Sonderberechtigungen» (`grants-dialog`) with one checkbox per member (`grant-<personId>`, people from the series disabled), «Speichern», «Abbrechen». Shown to players only when someone has one |

### Calendar view and absences (E-93)

| Test ID | Element |
|---|---|
| `calendar-link` | Icon link «Kalender» in `/termine` |
| `event-list-link`, `absences-link` | Links «Liste» and «Abwesenheiten» in `/termine/kalender` |
| `calendar-teams`, `calendar-team-<teamId>` | Row of team chips of the calendar view and the checkbox of a team (E-187) |
| `calendar-month` | Card of the month, `data-month="2026-11"` |
| `calendar-previous`, `calendar-next`, `calendar-today` | Month navigation |
| `calendar-day-<YYYY-MM-DD>` | Link of a day, `data-count` = number of events |
| `calendar-agenda`, `calendar-event-<eventId>`, `calendar-my-response`, `calendar-pre-training` | Card of the chosen day, one event (`data-status`), the own response (`data-response`), the pre-training of a practice («Vortraining 20:00 · Joggen», TER-31) |
| `calendar-absence` | «Du bist abwesend: …» on the chosen day |
| `my-absences-link` | Row «Abwesenheiten» in `/profil` (E-109) |
| `absence-form`, `absence-save`, `absence-feedback` | Form, its submit button, success message |
| `absence-<absenceId>`, `absence-declined`, `absences-empty` | An absence (`data-reason`), its number of declined practices, the empty state |
| `absence-delete-dialog` | Dialog «Abwesenheit löschen?» |

### League (F-17)

| Test ID | Element |
|---|---|
| `team-league` | Section «Liga» in `/teams/:id` (current season) |
| `team-league-link` | Link «Liga ansehen» in that section |
| `league-info` | Card with league, group, «Stand» and «Neu laden» in `/teams/:id/liga` |
| `league-not-linked` | Card with the hint for a team without link |
| `league-loaded-at` | «Stand: <Datum, Zeit>» |
| `league-never-loaded` | Empty state «Es sind noch keine Daten von swiss unihockey geladen.» |
| `league-stale` | Notice that swiss unihockey was not reachable at the last attempt |
| `league-refresh` | Button «Neu laden» (admins) |
| `league-table` | Card «Tabelle» (`section`); the table has the name «Tabelle» |
| `league-row-<rank>` | Row of the table (`tr`, row header = team), `data-own="true"` for the own team |
| `league-own-team` | Chip «Unser Team» in the own row |
| `league-upcoming` | Card «Kommende Spiele»; entries `league-upcoming-<suMatchId>` |
| `league-results` | Card «Letzte Resultate»; entries `league-result-<suMatchId>` with `data-outcome` (`WIN`, `DRAW`, `LOSS`) |
| `league-analysis-hint` | «Tippe auf ein Team, um es zu analysieren.» above the table (SUH-17) |
| `league-analysis-<suTeamId>` | A team of the table as a link to its team analysis; the own team is none |
| `league-analysis-match-<suMatchId>` | Link «Teamanalyse» (name «Teamanalyse von <Gegner>») at an upcoming match or a result whose opponent is in the table |
| `league-analysis-other` | Link «Anderes Team analysieren» below the table, to `/teams/:id/analyse` |

### Team analysis (SUH-17)

| Test ID | Element |
|---|---|
| `match-analysis` | Link «Teamanalyse» at a match of a match day (`/termine/:id`), next to the rank of the opponent |
| `analysis` | The sections of `/teams/:id/analyse/:suTeamId`, `aria-busy` while loading; `analysis-choose` without a team |
| `analysis-controls` | Card «Team und Zeitraum» with `analysis-team` (select «Team»), `analysis-other` (field «Team-ID oder Link von swissunihockey.ch»), `analysis-range` (select «Zeitraum», values `MATCHES`, `SEASONS`, `SEASON`), `analysis-count` («Anzahl Spiele» or «Anzahl Saisons») and `analysis-without-cup` (button «Ohne Cupspiele», `aria-pressed`, E-201) and `analysis-compare` (button «Mit <Team> vergleichen», `aria-pressed`) |
| `analysis-incomplete` | Notice that swiss unihockey was not reachable for a part of the data |
| `analysis-versus` | The head; `analysis-versus-team` with rank, name, league and group, with the comparison on also `analysis-versus-own`; `analysis-range-text` with the time span and «Stand» |
| `analysis-next` | Card «Nächstes Spiel gegeneinander» (comparison only) |
| `analysis-standing`, `analysis-balance`, `analysis-goals`, `analysis-course`, `analysis-common` | Cards with a table of figures; rows `analysis-row-<key>` (e.g. `points`, `goals`, `goal-difference`, `all`, `highest-win`, `goals-per-match`, `period-1`, `scored-first`; in «Gemeinsame Gegner» the name of the team), cells `data-side="team"` and, with the comparison on, `data-side="own"`. `analysis-common` only with the comparison |
| `analysis-form` | Card «Form»; `analysis-form-team` and, with the comparison on, `analysis-form-own` with the list «Form von <Team>» and `analysis-streak` |
| `analysis-scorers` | Card «Tore und Assists»; `analysis-scorers-team` and, with the comparison on, `analysis-scorers-own` with the table «Wer bei <Team> trifft» and `analysis-reports` |
| `analysis-number-changed` | Chip «vorher Nr. <n>» at a scorer who changed the jersey number in the time span |
| `analysis-head-to-head` | Card «Direktbegegnungen» (comparison only); `analysis-head-to-head-balance`, entries with `data-outcome` |
| `analysis-results`, `analysis-upcoming` | The played matches of the time span and the next matches of the analysed team |
| `analysis-history` | Card «Frühere Saisons»; `analysis-history-team` and, with the comparison on, `analysis-history-own` |
| `analysis-open-at-su` | Link to the analysed team at swissunihockey.ch |

### Driver list (F-20)

| Test ID | Element |
|---|---|
| `driver-list` | Section «Fahrerliste» in `/termine/:id` (match days only), `aria-busy` while loading |
| `driver-list-missing` | Text what is missing (meeting point, venue) |
| `driver-list-cancelled` | Notice for a cancelled match day |
| `driver-route` | Block «Strecke» with `data-route-status` (`CALCULATED`, `NOT_FOUND`, `UNAVAILABLE`, `MANUAL`, `NONE`) |
| `driver-route-distance` | «23.4 km · etwa 26 Min. Fahrzeit» (with the chip «von Hand erfasst» for a manual value, «Fahrzeit angepasst» `driver-route-duration-manual` for an overwritten time) |
| `driver-route-info` | Disclosure «So wird die Fahrzeit berechnet»: service, departure day and time taken into account or not, «Berechnet am …», and who overwrote it (DRV-22) |
| `driver-route-duration`, `driver-route-duration-reset` | Coaches and admins: «Fahrzeit anpassen» (dialog «Fahrzeit anpassen», field «Fahrzeit in Minuten», «Fahrzeit speichern») and «Automatisch berechnen» (DRV-21) |
| `next-match-day` | Card of the next match day in `start-events`, with «Nächster Spieltag» (AUF-35, TER-25). The next match day of a further own team (E-182) is `next-match-day-<eventId>`, also with «Nächster Spieltag» |
| `tile-fahrerliste`, `tile-swissunihockey` | Start tiles «Fahrerliste» and «swiss unihockey» |
| `driver-route-credit` | «Gutschrift pro Auto: 46.8 km (hin und zurück)»; missing without distance or if cancelled |
| `driver-seat-summary` | On the match day: «<n> Plätze für <m> Personen» with the number of cars and «Genug Plätze.» or «Es fehlen <k> Plätze.» (`data-state` `enough`/`short`/`none`, `data-places`, `data-people`; DRV-23) |
| `driver-declined`, `seat-car-declined` | On the match day: «<Namen>: nicht dabei, aber noch als Auto eingetragen. Diese Plätze zählen nicht.» below the seat summary; on the car in the seat board «Nicht dabei – Plätze zählen nicht» (the car `seat-car-<driverId>` has `data-declined="true"`, E-143) |
| `driver-assign` | Button «Plätze zuweisen» (or «Autos zeigen» without changes, «Fertig» when open; `aria-expanded`) that opens the cars as bubbles (DRV-32) |
| `seat-board-<eventId>` | The cars of a match day as bubbles: `seat-status`, cars `seat-car-<driverId>` (`li` «Auto von <Name>», `data-free`), `seat-enter-<driverId>` («<Vorname> hier einsteigen»), `seat-remove-<driverId>` («<Name> austragen», dialog `seat-remove-dialog`), `seat-waiting` («Noch ohne Platz»), `seat-fill` («Alle verteilen»), `seat-individual` («<Vorname> reist individuell an», coaches and admins), form `seat-add-driver` («Fahrerin oder Fahrer hinzufügen», button `seat-add`) |
| `seat-fill-result` | In the seat board, below the cars: what «Alle verteilen» did («Alle haben einen Platz.», «Alle haben einen Platz. Neu fährt auch: …», «Noch ohne Platz: <Namen>. Niemand sonst kann fahren: trag ein weiteres Auto ein.»), a polite live region that is always there (DRV-19) |
| `plan-routes-pending` | In `/teams/:id/fahrerliste` below the head of the grid while distances are missing: «Die Distanz eines Spieltags wird noch berechnet. …» or «Die Distanzen von <n> Spieltagen werden noch berechnet. Lade die Seite später neu.» (E-145) |
| `driver-summary-link` | Link «Fahrten der Saison» to `/fahrten` |
| `driver-plan-link` | Link «Zur Fahrerliste» to `/teams/:id/fahrerliste` |
| `driver-plan-season`, `driver-plan-match-days`, `driver-plan-shares` | Subtitle, card «Wer fährt wann» with the grid and card «Wer kann fahren» in `/teams/:id/fahrerliste` |
| `plan-grid`, `plan-row-<personId>`, `plan-day-<eventId>`, `plan-day-km-<eventId>`, `cell-<personId>-<eventId>`, `proposal-<personId>-<eventId>`, `plan-car-seats`, `plan-total`, `plan-total-sum`, `plan-places-<eventId>` | The grid of the season (DRV-34), see `/teams/:id/fahrerliste` above |
| `planning`, `expected`, `distribute`, `distribution-proposal`, `distribute-accept`, `distribute-discard`, `remove-all`, `plan-confirm` | Planning of the season for coaches and admins (DRV-29, DRV-30, DRV-33); `plan-confirm` is the dialog that asks before «Alle entfernen» or before taking off a driver with passengers (`plan-confirm-confirm`) |
| `timeline`, `timeline-items`, `timeline-settings`, `timeline-hint`, `timeline-suggestion` | Section «Zeitplan» in `/termine/:id` (match days only), its list (items with `data-kind`: `DEPARTURE`, `ARRIVAL` (with the time before the first match; `WARM_UP` only if there is no arrival), `MATCH`, `BREAK`, `COOL_DOWN`, `RETURN`; `data-suggested` on a suggested departure), the sentence with match duration and arrival lead, a hint (`data-hint`) and the suggested departure next to a set meeting time |
| `match-su-change`, `match-missing` | On a match in `/termine/:id`: what swiss unihockey changed, with before and after (items with `data-field`), and «swiss unihockey liefert dieses Spiel nicht mehr.»; button «Gesehen» for coaches and admins (SUH-12) |
| `matches-moved`, `matches-moved-link` | On an imported match day in `/termine/:id` whose matches swiss unihockey all moved to another existing match day: «swiss unihockey hat alle Spiele dieses Spieltags verschoben. Sie finden neu am <Titel> vom <Tag> statt. Gib dort Bescheid, ob du dabei bist.» and the link «Zum neuen Spieltag» (E-142) |
| `my-trips-link` | Row «Fahrten ansehen» in `/profil/fahren` (E-109) |
| `trips`, `trips-season`, `trips-person-<personId>` | Card, subtitle and row (or `dl`) in `/fahrten` |

### Event variants, special line-ups and the rest of the batch «event variants»

| Test ID | Element |
|---|---|
| `event-variant` | Chip with the name of the event variant under the title of `/termine/:id`; `data-tag` is the colour (`GREEN`, `TEAL`, `BLUE`, `VIOLET`, `PINK`, `RED`, `ORANGE`, `YELLOW`, `GREY`). An entry of `/termine` has no such chip since E-195; the entry itself carries `data-tag` (colour), `data-variant` (kind) and `data-participation` |
| `event-optional` | On `/termine/:id` the note «Für dich freiwillig …» above the own response (TER-17). An entry of `/termine` says it in its title, «Freiwillig: <Titel>» (E-195) |
| `event-expand-<eventId>`, `event-when` | On an entry of `/termine` that is voluntary for the person: the button «Mehr anzeigen» / «Weniger anzeigen» (`aria-expanded`) that opens and closes it; the entry carries `data-collapsed="true"` while closed. `event-when` is day and time as text («Do 19.11. · 19:00–20:30») where an entry shows no time bar: closed, or a practice with «Zusatzinfos» off |
| `extras-filter` | Checkbox chip «Zusatzinfos» (name «Zusatzinfos der Trainings anzeigen») in the chip row of `/termine`; `?zusatzinfos=aus` hides time bar, place and teams of the practices (TER-36) |
| `optional-filter`, `optional-hidden` | Checkbox chip «Freiwillige» (name «Freiwillige Termine anzeigen») in the chip row of `/termine` (`?freiwillig=aus` hides them) and the line «<n> freiwillige Termine sind ausgeblendet.» |
| `overview-team-optional` | Chip «freiwillig» next to an invited team in the overview |
| `travels-individually` | Checkbox «Ich reise individuell an …» under the own response on a match day (only with «dabei»); `overview-individual` is the chip «reist individuell an» of a person in the overview (ANM-13) |
| `response-with-pre-training`, `response-practice-only` | The two «dabei» buttons of a practice with a pre-training, in the square of four with `response-declined` and `response-maybe` (ANM-14; `response-attending` is missing there). `pre-training-open` is the hint while someone is «dabei» without a word on the pre-training. In the overview `overview-pre-training` is the chip «mit Vortraining», «ohne Vortraining» or «Vortraining offen» of a person who is «dabei», `overview-pre-training-total` and `overview-team-<id>-pre-training` are the counts (the team count only with several teams). In the dialog «Antwort für … eintragen» the radios are `on-behalf-<key>` with the keys of the buttons, and `on-behalf-maybe-pre-training`, `on-behalf-maybe-practice` (ANM-16, ANM-17). The dialog of «Vielleicht» has the group `maybe-scope` with the radios `maybe-scope-maybe`, `maybe-scope-maybe-pre-training` and `maybe-scope-maybe-practice`; `maybe-scope-note` is the line below the buttons when «vielleicht» is for one of the two (E-191); the chip `overview-pre-training` also reads «Vortraining vielleicht» |
| `pre-training-count` | How many players are «dabei» at the pre-training, right after its title inside `pre-training` on the cards of `/termine` and of the start page and on the event page (ANM-18): a person icon and the number, the text is «6 dabei» («dabei» for screen readers only), `data-count` is the number. Missing for a cancelled event |
| `time-bar` | The time bar of an event without a pre-training, on the cards of `/termine` and of the start page and on the event page (E-124, E-127); `data-kind` is `plain` or `match-day`. The bar of a practice with a pre-training is `pre-training`. The matches of a match day are `[data-kind="match"]` with `data-number` 1, 2, …, in the bar and in the legend |
| `time-drawing` | The drawing of a time bar (times and bar, `aria-hidden`) inside `time-bar` or `pre-training`; `data-crowded="true"` while its times stand almost upright because they would overlap at the width of the bar (E-125, E-200) |
| `participation` | Group «Wer wird erwartet?» in the event form with one select «Teilnahme <Team>» per chosen team (several teams, not a match day) |
| `event-variants` | Section «Terminvarianten» in `/verwaltung/teams/:id?bereich=termine`; entries `variant-<KIND>` for the standard variants and `variant-<id>` for the team's own (`data-color`, `data-call-up`), `variant-summary`, button `variant-add` |
| `variant-decline-reason` | In the dialog of a variant: checkbox «Grund bei «nicht dabei» verlangen» (VAR-12) with the hint «Wer sich abmeldet, muss kurz sagen warum. …»; the list shows «Grund bei Abmeldung» |
| `variant-call-up`, `variant-auto-departure`, `variant-sections` | In the dialog of a variant: checkboxes «Aufgebot machen» and «Abfahrtszeit automatisch setzen» (match days only), list of the sections (items with `data-section`, `data-shown`; checkbox «<Abschnitt> anzeigen», buttons «<Abschnitt> nach oben/unten») |
| `standing`, `opponent-rank` | In the section «Spiele» of a match day: «2. Rang von 8 · <Liga> · Tabelle ansehen» and per match «Gegner: 1. Rang» (AUF-34); `call-up-ranks` is the card «Tabelle» on `/termine/:id/aufgebot` |
| `departure-auto` | Chip «automatisch gesetzt» on the departure of the timeline (TML-09) |
| `fairness-edit`, `fair-<personId>` | «Anpassen» in «Wer kann fahren» and its rows (`data-trips`, `data-can-drive`) |
| `individual`, `individual-self` | List «Reist individuell an» in the driver list and the button «Ich reise individuell an» |
| `my-driving`, `my-can-drive` | Section «Fahren» in `/profil/fahren` with the checkbox «Kann fahren» and the field «Plätze im Auto (mit dir)» |
| `special-lineups`, `special-lineup-<id>`, `special-lineup-add` | Section «Spezialaufstellungen» in `/teams/:id/linien`, one line-up, button «Aufstellung hinzufügen» |
| `event-lineups` | Section «Aufstellungen» of a match day; places with `data-gap` and `data-empty` (LIN-16) |

### Lines

| Test ID | Element |
|---|---|
| `lines-management` | Lines screen of a team |
| `group-<groupId>` | A line or goalies (`section`, named after the heading) |
| `group-no-line` | Group «Ohne Linie» in the lines screen (always visible, when empty with the text «Alle Spielerinnen sind eingeteilt.») |
| `player-<personId>` | Player in the lines screen (`li` with the name as `aria-label`, draggable for coaches) |
| `add-line` | Button «Linie hinzufügen» |
| `assignment-<personId>` | Select field «Linie von <Name>» of a player (alternative to drag and drop). Values: group IDs, empty = «Ohne Linie» |

## Display rules that affect tests

- Empty groups («Ohne Linie», empty line, goalies without a player) are not shown in the overview of an event. In the lines screen they are shown.
- Order in the overview: teams by name, within them lines by order, then goalies, then «Ohne Linie». People by last name, then first name.
- Dates in the format «Di 17.11.», times «18:30». Full date with year only if it is not the current year.
