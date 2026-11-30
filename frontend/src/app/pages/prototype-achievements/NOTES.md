# Prototype: achievements («Errungenschaften»)

Throwaway code. Delete this folder and the two routes `prototyp/errungenschaften…` in `app.routes.ts` once the
answer is recorded; the real feature is then specified (requirements, decision, API) and built properly.

## The question

Cyrille, 30.11.2026: bring gamification into the platform, above all to reward people who take care and always answer
on time. Cute, playful, with animations. Achievements exist per team or per club, and the team or the club can switch
each one on or off. Wanted: several design variants, several names per achievement, and an overview for admins of
everything there is and how to get it.

So: **what should it look like, which achievements do we want, and what are they called?**

## Round 1: four designs (commit ad88815)

«Vitrine» (medals in a trophy cabinet), «Stickerheft» (sticker album), «Hallenwimpel» (pennants on a cord, scoreboard,
tokens of the design «Sporthalle» only) and «Saisonweg» (a way from rank to rank with a mascot). Each announced a new
achievement with a full-screen celebration.

## Answer after round 1 (Cyrille, 30.11.2026)

- **Design: «Hallenwimpel», as banners.** The other three are deleted.
- **No full-screen celebration.** Achievements must not get in the way of using the app: a banner in the header or
  the footer says that something was earned.
- **The series is a ladder of levels of its own**: three levels after one week each, three after two weeks each, three
  after five, ten after ten (19 levels, 124 weeks). A missed deadline costs one level. The titles are job titles that
  get more and more absurd, from «Höggeli-Setzer» to «Oberster Magier der Terminbeantwortung» (changed after round 2, see below).
- **Everything else can be earned again and again**, most of it at most once per week (or month, match, season).
  Rarity stays. **No points and no ranks** for now.
- **Stars with a bar in the banner** for what counts towards thresholds («Hallenkilometer», «Frühschicht», «Krasses
  Pferd», «Tour de Mc», «Fels in der Brandung»).
- **Names can be overwritten.** Names that are cheeky, a brand or pop culture get a tamer default for junior teams;
  for actives they may be funnier.
- **Gender:** terms with a female and a male form exist in both and show by the gender of the person.
- **«Löli»**: a new rarity for teasing, negative achievements. Only in active teams, never in junior teams.
- **Challenge trophies** show whether one holds them now and how often one had them.
- **MVP** by a vote of the team after a match day, marked in the response lists. After the vote everyone hands out up
  to three smaller tokens.
- **The mascot is an octopus.**
- New achievements, new names and what is switched off: as in `catalogue-*.ts`.

## Round 2 (commit ab51b89)

The design «Hallenwimpel» only, the series as levels, the banner at the edge of the screen, «Löli», names per
audience and by gender, the octopus, the vote after a match day.

## Answer after round 2 (Cyrille, 30.11.2026)

- **The series is good.** The last level is «Herrscherin über Raum, Zeit und Kalender»; from «Hüterin der heiligen
  Antwortfrist» on a level takes 20 weeks (18 levels, 174 weeks). «Höggeli» is spelt «Högeli».
- **A level that was never reached is secret.** Every level has a mascot of its own that fits its title.
- **Where an achievement has several names, it has several icons as well, and each team picks.** What junior and
  active teams get are only defaults. Example: cake for the women, beer for the men.
- **«Fels in der Brandung» becomes three achievements** (80 %, 90 %, 95 %).
- **Hardly any team keeps the attendance check.** «Fata Morgana» is about cancelling at short notice instead.
- New: «Okii 3 Uhr Morgens!» (03:00 to 04:00), a challenge trophy for the most penalty minutes. Changed: the hours
  of «Nachteule» and of «Uuf ond go Buure», «Stupser-Abo» after five times, names as in `catalogue-*.ts`.

## Round 3: what is here now

- `/prototyp/errungenschaften` (test mode only): «Meine Errungenschaften» of the made-up «Kim». The series on the
  scoreboard with the mascot of the level and a row of all levels (what was never reached is an outline with a
  question mark), the banners on cords per category, a mock of the vote after a match day and of the MVP in a list.
  The dashed box at the top is the tool of the prototype: the form of the person, the team Kim plays in (Herren,
  Damen, Junioren U14), whether the banner comes from the top or the bottom, and buttons that let things happen.
- `/prototyp/errungenschaften/katalog`: the overview for admins. The 18 levels with their mascots and titles, 72
  achievements in 9 categories with how to get them, the looks to pick per team, an own name, a switch, and a comment
  field each. All of it can be copied as text.
- Easter egg to try: tap the octopus eight times.

Nothing is stored or calculated in the backend. The colours of the octopus and the confetti are illustrations and
outside the tokens of `docs/design-principles.md` on purpose; everything else uses the tokens.

## Where the prototype departs from what was asked, and why

- **«Minus one level» also resets the way to the next level.** Otherwise a miss shortly before a level would cost
  nothing visible. Weeks without events and the summer break pause the series; an absence entered in advance counts
  as an answer.
- **Who picks a look:** the coaches for what is per team; for what is per club the admins, once for active and once
  for junior teams. The app derives nothing from who plays in a team: the women's team of the prototype has picked
  the cake, it is not given to it.
- **Being there is the answer «Dabei» that stands when the event begins**, for every achievement of «Präsenz», since
  hardly any team keeps the attendance check. Where a team does keep it, the check counts.
- **Of the three training banners a season gives only the highest one reached**, not all three at once.
- **«Fata Morgana» (cancelling at short notice) also hits who falls ill.** It therefore comes only at the third time
  in a season. Still the «Löli» most likely to hurt.
- **The trophy for the most penalty minutes cannot be calculated today**: the free interface of swiss unihockey names
  only the team for a penalty (SUH, `docs/requirements/06-swiss-unihockey.md`). It needs the partner access (match
  events) or coaches who enter penalties by hand. It is in the catalogue, marked «Braucht Neues».
- **Every «Löli» is secret, visible to the own team only, and proposed as switched off** until the coaches of an
  active team switch it on. «Kühlbox» is a «Löli» of the whole team for the same reason as above.
- **«MIP MIP» and «No you don't» work in minutes**, because the match report has no seconds. Many matches of the lower
  leagues and of juniors have no goals in the report: there the achievements of the field never fire.
- **The MIP is not voted on after a match day**: it goes to whoever got the most «Level-up» tokens in the season.
- **Tokens: at most one per team mate, none for oneself, and nobody sees who gave it.**
- **«Blind-Save»** goes to the goalies of the call-up; with two goalies both get it.
- **«Gratispizza» is per team**, so that the coaches decide themselves whether they promise a pizza. It counts 100
  weeks on time in total, not the level of the series.
- **«Minimum Erreicht»** is written «Minimum erreicht».

## What would have to be built first

- A mark on a team: junior team or not (default looks, «Löli»).
- The look and the own name of an achievement per team, and per kind of team for what belongs to the club.
- The vote after a match day (MVP and tokens).
- Achievements read `person.gender` (PTF-15). Without a gender both forms show («Königin / König»).
- The highest level a person ever reached, next to the current one.

## Still open

- Is one level back with the way reset right, or too hard at the levels of twenty weeks?
- Banner at the top or at the bottom?
- Who sees whose banners: only oneself, the team, the club? (Shown: nothing about others, except the MVP mark.)
- Should a person under 18 in an active team be spared the «Löli» as well (year of birth, PTF-15)?
- The mascots of the levels and the name of the octopus («Okti») are proposals.
