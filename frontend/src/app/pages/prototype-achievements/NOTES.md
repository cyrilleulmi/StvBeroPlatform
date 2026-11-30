# Prototype: achievements («Errungenschaften»)

Throwaway code. Delete this folder and the two routes `prototyp/errungenschaften…` in `app.routes.ts` once the
answer is recorded; the real feature is then specified (requirements, decision, API) and built properly.

## The question

Cyrille, 30.11.2026: bring gamification into the platform, above all to reward people who take care and always answer
on time. Cute, playful, with animations. Achievements exist per team or per club, and the team or the club can switch
each one on or off. Wanted: several design variants, several names per achievement, and an overview for admins of all
ranks and medals and how to get them.

So: **what should it look like, which achievements do we want, and what are they called?**

## What is here

- `/prototyp/errungenschaften?variant=A|B|C|D` (test mode only): four designs with the same made-up data of «Kim».
  - **A «Vitrine»**: medals on ribbons on the shelves of a trophy cabinet; a new medal drops in with rays and confetti.
  - **B «Stickerheft»**: a sticker album with numbered fields, the series as a stamp card; a new sticker comes out of a
    foil pack. Emoji as pictures.
  - **C «Hallenwimpel»**: in the design «Sporthalle»: scoreboard with flipping numbers, pennants on a cord, line icons,
    tokens only; a new pennant unrolls from the top.
  - **D «Saisonweg»**: a way from rank to rank with the mascot «Löchli», tasks of the week at the top, the
    achievements as tokens in a backpack; a new one makes the mascot cheer at the bottom without covering the page.
- `/prototyp/errungenschaften/katalog`: the overview for admins. 47 achievements in 7 categories, 7 ranks with three
  ladders of names, three names per achievement to choose from, a switch per achievement, the rules for points, and
  what the platform does not know yet («Braucht Neues»). Every achievement has a comment field, and one more stands
  at the end for everything else. The choice and the comments are kept in the browser, the names show in the designs,
  and all of it can be copied as text.
- Easter egg to try: tap the mascot seven times.

Nothing is stored or calculated in the backend. Fixed colours (metals, confetti, the mascot) are illustrations and
outside the tokens of `docs/design-principles.md` on purpose; variant C shows how it looks with tokens only.

## Answer

Open. To be filled in: the variant (or the parts of several), the names, which achievements stay, and the open points
below.

## Open points the prototype raised

- Do ranks and points reset with the season, or do they grow for ever? (Shown: for ever, never sinking.)
- Does an absence entered in advance count as «answered on time»? (Shown: yes.)
- Do weeks without events pause the series or break it? (Shown: pause.)
- Who sees whose achievements: only oneself, the team, the club? A ranking list was left out on purpose.
- MVP and MIP need a vote in the team, which does not exist yet.
- «Kühlbox» (penalties) is proposed as switched off by default.
