# The connection to swiss unihockey

When does the app ask swiss unihockey, what does it keep, and what sets off a sync? This page explains how it works.
The binding requirements are in [06-swiss-unihockey.md](requirements/06-swiss-unihockey.md) (SUH-…), the decisions in
[decisions.md](decisions.md) (E-275, E-276).

**In short**

- Pages show what is **stored**. swiss unihockey is asked only if a match can have changed something since.
- On a **match day** the background asks about every 10 minutes until all results and reports are in.
- On **any other day** the only question is «are there matches?»: one request per linked team. In the break it is one
  per week.
- **Test environments** ask a mock and send nothing to swiss unihockey, unless `STV_SU_LIVE=true`.

Colours in all diagrams: 🟨 what sets something off · 🟩 what decides · 🟦 what is stored · 🟥 swiss unihockey · 🟪 what
people see.

## 1 · The big picture

```mermaid
flowchart LR
  bg["⏱ Background<br/>looks every 2 minutes"]
  open["👀 Somebody<br/>opens a page"]
  hand["👆 Button<br/>or new link"]
  rules{"🧭 Freshness rules<br/>can a match have<br/>changed it?"}
  store[("🗄 PostgreSQL<br/>what was loaded")]
  su["🏑 swiss unihockey<br/>wc.swissunihockey.ch"]
  md["Match days"]
  lg["League page"]
  sc["Scorers"]
  an["Team analysis"]
  ach["Achievements"]
  bg --> rules
  open --> rules
  rules -- "no: use what is stored" --> store
  rules -- "yes: ask" --> su
  hand -- "always asks" --> su
  su -- "every answer is kept" --> store
  store --> md & lg & sc & an & ach

  classDef trigger fill:#FCE8B2,stroke:#C99A2E,color:#1F2937
  classDef rule fill:#CFE8D5,stroke:#4F8A63,color:#1F2937
  classDef store fill:#CFE2F5,stroke:#4A7FB0,color:#1F2937
  classDef su fill:#F8CFC6,stroke:#C4604A,color:#1F2937
  classDef page fill:#E2D9F3,stroke:#7C66AC,color:#1F2937
  class bg,open,hand trigger
  class rules rule
  class store store
  class su su
  class md,lg,sc,an,ach page
```

## 2 · What sets something off

| Trigger | When | Asks swiss unihockey |
|---|---|---|
| **Background** (`SyncJob` → `SuRefresh`) | looks every 2 minutes | only what is due, mostly nothing |
| **«Jetzt abgleichen»** (coach, admin) | on tap | always: 1 match list per link |
| **«Neu laden»** on the league page (admin) | on tap | always: match list + table |
| **Team linked**, or a link removed while another remains | at once | always: 1 match list per link + table |
| **Link dialog** opened | each time | the teams of the club, 1 request |
| **Scorers** opened | each time | only what is missing or due |
| **Team analysis** opened | each time | only what is missing or due |
| **Achievements** (opening the app, after a save) | each time | only reports of own matches that are missing or due |
| **Match days, calendar, league page** opened | – | never |

### What the background does in one run

```mermaid
flowchart TD
  tick["⏱ Every 2 minutes,<br/>for each linked team"] --> q1{"Is the own<br/>match list due?"}
  q1 -- yes --> r1["Ask for the match list<br/>1 request per link"]
  r1 --> s1["Update match days,<br/>notify about changes"]
  q1 -- no --> q2
  s1 --> q2{"Other matches of<br/>the group due?"}
  q2 -- yes --> r2["Ask for as few lists as possible<br/>one list tells both opponents"]
  q2 -- no --> q3
  r2 --> q3{"New result the table<br/>does not count yet?"}
  q3 -- yes --> r3["Ask for the table<br/>1 request"]
  q3 -- no --> q4
  r3 --> q4{"Report of a match of the<br/>last 36 hours due?"}
  q4 -- yes --> r4["Ask for the report<br/>1 request per match"]
  q4 -- no --> done(["✅ Done, next team"])
  r4 --> done

  classDef trigger fill:#FCE8B2,stroke:#C99A2E,color:#1F2937
  classDef rule fill:#CFE8D5,stroke:#4F8A63,color:#1F2937
  classDef store fill:#CFE2F5,stroke:#4A7FB0,color:#1F2937
  classDef su fill:#F8CFC6,stroke:#C4604A,color:#1F2937
  class tick trigger
  class q1,q2,q3,q4 rule
  class r1,r2,r3,r4 su
  class s1,done store
```

