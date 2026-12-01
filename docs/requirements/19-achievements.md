# 19 · Achievements

Gamification («Errungenschaften»): people who take care and always answer on time are rewarded. Playful, with banners and a mascot, and never in the way of using the app (E-206). Worked out with a throwaway prototype in three rounds (30.11.–1.12.2026).

Status legend: see [README](../../README.md#requirement-status).

## Basics

| ID | Requirement | Status |
|---|---|---|
| ERR-01 | The club uses achievements only once an admin has switched them on (`/errungenschaften/einstellungen`, switch «Errungenschaften eingeschaltet»); they can be switched off again. While they are off nobody sees anything of them: no tile, no banner, no vote, and nothing is awarded. | Assumption |
| ERR-02 | An achievement belongs to a **team** or to the **club**. For a team its coaches decide (coaches of any team, RR-03): on or off, the look, an own name. For the club the admins decide, once for active teams and once for junior teams. What is switched off is neither awarded nor shown. | Decided (per team or club, each switches on and off), Assumption (per kind of team) |
| ERR-03 | Where another name wants another picture, an achievement has several **looks** (name and icon), e.g. «Biiiier» and «Kuuuchen». Each team picks its look and can overwrite the name (60 characters). Without a choice an active team gets the first look, a junior team the last, the tamer one. The app derives nothing from who plays in a team. A name with a female and a male form is written «Königin / König»; a person reads the form of her gender (PTF-15), both without one. | Decided (looks per team, defaults only, forms by gender), Assumption (junior default is the last look) |
| ERR-04 | A team can be marked as a **junior team** (on the settings of the achievements). A **«Löli»** is a teasing achievement for something that went wrong: it exists in active teams only, never in junior teams; it is switched off until the coaches switch it on; it is always secret. | Decided (Löli only for active teams), Assumption (off by default, mark on the team) |
| ERR-05 | **Being there** is, once an event is over: «anwesend» where the attendance check was recorded (PRS), otherwise the answer «dabei». Hardly any team keeps the check. | Decided (Cyrille, 1.12.2026), Assumption (the check wins where it exists) |
| ERR-06 | Only what happens from the day achievements were first switched on counts; cancelled events never count; a member counts from the day she joined the team (STA-07). | Assumption |
| ERR-07 | Awards are brought up to date when a person opens the app, changes the page (at most once a minute) and after she did something, for herself and for the members of her teams. Evaluating again never gives the same thing twice: every award is for a period (a week, a month, an event, a match). | Assumption |

## The series of answering on time

| ID | Requirement | Status |
|---|---|---|
| ERR-10 | **On time** means: the first answer to an event came before its response deadline (TER-09), whatever it was and whatever changed later. An absence entered in advance (ABS-03) and an answer a coach entered count as an answer. Events a person is only invited to (TER-15) have no deadline to meet. | Assumption |
| ERR-11 | The series is a ladder of **18 levels**. A week (Monday to Sunday, Europe/Zurich) in which every deadline was met is a step: three levels take one week each, three two, three five, three ten, six twenty (174 weeks in all). An event belongs to the week of its deadline. A week without a deadline changes nothing. | Decided (Cyrille, 30.11. and 1.12.2026) |
| ERR-12 | A week with a missed deadline costs **one level**, and the way to the next level begins again. Level 0 cannot be lost. | Decided (minus one level), Assumption (the way begins again) |
| ERR-13 | Every level has a title (a job title that gets more absurd, from «Högeli-Setzerin» to «Herrscherin über Raum, Zeit und Kalender») and an octopus dressed for it. A level a person has never reached is **secret**: an outline with a question mark, no title. A level she lost stays known. | Decided (Cyrille, 1.12.2026) |
| ERR-14 | «Gratispizza»: 100 weeks on time in total, also after a fall in the series; per team, so that the coaches decide whether they promise a pizza. | Decided (can be claimed from the coaches), Assumption (per team, in total) |

## What can be earned

| ID | Requirement | Status |
|---|---|---|
| ERR-20 | Every achievement has a kind: **once**; **again and again**, at most once per period, the banner counts («×7»); **stars**, a count with thresholds; **challenge trophy**. There are no points and no ranks. The catalogue below is binding; names, icons and descriptions are texts of the user interface. | Decided (no points, everything repeatable with a limit) |
| ERR-21 | Stars count over all seasons («Krasses Pferd»: the longest run of any season). The banner shows the stars and a bar to the next one. | Decided |
| ERR-22 | A challenge trophy is held by whoever leads in the team in the current season; several with the same number share it. The banner shows whether she holds it now and how often she got it. | Decided |
| ERR-23 | An achievement the platform has no data for is in the catalogue, marked «Wird noch nicht vergeben», and is never awarded: «Blitzmerker» (events do not know when they appeared), «Rettung in der Not», «Strafbank-Stammgast» (the free interface of swiss unihockey names only the team of a penalty, SUH). | Assumption |
| ERR-24 | Answers of a team. «Erste! / Erster!»: answered an event first herself, once per week. «WE’RE DOING OUR PART!»: a complete week in which every member met every deadline (teams of three or more). «Löli»: «Schlusslicht» five times in a row the last to answer (at least three answers), «Stupser-Abo» five times in a row reminded (BEN-01), «Pünktlich wie die Deutsche Bahn» ten deadlines missed in a row, «Fata Morgana» three late cancellations (ANM-10) in a season. | Decided (the achievements), Assumption (the thresholds) |
| ERR-25 | For the whole club. «I’M DOING MY PART!»: every complete week on time. «S Läbe im Greff»: a complete month with at least four deadlines and no reminder. «Bünzli auf Reisen»: an absence entered at least 31 days ahead, once per month. After a season with at least ten deadlines: «Pünktlich wie die SBB» none missed, «Mach ich immer so mit die Fernseher!» no late cancellation and at least ten times there. «Letsgoo»: push on, calendar subscribed, one answer given. «Sammelfieber» (off by default): 10, 25, 40 different achievements. | Decided, Assumption (thresholds) |
| ERR-26 | Being there (ERR-05). «Stammgast»: every practice of a complete month (at least four). «Hallenkilometer»: practices, stars at 10, 25, 50, 100, 250. «Frühschicht»: pre-trainings (TER-29), stars at 5, 10, 20, 40, 80. After a season with at least ten practices only the highest of «Trainings-Profi» (80 %), «Trainings-Königin / -König» (90 %), «Kei (anderi) Hobbys» (95 %); «Allzeit bereit» for every match day (at least three). «Bonusrunde»: a voluntary practice. «Apéro-Profi»: another event of the team. «Volles Haus»: a practice with every player who is not away with notice (at least five), once per week. «Harter Kern» (secret): a practice of two to five people that the whole team has answered. «Taxi Bero»: drove to a match day; «Tour de Mc»: the kilometres credited for it (DRV-05), stars at 100, 250, 500, 1000, 2500. «Löli» «Hallenallergie»: at less than a quarter of the practices of a month, without the ones away with notice. | Decided, Assumption (thresholds) |
| ERR-27 | Back after a pause: at least four practices missed in a row over at least 28 days within a season. «Phönix» if an absence «Verletzung» lies in the pause, «Sonnenbrand» for «Ferien», nothing for another reason, and the «Löli» «Lebenszeichen» without any absence. | Decided (Cyrille, 1.12.2026: only for an injury; one for holidays, a «Löli» without a word), Assumption (names, thresholds) |
| ERR-28 | The result of a match gives everybody who was at the match day. «Zu null»: won without a goal against. «Perfekter Sonntag»: at least two matches, all won. «Schützenfest»: ten or more goals. From the match report (SUH-17): «How the turntables»: won after being behind. «Löli» for the team: «Kühlbox» ten or more penalty minutes, «Tag der offenen Tür» (off) ten or more goals against. «Blind-Save»: the goalies who were there, for a match without a goal against. | Decided |
| ERR-29 | The goals of the match report give the scorers; a name of the report («A. Muster») stands for the one member it fits, for nobody if it fits none or several. «Party gestartet» the first goal of the match, «MIP MIP» a goal in the first minute, «No you don’t» levelling in the same or the next minute after the other team took the lead, «Biiiier» the tenth goal, «Es drettelet» three goals, «Chnopf uufgange» the first goal of the season, «Krasses Pferd» matches in a row with a goal or an assist (stars at 2, 3, 5, 10, 20). Trophies: «Torfabrik» most goals, «Zuckerpass» most assists, «Schützenkönigin / -könig» most goals in one match (at least two). Without goals in the report (lower leagues, juniors) only ERR-28 applies; achievements never fail because swiss unihockey does not answer. | Decided, Assumption (name matching) |
| ERR-31 | Secrets of the moment a person answers herself, each once per week: «Nachteule» 01:00–03:00, «Okii 3 Uhr Morgens!» 03:00–04:00, «Uuf ond go Buure» 04:00–05:30 (each without its end), «Schnapszahl» 11:11 or 22:22, «Buzzer Beater» in the last minute before the deadline, «Jein» the answer to one event changed five times, «Bunter Hund» all three answers in one week; «Neujahrs-Elan» on 1 January, once per year. Secrets of a day: «Schwarze Katze» a practice on a Friday 13th, «Samichlaus» a practice on 6 December, «Rüüdig» a match day on carnival Sunday (49 days before Easter). | Decided |
| ERR-32 | Easter egg «Oktopus-Freundin / -Freund»: the octopus of «Meine Errungenschaften» tapped eight times. | Decided |
| ERR-35 | **Beaten opponents** (secret): every win gives a banner for that opponent which counts the wins. It is called «<Gegner> besiegt» unless the coaches give it a name per opponent (60 characters), e.g. «Exorzist» for the Red Devils. | Decided (Cyrille, 1.12.2026) |

## The vote after a match day

| ID | Requirement | Status |
|---|---|---|
| ERR-40 | From the end of a match day for 72 hours everybody who was there (ERR-05) votes on its page; until then a vote can be changed. Who was not there sees that a vote runs. | Decided (a vote after the match day), Assumption (72 hours, who votes) |
| ERR-41 | One vote for the **MVP**: a player who was there, not oneself, or nobody. | Decided |
| ERR-42 | Up to three **tokens** («Maschine», «Level-up», «Laserpass», «Betonwand», «Krakenarm», «Stimmungskanone», «Kampfsau», «Schlitzohr», «Sportsgeist»), at most one per team mate, none for oneself. Nobody learns who gave a token. | Decided (three tokens), Assumption (one per mate, anonymous) |
| ERR-43 | When the vote closes, the player with the most votes is the MVP (several with the same number share it) and the tokens are awarded. | Assumption |
| ERR-44 | The MVP of the last match day of a team that is over is marked «MVP» in the response lists of its events, once the vote is closed, for everybody who sees the team. | Decided (marked in the lists until the next match day) |
| ERR-45 | «Senkrechtstarterin / Senkrechtstarter» (MIP): whoever got the most «Level-up» at a match day, at least two. | Decided (Cyrille, 1.12.2026: per match day), Assumption (at least two) |

## What people see

| ID | Requirement | Status |
|---|---|---|
| ERR-50 | Tile «Errungenschaften» → `/errungenschaften` («Meine Errungenschaften»): the series on a scoreboard with the octopus of the level, the row of all levels and the way to the next one; below it the banners of the club and of one team by category, as pennants on a cord. Who is in several teams picks the team. A tap on a banner says how to get it and what she has. Everybody sees only her own. | Decided (design «Hallenwimpel», banners) |
| ERR-51 | Something earned is told by a banner at the upper edge of the screen. It covers nothing that is needed, the page stays usable, it leaves after six seconds, a tap opens «Meine Errungenschaften». Of many at once the three newest are announced. There is no full-screen celebration. | Decided (must not get in the way), Assumption (upper edge, three at most) |
| ERR-52 | A secret achievement shows as «???» until it is found. | Decided |
| ERR-53 | `/errungenschaften/einstellungen` for coaches and admins: the kinds, the levels with their mascots, and every achievement with how to get it, its looks, an own name and a switch, per team and per kind of team; the mark «Juniorenteam» and the names of the opponents of a team. Changes are saved at once. | Decided (an overview of everything there is and how to get it) |

## Catalogue

Scope T = team, C = club. The names are the defaults of active teams; a second name is the look of junior teams.

| Category | Achievements |
|---|---|
| Antworten | C «I’M DOING MY PART!» / «Wochenwunder» · C «Blitzmerker» (ERR-23) · T «Erste! / Erster!» · C «S Läbe im Greff» / «Ohne Stupser» · C «Bünzli auf Reisen» / «Ferienplaner» |
| Präsenz | T «Stammgast» · T «Hallenkilometer» ★ · T «Trainings-Profi» · T «Trainings-Königin / Trainings-König» · T «Kei (anderi) Hobbys» / «Trainings-Champion» · T «Frühschicht» ★ · T «Bonusrunde» · T «Allzeit bereit» · T «Phönix» · T «Sonnenbrand» · T «Apéro-Profi» / «Mittendrin» |
| Gemeinsam | T «Volles Haus» · T «WE’RE DOING OUR PART!» / «Volle Bank» · T «Zu null» · T «How the turntables» / «Comeback» · T «Perfekter Sonntag» · T «Schützenfest» |
| Fahren | T «Taxi Bero» · T «Tour de Mc» / «Tour de Suisse» ★ · T «Rettung in der Not» (off, ERR-23) |
| Sammeln | C «Letsgoo» · C «Sammelfieber» ★ (off) |
| Auf dem Feld | T «Torfabrik», «Schützenkönigin / Schützenkönig», «Zuckerpass» (trophies) · T «Es drettelet» · T «Chnopf uufgange» · T «Party gestartet» · T «MIP MIP» / «Blitzstart» · T «No you don’t» · T «Biiiier» / «Kuuuchen» · T «Krasses Pferd» ★ · T «Blind-Save» · T «MVP» · T «Senkrechtstarterin / Senkrechtstarter» |
| Vom Team | T the nine tokens of ERR-42 («Kampfsau» / «Kämpferherz») |
| Geheim | C «Mach ich immer so mit die Fernseher!» / «Handschlag» · C «Pünktlich wie die SBB» · C «Nachteule» · C «Okii 3 Uhr Morgens!» · C «Uuf ond go Buure» / «Hahnenschrei» · C «Schnapszahl» / «Elf Uhr elf» · C «Buzzer Beater» · C «Jein» · C «Bunter Hund» · C «Schwarze Katze» · C «Samichlaus» · C «Rüüdig» · C «Neujahrs-Elan» · T «Harter Kern» · C «Oktopus-Freundin / Oktopus-Freund» · T «Gratispizza» · T «<Gegner> besiegt» |
| Löli | T «Pünktlich wie die Deutsche Bahn» · T «Fata Morgana» · T «Stupser-Abo» · T «Schlusslicht» · T «Hallenallergie» · T «Lebenszeichen» · T «Kühlbox» · T «Strafbank-Stammgast» (trophy, ERR-23) · T «Tag der offenen Tür» (off) |

## Names for beaten opponents, proposed

Entered in the club data set ([test-data.md](../test-data.md)); the teams will workshop them.

| Team | Opponent → name |
|---|---|
| Damen KF 1. Liga | Red Devils March-Höfe → «Exorzist» · Wild Goose → «Gansabhouet» (both Cyrille) · Chilis Rümlang-Regensdorf → «Entschärft» · ESV Eschenbach → «Bachab» · I. M. Davos-Klosters → «Murmeli im Winterschlaf» · Legion Wasserschloss → «Asterix» · Schatrine Bellach → «Ausgebellt» · UH Appenzell II → «Geheimrezept geknackt» · UHCevi Gossau → «Lagerfeuer gelöscht» · UHC Winterthur United → «Disunited» · Unihockey Erfunden → «Frei erfunden» · Vipers InnerSchwyz → «Schlangen beschworen» |
| Damen KF 3. Liga II | Black Creek Schwarzenbach → «Bach trockengelegt» · ESV Eschenbach → «Bachab» · HC Weggis-Küssnacht → «Gute Nacht, Küssnacht» · UHC JW Sursee 86 II → «Oldtimer abgeschleppt» · UHC Pinguin Schötz → «Aufs Glatteis geführt» · UH Eagles Sementina → «Flügel gestutzt» · Unihockey Limmattal → «Talfahrt» · Unihockey Ruswil → «Rus us de Halle» |

## Not part of it

- Points, ranks and leaderboards (decided: not for now).
- Seeing the banners of others, except the mark of the MVP (open, O-107).
- Own titles for the levels of the series, e-mail or push for achievements (later).
