# 09 · Seasons

Status legend: see [README](../../README.md#requirement-status).

## Requirements

| ID | Requirement | Status |
|---|---|---|
| SAI-01 | Team memberships and lines apply per season. | Accepted |
| SAI-02 | Old seasons stay readable as an archive: teams, memberships, lines, events and responses. | Accepted |
| SAI-03 | There is always exactly one current season. By default the app shows it. If there is none, the app says so; an admin can create one or make one current right there (E-135). | Assumption |
| SAI-04 | When a new season is created, the teams, memberships and lines of the previous season can be taken over as a starting point and then adjusted. | Assumption |
| SAI-05 | The season of the app matches the season of swiss unihockey, so that the imported matches ([06](06-swiss-unihockey.md)) can be assigned unambiguously. | Assumption |
| SAI-06 | Admins create seasons and switch the current season. Before switching, the app asks and says what happens: everyone sees the chosen season, and the season before it goes into the archive (E-136). | Assumption |
| SAI-07 | Admins correct the name and the period of a season that is not archived, with the same checks as creating one (name unique, no overlap). A period that would leave events of the season outside of it is refused (409, rule SAI-07); archived seasons stay as they are (SAI-02). | Assumption (E-133) |