On a day without matches, all four answers are «no» except once after 04:30, when the own match list is due.

## 3 · A match day, minute by minute

Example: a match starts at 14:00 and swiss unihockey publishes the result at 15:15.

```mermaid
%%{init: {"theme":"base","themeVariables":{"taskBkgColor":"#CFE2F5","taskBorderColor":"#4A7FB0","taskTextColor":"#1F2937","taskTextDarkColor":"#1F2937","taskTextOutsideColor":"#6B7280","activeTaskBkgColor":"#CFE8D5","activeTaskBorderColor":"#4F8A63","critBkgColor":"#F8CFC6","critBorderColor":"#C4604A","doneTaskBkgColor":"#FCE8B2","doneTaskBorderColor":"#C99A2E","sectionBkgColor":"#F3F4F6","altSectionBkgColor":"#FFFFFF","gridColor":"#9CA3AF"}}}%%
gantt
  title One match at 14:00
  dateFormat HH:mm
  axisFormat %H:%M
  tickInterval 30minute
  todayMarker off
  section Hall
  Match is played                    :done, 14:00, 75m
  section App
  Nothing to ask yet                 :14:00, 30m
  Match list every 10 minutes        :crit, 14:30, 50m
  Result seen, then table and report :active, 15:20, 10m
  Report again, if it has no goals yet :15:30, 90m
  Look for corrections               :crit, 17:00, 10m
```

```mermaid
%%{init: {"theme":"base","themeVariables":{"actorBkg":"#CFE2F5","actorBorder":"#4A7FB0","actorTextColor":"#1F2937","noteBkgColor":"#FCE8B2","noteBorderColor":"#C99A2E","noteTextColor":"#1F2937","labelBoxBkgColor":"#CFE8D5","labelBoxBorderColor":"#4F8A63","labelTextColor":"#1F2937"}}}%%
sequenceDiagram
  autonumber
  participant B as ⏱ Background
  participant D as 🗄 Store
  participant S as 🏑 swiss unihockey
  participant P as 📱 Open scorers page
  Note over B,S: 04:30 · daily check
  B->>S: Match list
  S-->>D: Match today at 14:00
  Note over B,S: 14:30 to 15:10 · every 10 minutes
  loop until the result is there
    B->>S: Match list
    S-->>D: No result yet
  end
  Note over B,S: 15:20 · the result is there
  B->>S: Match list
  S-->>D: Result 5:3
  B->>S: Table
  B->>S: Match report
  S-->>D: New table, goals and assists
  loop every 2 minutes
    P->>D: Anything new?
    D-->>P: New scorers
  end
  Note over P,D: The page asks the app, not swiss unihockey
  Note over B,S: 17:00 and 04:30 the next morning · corrections
  B->>S: Match list, table and report once more
```

The matches of the **other teams of the group** run the same way, also on days when our team does not play: the
scorers and the table depend on them.

### The life of a match

```mermaid
stateDiagram-v2
  direction TB
  [*] --> Planned
  Planned --> Due: 30 min after the start
  Due --> Result: result arrives
  Due --> Overdue: 6 h without a result
  Overdue --> Result: result arrives
  Result --> Checked1: 3 h after the start
  Checked1 --> Final: 04.30 the next morning
  Final --> [*]
  Planned: 📅 Planned<br/>checked once a day
  Due: 🔴 Due<br/>every 10 min
  Overdue: ⏳ Overdue<br/>once a day, up to 14 days
  Result: 🏁 Result known<br/>table and report loaded
  Checked1: 🔍 Corrections, 1st look
  Final: ✅ Final<br/>not asked for again
```

«Overdue» keeps a match that was abandoned or forgotten from being asked for every 10 minutes forever.

## 4 · The year

```mermaid
flowchart LR
  A["🏑 Match day<br/><b>about every 10 min</b><br/>until all results are in"]
  B["📆 Season, no match<br/><b>once a day</b> at 04:30<br/>1 request per linked team"]
  C["🏖 Break, no match ahead<br/><b>once a week</b><br/>1 request per linked team"]
  B -- "a match is due" --> A
  A -- "results, reports and<br/>corrections are in" --> B
  B -- "last match played" --> C
  C -- "new matches published" --> B

  classDef hot fill:#F8CFC6,stroke:#C4604A,color:#1F2937
  classDef warm fill:#FCE8B2,stroke:#C99A2E,color:#1F2937
  classDef cold fill:#CFE2F5,stroke:#4A7FB0,color:#1F2937
  class A hot
  class B warm
  class C cold
```

