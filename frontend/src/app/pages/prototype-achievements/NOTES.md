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
  get more and more absurd, from «Höggeli-Setzer» to «Oberster Magier der Terminbeantwortung».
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

## Round 2: what is here now

- `/prototyp/errungenschaften` (test mode only): «Meine Errungenschaften» of the made-up «Kim». The series on the
  scoreboard with the octopus «Okti», the banners on cords per category, a mock of the vote after a match day and of
  the MVP in a list. The dashed box at the top is the tool of the prototype: who Kim is (female, male, no gender;
  active or junior team), whether the banner comes from the top or the bottom, and buttons that let things happen.
- `/prototyp/errungenschaften/katalog`: the overview for admins. The 19 levels with their titles, 68 achievements in 9
  categories with how to get them, own names per audience, a switch, and a comment field each. All of it can be copied
  as text.
- Easter egg to try: tap the octopus eight times.

Nothing is stored or calculated in the backend. The colours of the octopus and the confetti are illustrations and
outside the tokens of `docs/design-principles.md` on purpose; everything else uses the tokens.

## Where the prototype departs from what was asked, and why

- **«Minus one level» also resets the way to the next level.** Otherwise a miss shortly before a level would cost
  nothing visible. Weeks without events and the summer break pause the series; an absence entered in advance counts
  as an answer.
- **Every «Löli» is secret, visible to the own team only, and proposed as switched off** until the coaches of an
  active team switch it on. A badge for ten missed deadlines must not become something to collect on purpose, and it
  must not expose anyone in front of the club.
- **«Kühlbox» is a «Löli» of the whole team**, because the match report of swiss unihockey names only the team for a
  penalty. No «Löli» punishes what a person cannot help (illness, no car): absences that were entered do not count.
- **«MIP MIP» and «No you don't» work in minutes**, because the match report has no seconds. Many matches of the lower
  leagues and of juniors have no goals in the report: there the achievements of the field never fire.
- **The MIP is not voted on after a match day.** Improvement shows over a season: it goes to whoever got the most
  «Level-up» tokens in the season.
- **Tokens: at most one per team mate, none for oneself, and nobody sees who gave it**, so that three friends do not
  hand all of theirs to each other.
- **«Blind-Save»** goes to the goalies of the call-up; with two goalies both get it, as the report does not say who
  stood in the goal.
- **«Gratispizza» is per team**, so that the coaches decide themselves whether they promise a pizza. It counts 100
  weeks on time in total, not the level of the series.
- **«Biiiier» is «Kuuuchen» in junior teams**, «Schnapszahl» is «Elf Uhr elf», «Apéro-Profi» is «Mittendrin».
- **«Mach ich immer so mit die Ferneher!»** was taken as a typing error and reads «… Fernseher!».
- **Stars only where asked for**; everything else that had tiers is a plain counter now.

## What would have to be built first

- A mark on a team: junior team or not (names, «Löli»). Who plays in a junior team reads the tamer names of the
  achievements of the club as well.
- The vote after a match day (MVP and tokens).
- Achievements read `person.gender` (PTF-15). Without a gender both forms show («Königin / König»).

## Still open

- Is one level back with the way reset right, or too hard at the levels of ten weeks?
- The titles of the levels: proposals, to be worked on together.
- Banner at the top or at the bottom?
- Who sees whose banners: only oneself, the team, the club? (Shown: nothing about others, except the MVP mark.)
- Should a person under 18 in an active team be spared the «Löli» as well (year of birth, PTF-15)?
- The name of the octopus («Okti»).
