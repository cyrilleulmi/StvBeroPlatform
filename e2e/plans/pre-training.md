# Test plan · Pre-training («Vortraining»)

Requirements TER-29 to TER-32 and ANM-14 to ANM-18, decisions E-117, E-119, E-120 and E-121 · Tests: `../tests/pre-training.spec.ts` (V1–V4), `../tests/pre-training-responses.spec.ts` (V5–V9)

General for every case:

- Preparation: `POST /api/test/reset` (now = Mon 16.11.2026 06:00), then `POST /api/test/login` with `{ "loginKey": "petra" }` (coach of Team 1).
- Views: mobile 375×812 and desktop 1280×800, light and dark.
- Elements: switch «Mit Vortraining» (`pre-training-toggle`), fields «Was» (`pre-training-title`) and «Beginn» (`pre-training-time`); every place that shows a pre-training renders `pre-training` with the title and the start as «HH:mm»; the series page shows `series-pre-training`.

| No. | Case | Steps | Expected |
|---|---|---|---|
| V1 | Practice with pre-training | `/termine/neu`, practice Fri 20.11. 18:00–19:30; switch on; «Was» «Joggen»; «Beginn» 17:30 → «Termin speichern» | The start is suggested as 17:45 when the switch goes on; the event page shows «17:30» and «Joggen» |
| V2 | Start not before the practice | Same, «Beginn» 18:30; then 17:30 with an empty «Was» | «Das Vortraining muss vor dem Training beginnen.», then «Bitte angeben, was im Vortraining gemacht wird.»; both fields `aria-invalid`; nothing is saved |
| V3 | Remove | Event with pre-training → «Termin bearbeiten»; switch is on and the fields filled; switch off → «Änderungen speichern» | The event page shows no pre-training |
| V4 | Series | `/termine/neu?art=serie`, Monday 19:30–21:00, 16.11. to 14.12.; switch on; suggestion 19:15; «Joggen» 19:00 → «Serie anlegen» | The series page shows «19:00 Joggen»; the event of Mon 23.11. shows «19:00» and «Joggen» |

## Responses to the pre-training (ANM-14 to ANM-18)

Preparation for V5 to V9: after the reset Petra creates through the API a practice of Team 1 on Fri 20.11. 18:00–19:30 with the pre-training «Joggen» at 17:30. Anna and Lea play in Team 1, Petra coaches it.

Elements: the four buttons `response-with-pre-training`, `response-practice-only`, `response-declined`, `response-maybe`; the hint `pre-training-open`; in the overview the chip `overview-pre-training` per person and the count `overview-pre-training-total`; in the dialog «Antwort für … eintragen» the four radios of the group «Antwort»; `pre-training-count` inside `pre-training`.

| No. | Case | Steps | Expected |
|---|---|---|---|
| V5 | Four buttons on the event page | As Anna open the practice; «Mit Vortraining»; «Haupttraining»; reload; «Nicht dabei» (skip the reason) | Four buttons «Mit Vortraining», «Haupttraining», «Nicht dabei», «Vielleicht» in two rows of two, none pressed, no «Dabei». Then «Gespeichert: dabei, mit Vortraining.» and the mark «mit Vortraining», then «Gespeichert: dabei, nur Haupttraining.» and «ohne Vortraining»; kept after the reload; with «nicht dabei» the mark is gone |
| V6 | Four buttons on the card | As Anna `/termine`; on the card «Mit Vortraining»; reload | The square is exactly as wide as the counts; the counts go to «1 dabei»; other cards keep three buttons; the choice stays |
| V7 | Coach, on behalf, counts | As Petra «Mit Vortraining»; «Antwort für Anna Muster eintragen»: «Speichern» without a choice, then «dabei, mit Vortraining»; «Antwort für Lea Graf eintragen»: «dabei, nur Haupttraining» | Petra shows «mit Vortraining» in the coach block and is not counted. The dialog has four radios, none chosen, and says «Bitte eine Antwort wählen.»; Anna «mit Vortraining», Lea «ohne Vortraining»; «Vortraining» counts «1 dabei · 1 nicht dabei»; the dialog of Anna opens with her answer |
| V8 | «dabei» without a word on the pre-training | Anna answers «dabei» through the API, then opens the practice; «Haupttraining» | Both «dabei» buttons unpressed, the hint «Du bist dabei. Bitte wähle noch: mit Vortraining oder nur Haupttraining.», the mark «Vortraining offen»; after the tap the hint is gone |
| V9 | Count at the pre-training | As Anna `/termine`: «Haupttraining», then «Mit Vortraining». Petra enters herself and Lea with the pre-training. Then as Anna the card and the event page | The count after «Joggen» stays at 0 with «Haupttraining» and goes to 1 without reloading; then 2 on card and event page (coaches are not counted); no horizontal scroll bar on a phone |