In the break, new matches can therefore show up to a week late. «Jetzt abgleichen» gets them at once.

### How many requests is that?

With ten linked teams, a weekday without matches costs **10 requests**, a week in the break also **10**.

A match day, calculated for one group with four matches at 14:00 whose results are all there at 15:20:

```mermaid
%%{init: {"theme":"base","themeVariables":{"xyChart":{"plotColorPalette":"#DB7A64"}}}}%%
xychart-beta
  title "Requests for four matches of one group"
  x-axis ["14:30-15:20", "15:20 results", "17:00 corrections", "04:30 corrections"]
  y-axis "Requests" 0 --> 30
  bar [24, 5, 9, 9]
```

- 14:30 to 15:20: 6 rounds × 4 match lists = 24
- 15:20: 1 table + 4 reports = 5
- Each look for corrections: 4 lists + 1 table + 4 reports = 9
- **Together 47.** Results that arrive later, or reports without goals, add to it.

Per week with ten linked teams, calculated and not measured (E-276, O-23): about **10** in the break, **70** in a week
without matches, and about **1,140** if all ten groups play. That last one is the price for results that come by
themselves; `INTERVAL` and `DUE_AFTER` in `FreshnessRules` lower it.

### While a match is running

The match list then names a score with a star («0:0*»). The app does not count it as a result. Goals, scorers and
assists come with the report, and swiss unihockey gives that only for finished matches. The live ticker with every goal
(`/game_events`) is not part of the free interface.

## 5 · What is stored

```mermaid
flowchart LR
  e1["<b>Match list</b><br/>/games?mode=team"]
  e2["<b>Table</b><br/>/rankings"]
  e3["<b>Match report</b><br/>/games/:id/summary"]
  e4["<b>Line-up</b><br/>/games/:id/teams/…/players"]
  e5["<b>Championship or cup</b><br/>/games/:id"]
  e6["<b>Earlier meetings</b><br/>/games?mode=direct"]
  e7["<b>Earlier seasons</b><br/>/teams/:id/statistics"]
  ev[("event, match<br/>our match days")]
  ls[("league_snapshot<br/>table and matches<br/>per linked team")]
  c[("su_cache<br/>one row per answer")]
  p1["Match days, calendar"]
  p2["League page"]
  p3["Scorers"]
  p4["Team analysis"]
  p5["Achievements"]
  e1 --> c
  e1 --> ev
  e1 --> ls
  e2 --> ls
  e2 -- "other groups" --> c
  e3 --> c
  e4 --> c
  e5 --> c
  e6 --> c
  e7 --> c
  ev --> p1
  ls --> p2
  ls --> p3
  ls --> p4
  c --> p3
  c --> p4
  c --> p5

  classDef su fill:#F8CFC6,stroke:#C4604A,color:#1F2937
  classDef store fill:#CFE2F5,stroke:#4A7FB0,color:#1F2937
  classDef page fill:#E2D9F3,stroke:#7C66AC,color:#1F2937
  class e1,e2,e3,e4,e5,e6,e7 su
  class ev,ls,c store
  class p1,p2,p3,p4,p5 page
```

Each answer is stored **once** and shared: a match report the scorers loaded is there for the team analysis and the
achievements too.

| What | Key in `su_cache` | Asked for again |
|---|---|---|
| Match list of a team | `matches:<team>:<season>` | on a match day; linked teams also once a day; weekly if no match is ahead |
| Table of a group of ours | (`league_snapshot`) | when there is a result it does not count, and for corrections |
| Table of another group | `table:<team>:<season>` | at most once a day, when somebody opens the analysis |
| Report with goals | `report:<match>` | twice for corrections, then never |
| Report without goals, or none (forfeit) | `report:<match>` | every 10 min until 3 h after the start, then every 12 h, for 14 days |
| Line-up | `lineup:<match>:<side>` | never; empty ones like a report without goals |
| Championship or cup | `competition:<match>` | never; only asked if a team has more matches than the table counts |
| Earlier meetings, earlier seasons | `encounters:<match>`, `history:<team>` | after a further match was played |

`loaded_at` says when swiss unihockey answered, `failed_at` when it last did not. «There is none» is an answer too: it is
stored with an empty `payload`.

## 6 · One request, step by step

What happens when a page or the background needs something:

```mermaid
flowchart TD
  need["Something is needed"] --> has{"Stored and<br/>still current?"}
  has -- yes --> use["Use it, no request"]
  has -- no --> run{"Already being<br/>asked for?"}
  run -- yes --> join["Wait for the same answer"]
  run -- no --> failed{"Failed in the<br/>last 5 minutes?"}
  failed -- yes --> old["Show what was stored before<br/>and say that data is missing"]
  failed -- no --> ask["Ask swiss unihockey<br/>at most 4 at a time"]
  ask --> ans{"Answer?"}
  join --> ans
  ans -- "data" --> keep["Store and show"]
  ans -- "there is none" --> none["Store «none», e.g. a forfeit"]
  ans -- "no answer" --> note["Note the failure,<br/>keep the older data"]
  ans -- "page waited 20 s" --> later["Show what is there,<br/>the request goes on"]
  note --> old

  classDef trigger fill:#FCE8B2,stroke:#C99A2E,color:#1F2937
  classDef rule fill:#CFE8D5,stroke:#4F8A63,color:#1F2937
  classDef store fill:#CFE2F5,stroke:#4A7FB0,color:#1F2937
  classDef su fill:#F8CFC6,stroke:#C4604A,color:#1F2937
  classDef page fill:#E2D9F3,stroke:#7C66AC,color:#1F2937
  class need trigger
  class has,run,failed,ans rule
  class use,join,keep,none,note store
  class ask su
  class old,later page
```

## 7 · When swiss unihockey does not answer

```mermaid
flowchart LR
  down["🏑 No answer"] --> page["👀 Page<br/>shows the older data,<br/>nobody asks again for 5 min"]
  down --> four["4 failures in a row<br/>the page asks for nothing more"]
  down --> back["⏱ Background<br/>stops after 2 teams in a row"]
  back --> md["Match day:<br/>again after 10 min"]
  back --> wd["Otherwise:<br/>again after 3 h"]
  down --> btn["👆 Button<br/>says so, changes nothing"]

  classDef su fill:#F8CFC6,stroke:#C4604A,color:#1F2937
  classDef page fill:#E2D9F3,stroke:#7C66AC,color:#1F2937
  classDef trigger fill:#FCE8B2,stroke:#C99A2E,color:#1F2937
  classDef rule fill:#CFE8D5,stroke:#4F8A63,color:#1F2937
  class down su
  class page,four,btn page
  class back trigger
  class md,wd rule
```

Nothing that was loaded is ever deleted because of an outage.

## 8 · Which environment asks whom

```mermaid
flowchart LR
  prod["🏟 Production"] --> live["🏑 swiss unihockey"]
  env["🧪 Develop, previews,<br/>local development"] --> sw{"STV_SU_LIVE"}
  sw -- "not set (default)" --> mock["🎭 Mock<br/>our teams, made-up players"]
  sw -- "true" --> live
  tests["🤖 Automated tests"] --> sim["🧩 Simulator<br/>fixed data, fixed clock"]

  classDef trigger fill:#FCE8B2,stroke:#C99A2E,color:#1F2937
  classDef rule fill:#CFE8D5,stroke:#4F8A63,color:#1F2937
  classDef store fill:#CFE2F5,stroke:#4A7FB0,color:#1F2937
  classDef su fill:#F8CFC6,stroke:#C4604A,color:#1F2937
  class prod,env,tests trigger
  class sw rule
  class mock,sim store
  class live su
```

Production always asks swiss unihockey; `STV_SU_LIVE` has no effect there.

## 9 · Where to change it

| What | Where |
|---|---|
| All intervals and limits on this page | `FreshnessRules` (`swissunihockey/store`) |
| How often the background looks, or switching it off | `STV_SU_CRON` (`off`: never) |
| What one run does | `SuRefresh` |
| Storing, sharing, failures | `SuStore` |
| The addresses at swiss unihockey | `SuApi` |
| Mock or real interface | `SuSource`, `STV_SU_LIVE` |

Whoever changes an interval changes this page with it.
