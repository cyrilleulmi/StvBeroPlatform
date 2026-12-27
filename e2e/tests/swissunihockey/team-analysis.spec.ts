import { checkAccessibility, expect, login, reset, test } from "../helpers";

/**
 * SUH-17 · The team analysis: a team of swiss unihockey over a time span, on request next to the own team. Seed from
 * docs/test-data.md: Team 1 is linked with swiss unihockey (900001), second of «Gruppe 12»; the simulator knows the
 * whole group (matches, match reports, a cup match in August, matches of the season before, earlier matches between
 * two teams, earlier seasons). Anna plays in Team 1, Eva only in Team 2.
 */

const TEAM_1 = "10000000-0000-4000-8000-000000000001";
const EVENT_04 = "40000000-0000-4000-8000-000000000004";
const MUSTERDORF = 900011;
const BEISPIELSTADT = 900012;

test.beforeEach(async ({ request }) => {
  await reset(request);
});

test(
  "SUH-17: a team of the table opens its analysis: that team alone, over its last ten matches",
  { tag: "@desktop" },
  async ({ page }) => {
    await login(page, "anna");
    await page.goto("/swissunihockey");
    await expect(page.getByTestId("league-analysis-hint")).toHaveText(
      "Tippe auf ein Team, um es zu analysieren.",
    );
    // The own team is no link
    await expect(page.getByTestId("league-analysis-900001")).toHaveCount(0);
    await page
      .getByRole("link", { name: "UHC Musterdorf", exact: true })
      .click();

    await expect(page).toHaveURL(
      new RegExp(`/teams/${TEAM_1}/analyse/${MUSTERDORF}$`),
    );
    await expect(
      page.getByRole("heading", { level: 1, name: "Teamanalyse" }),
    ).toBeVisible();
    await expect(page).toHaveTitle(/Teamanalyse/);
    await expect(page.getByTestId("analysis-incomplete")).toHaveCount(0);

    // The analysed team alone, with its rank and league
    const versus = page.getByTestId("analysis-versus");
    await expect(versus.getByTestId("analysis-versus-team")).toContainText(
      "1.",
    );
    await expect(versus.getByTestId("analysis-versus-team")).toContainText(
      "UHC Musterdorf",
    );
    await expect(versus.getByTestId("analysis-versus-team")).toContainText(
      "Herren Kleinfeld 3. Liga · Gruppe 12",
    );
    await expect(versus.getByTestId("analysis-versus-own")).toHaveCount(0);
    // Without a choice: the last ten matches
    await expect(page.getByRole("combobox", { name: "Zeitraum" })).toHaveValue(
      "MATCHES",
    );
    await expect(
      page.getByRole("spinbutton", { name: "Anzahl Spiele" }),
    ).toHaveValue("10");
    await expect(page.getByTestId("analysis-range-text")).toContainText(
      "Letzte 10 Spiele",
    );
    // Nothing about the own team until it is asked for
    await expect(page.getByTestId("analysis-next")).toHaveCount(0);
    await expect(page.getByTestId("analysis-head-to-head")).toHaveCount(0);
    await expect(page.getByTestId("analysis-common")).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Mit Team 1 vergleichen" }),
    ).toHaveAttribute("aria-pressed", "false");

    // One column: the figures of the team
    const table = page.getByRole("table", { name: "Tabelle" });
    await expect(table.getByRole("columnheader")).toHaveText([
      "Angabe",
      "UHC Musterdorf",
    ]);
    await expect(
      table.getByTestId("analysis-row-points").getByRole("cell"),
    ).toHaveText(["11"]);

    // Six matches of the championship, the cup match of August and three of the season before
    const balance = page.getByRole("table", { name: "Bilanz" });
    await expect(
      balance.getByTestId("analysis-row-all").getByRole("cell"),
    ).toHaveText(["9 S · 1 U · 0 N, 65:30"]);
    await expect(page.getByTestId("analysis-balance")).toContainText(
      "Letzte 10 Spiele: alle Spiele bei swiss unihockey, auch Cupspiele.",
    );
    await expect(
      page
        .getByRole("table", { name: "Tore", exact: true })
        .getByTestId("analysis-row-goals-per-match")
        .getByRole("cell"),
    ).toHaveText(["6.5"]);

    // Form: letters with the match behind them, and the run
    const form = page.getByTestId("analysis-form");
    const teamForm = form.getByRole("list", {
      name: "Form von UHC Musterdorf",
    });
    await expect(teamForm.getByRole("listitem")).toHaveCount(5);
    await expect(teamForm.getByRole("listitem").first()).toContainText(
      "Sieg 8:2 bei UH Talmatt",
    );
    await expect(
      form.getByTestId("analysis-form-team").getByTestId("analysis-streak"),
    ).toHaveText("2 Siege in Folge");
    await expect(form.getByTestId("analysis-form-own")).toHaveCount(0);

    // Who scores, with jersey number and full name from the line-ups
    const scorers = page.getByRole("table", {
      name: "Wer bei UHC Musterdorf trifft",
    });
    await expect(scorers.getByRole("columnheader")).toHaveText([
      "Nr.",
      "Name",
      "Spiele",
      "Tore",
      "Assists",
      "Punkte",
      "Tore/Spiel",
      "Assists/Spiel",
    ]);
    const best = scorers.getByRole("row", { name: /Reto Zeller/ });
    await expect(best.getByRole("cell").first()).toHaveText("19");
    await expect(best.getByTestId("analysis-number-changed")).toHaveText(
      "vorher Nr. 9",
    );
    await expect(page.getByTestId("analysis-scorers-team")).toContainText(
      "Aus den Spielberichten von 10 von 10 Spielen.",
    );
    await expect(
      page.getByRole("table", { name: "Wer bei Team 1 trifft" }),
    ).toHaveCount(0);

    // Its matches of the time span, the latest first, and what comes next
    const results = page
      .getByRole("list", { name: "Spiele von UHC Musterdorf", exact: true })
      .getByRole("listitem");
    await expect(results).toHaveCount(10);
    await expect(results.first()).toContainText("So 15.11.2026");
    await expect(results.nth(6)).toContainText("Sa 22.08.2026");
    await expect(results.nth(6)).toContainText(
      "UHC Musterdorf – UH Talmatt 9:4",
    );
    await expect(results.last()).toContainText("Sa 08.11.2025");
    await expect(
      page
        .getByRole("list", { name: "Nächste Spiele von UHC Musterdorf" })
        .getByRole("listitem"),
    ).toContainText(["Auswärts bei Team 1", "Heim gegen Floorball Seetal"]);
    await expect(
      page
        .getByRole("list", { name: "Saisons von UHC Musterdorf" })
        .getByRole("listitem")
        .first(),
    ).toContainText("Herren KF 3. Liga · 1. Rang");
    await expect(page.getByTestId("analysis-open-at-su")).toHaveAttribute(
      "href",
      "https://www.swissunihockey.ch/de/team-detail/?team_id=900011",
    );
    await checkAccessibility(page);

    // Back to the overview of the team
    await page.getByRole("link", { name: "Zurück zu swiss unihockey" }).click();
    await expect(page).toHaveURL(
      new RegExp(`/swissunihockey\\?team=${TEAM_1}$`),
    );
  },
);

test("SUH-17: «Zeitraum» chooses the matches that count; the choice is in the URL", async ({
  page,
}) => {
  await login(page, "anna");
  await page.goto(`/teams/${TEAM_1}/analyse/${MUSTERDORF}`);
  const range = page.getByRole("combobox", { name: "Zeitraum" });
  await expect(range.getByRole("option")).toHaveText([
    "Letzte Spiele",
    "Letzte Saisons",
    "Nur diese Saison",
  ]);
  const results = page
    .getByRole("list", { name: "Spiele von UHC Musterdorf", exact: true })
    .getByRole("listitem");
  const all = page
    .getByRole("table", { name: "Bilanz" })
    .getByTestId("analysis-row-all")
    .getByRole("cell");

  // Only this season: the championship, without the cup match of 22 August
  await range.selectOption({ label: "Nur diese Saison" });
  await expect(page).toHaveURL(/\?zeitraum=saison$/);
  await expect(page.getByRole("spinbutton")).toHaveCount(0);
  await expect(page.getByTestId("analysis-range-text")).toContainText(
    "Saison 2026/27",
  );
  await expect(results).toHaveCount(6);
  await expect(all).toHaveText(["5 S · 1 U · 0 N, 38:17"]);
  await expect(page.getByTestId("analysis-results")).not.toContainText(
    "22.08.2026",
  );
  // The figures of the match reports follow the time span
  await expect(
    page
      .getByRole("table", { name: "Wer bei UHC Musterdorf trifft" })
      .getByRole("row", { name: /Reto Zeller/ })
      .getByRole("cell"),
  ).toHaveText(["19", "6", "16", "2", "18", "2.7", "0.3"]);
  // «Pascal Stalder» was in the line-up of five of the six matches (E-201)
  await expect(
    page
      .getByRole("table", { name: "Wer bei UHC Musterdorf trifft" })
      .getByRole("row", { name: /Pascal Stalder/ })
      .getByRole("cell")
      .nth(1),
  ).toHaveText("5");
  // The first and the second match of 24.10.2026, the one day with two
  const balance = page.getByRole("table", { name: "Bilanz" });
  await expect(
    balance.getByTestId("analysis-row-first-of-day").getByRole("cell"),
  ).toHaveText(["1 S · 0 U · 0 N, 9:3"]);
  await expect(
    balance.getByTestId("analysis-row-second-of-day").getByRole("cell"),
  ).toHaveText(["0 S · 1 U · 0 N, 3:3"]);
  await expect(balance.getByTestId("analysis-row-home")).toHaveCount(0);
  await expect(
    page
      .getByRole("table", { name: "Tore", exact: true })
      .getByTestId("analysis-row-period-1")
      .getByRole("cell"),
  ).toHaveText(["26:13 (6 Spiele)"]);
  await expect(
    page
      .getByRole("table", { name: "Tore", exact: true })
      .getByTestId("analysis-row-period-1")
      .getByRole("rowheader"),
  ).toHaveText("1. Drittel");
  await expect(
    page
      .getByRole("table", { name: "Spielverlauf" })
      .getByTestId("analysis-row-scored-first")
      .getByRole("cell"),
  ).toHaveText(["3 von 6"]);

  // The last seasons: two without a count; the summer counts for the season before
  await range.selectOption({ label: "Letzte Saisons" });
  await expect(page).toHaveURL(/\?zeitraum=saisons$/);
  const seasons = page.getByRole("spinbutton", { name: "Anzahl Saisons" });
  await expect(seasons).toHaveValue("2");
  await expect(page.getByTestId("analysis-range-text")).toContainText(
    "Letzte 2 Saisons",
  );
  await expect(results).toHaveCount(11);
  await seasons.fill("1");
  await seasons.blur();
  await expect(page).toHaveURL(/\?zeitraum=saisons&anzahl=1$/);
  await expect(results).toHaveCount(6);

  // The last matches, as many as asked for
  await range.selectOption({ label: "Letzte Spiele" });
  await expect(page).toHaveURL(
    new RegExp(`/teams/${TEAM_1}/analyse/${MUSTERDORF}$`),
  );
  const matches = page.getByRole("spinbutton", { name: "Anzahl Spiele" });
  await expect(matches).toHaveValue("10");
  await matches.fill("3");
  await matches.blur();
  await expect(page).toHaveURL(/\?anzahl=3$/);
  await expect(page.getByTestId("analysis-range-text")).toContainText(
    "Letzte 3 Spiele",
  );
  await expect(results).toHaveCount(3);
  await expect(all).toHaveText(["2 S · 1 U · 0 N, 17:8"]);

  await page.reload();
  await expect(
    page.getByRole("spinbutton", { name: "Anzahl Spiele" }),
  ).toHaveValue("3");
  await expect(results).toHaveCount(3);
});

test(
  "SUH-17: «Mit Team 1 vergleichen» puts the own team next to the analysed one",
  { tag: "@desktop" },
  async ({ page }) => {
    await login(page, "anna");
    await page.goto(`/teams/${TEAM_1}/analyse/${MUSTERDORF}?zeitraum=saison`);
    const compare = page.getByRole("button", {
      name: "Mit Team 1 vergleichen",
    });
    await expect(compare).toHaveAttribute("aria-pressed", "false");
    await compare.click();
    await expect(page).toHaveURL(/\?zeitraum=saison&vergleich=an$/);
    await expect(compare).toHaveAttribute("aria-pressed", "true");

    // Both teams with their rank
    const versus = page.getByTestId("analysis-versus");
    await expect(versus.getByTestId("analysis-versus-team")).toContainText(
      "UHC Musterdorf",
    );
    await expect(versus.getByTestId("analysis-versus-own")).toContainText("2.");
    await expect(versus.getByTestId("analysis-versus-own")).toContainText(
      "Team 1",
    );

    // The next match between the two leads to the match day
    const next = page.getByTestId("analysis-next");
    await expect(next).toContainText("So 22.11.2026 · 09:30");
    await expect(next).toContainText("Heim gegen UHC Musterdorf");
    await expect(
      next.getByRole("link", { name: "Zum Spieltag" }),
    ).toHaveAttribute("href", `/termine/${EVENT_04}`);

    // One row per figure, a column per team: the analysed team first
    const table = page.getByRole("table", { name: "Tabelle" });
    await expect(table.getByRole("columnheader")).toHaveText([
      "Angabe",
      "UHC Musterdorf",
      "Team 1",
    ]);
    await expect(
      table.getByTestId("analysis-row-points").getByRole("cell"),
    ).toHaveText(["11", "9"]);
    await expect(
      table.getByTestId("analysis-row-goals").getByRole("cell"),
    ).toHaveText(["38:17", "31:22"]);
    await expect(
      table.getByTestId("analysis-row-goal-difference").getByRole("cell"),
    ).toHaveText(["+21", "+9"]);

    const form = page.getByTestId("analysis-form");
    await expect(
      form.getByTestId("analysis-form-team").getByTestId("analysis-streak"),
    ).toHaveText("2 Siege in Folge");
    await expect(
      form.getByTestId("analysis-form-own").getByTestId("analysis-streak"),
    ).toHaveText("Zuletzt ein Sieg");

    const balance = page.getByRole("table", { name: "Bilanz" });
    await expect(
      balance.getByTestId("analysis-row-all").getByRole("cell"),
    ).toHaveText(["5 S · 1 U · 0 N, 38:17", "4 S · 1 U · 1 N, 31:22"]);
    await expect(
      balance.getByTestId("analysis-row-highest-win").getByRole("cell").first(),
    ).toHaveText("8:2 gegen UH Talmatt");
    const goals = page.getByRole("table", { name: "Tore", exact: true });
    await expect(
      goals.getByTestId("analysis-row-goals-per-match").getByRole("cell"),
    ).toHaveText(["6.3", "5.2"]);
    await expect(
      goals.getByTestId("analysis-row-period-1").getByRole("cell"),
    ).toHaveText(["26:13 (6 Spiele)", "14:10 (6 Spiele)"]);

    // Who scores: the analysed team first, then the own one
    await expect(
      page
        .getByRole("table", { name: "Wer bei UHC Musterdorf trifft" })
        .getByRole("row", { name: /Dario Gisler/ })
        .getByRole("cell"),
    ).toHaveText(["21", "6", "6", "8", "14", "1.0", "1.3"]);
    await expect(
      page
        .getByRole("table", { name: "Wer bei Team 1 trifft" })
        .getByRole("row", { name: /Anna Muster/ }),
    ).toBeVisible();

    // Matches between the two, over the seasons
    const headToHead = page.getByTestId("analysis-head-to-head");
    await expect(
      headToHead.getByTestId("analysis-head-to-head-balance"),
    ).toHaveText("1 Sieg · 0 Unentschieden · 3 Niederlagen · 16:22 Tore");
    const meetings = headToHead.getByRole("listitem");
    await expect(meetings).toHaveCount(4);
    await expect(meetings.first()).toContainText("Sa 07.11.2026");
    await expect(meetings.first()).toContainText("UHC Musterdorf – Team 1 6:3");
    await expect(meetings.first()).toHaveAttribute("data-outcome", "LOSS");
    await expect(meetings.last()).toContainText("Team 1 – UHC Musterdorf 6:4");
    await expect(meetings.last()).toContainText("Sieg");

    // Teams both have played in the time span
    const common = page.getByRole("table", { name: "Gemeinsame Gegner" });
    await expect(common.getByRole("rowheader")).toHaveText([
      "UHC Waldberg (5.)",
      "Unihockey Bergdorf (6.)",
      "STV Hügelwil (7.)",
      "UH Talmatt (8.)",
    ]);
    await expect(
      common.getByRole("row", { name: /UHC Waldberg/ }).getByRole("cell"),
    ).toHaveText(["7:3 S", "5:2 S"]);

    const course = page.getByRole("table", { name: "Spielverlauf" });
    await expect(
      course.getByTestId("analysis-row-scored-first").getByRole("cell"),
    ).toHaveText(["3 von 6", "5 von 6"]);
    await expect(
      course.getByTestId("analysis-row-won-conceding-first").getByRole("cell"),
    ).toHaveText(["2 von 6 Spielen", "0 von 6 Spielen"]);
    // Behind at any time: the own team also after leading first
    await expect(
      course.getByTestId("analysis-row-won-trailing").getByRole("cell"),
    ).toHaveText(["2 von 6 Spielen", "1 von 6 Spielen"]);
    await expect(
      page.getByRole("list", { name: "Saisons von Team 1" }),
    ).toBeVisible();
    await checkAccessibility(page);

    // Off again: the own team is gone, the time span stays
    await compare.click();
    await expect(page).toHaveURL(/\?zeitraum=saison$/);
    await expect(table.getByRole("columnheader")).toHaveText([
      "Angabe",
      "UHC Musterdorf",
    ]);
    await expect(page.getByTestId("analysis-head-to-head")).toHaveCount(0);
  },
);

test("SUH-17: any team by «Team», its team ID or a link of swissunihockey.ch", async ({
  page,
}) => {
  await login(page, "anna");
  await page.goto("/swissunihockey");
  // Without a team: the page asks for one
  await page.getByRole("link", { name: "Anderes Team analysieren" }).click();
  await expect(page).toHaveURL(new RegExp(`/teams/${TEAM_1}/analyse$`));
  await expect(page.getByTestId("analysis-choose")).toHaveText(
    "Wähle ein Team oder gib eine Team-ID ein.",
  );
  await expect(page.getByTestId("analysis-versus")).toHaveCount(0);

  // A link of swissunihockey.ch
  const other = page.getByRole("textbox", {
    name: "Team-ID oder Link von swissunihockey.ch",
  });
  await other.fill(
    "https://www.swissunihockey.ch/de/team-detail/?team_id=900012",
  );
  await page.getByRole("button", { name: "Analysieren" }).click();
  await expect(page).toHaveURL(
    new RegExp(`/teams/${TEAM_1}/analyse/${BEISPIELSTADT}$`),
  );
  await expect(page.getByTestId("analysis-versus-team")).toContainText(
    "Unihockey Beispielstadt",
  );

  // Something without a team ID
  await other.fill("Musterdorf");
  await page.getByRole("button", { name: "Analysieren" }).click();
  await expect(page.getByTestId("analysis-controls").getByRole("alert")).toHaveText(
    "Das ist keine Team-ID und kein Link mit einer Team-ID.",
  );
  await expect(other).toHaveAttribute("aria-invalid", "true");
  await expect(page).toHaveURL(
    new RegExp(`/teams/${TEAM_1}/analyse/${BEISPIELSTADT}$`),
  );

  // A team ID: the own team can be analysed too, but not compared with itself
  await other.fill("900001");
  await other.press("Enter");
  await expect(page).toHaveURL(new RegExp(`/teams/${TEAM_1}/analyse/900001$`));
  await expect(page.getByTestId("analysis-versus-team")).toContainText(
    "Team 1",
  );
  await expect(
    page.getByRole("table", { name: "Wer bei Team 1 trifft" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Mit Team 1 vergleichen" }),
  ).toHaveCount(0);

  // «Team»: every team of the own table
  const team = page.getByRole("combobox", { name: "Team", exact: true });
  await expect(team).toHaveValue("900001");
  await expect(team.getByRole("option")).toHaveCount(8);
  await expect(team.getByRole("option").nth(1)).toHaveText(
    "2. Team 1 (unser Team)",
  );
  await team.selectOption({ label: "1. UHC Musterdorf" });
  await expect(page).toHaveURL(
    new RegExp(`/teams/${TEAM_1}/analyse/${MUSTERDORF}$`),
  );
  await expect(page.getByTestId("analysis-versus-team")).toContainText(
    "UHC Musterdorf",
  );
  await page.reload();
  await expect(
    page.getByRole("combobox", { name: "Team", exact: true }),
  ).toHaveValue(String(MUSTERDORF));
});

test("SUH-17: the matches of the overview and of the match day open the analysis of their opponent", async ({
  page,
}) => {
  await login(page, "anna");
  await page.goto("/swissunihockey");
  // «Kommende Spiele»: second match, at «Unihockey Beispielstadt»
  const upcoming = page.getByTestId("league-upcoming-5000002");
  await upcoming
    .getByRole("link", { name: "Teamanalyse von Unihockey Beispielstadt" })
    .click();
  await expect(page).toHaveURL(
    new RegExp(`/teams/${TEAM_1}/analyse/${BEISPIELSTADT}$`),
  );
  await expect(
    page.getByRole("heading", { level: 1, name: "Teamanalyse" }),
  ).toBeVisible();

  // «Letzte Resultate»
  await page.goto("/swissunihockey");
  await page
    .getByTestId("league-result-5000016")
    .getByRole("link", { name: "Teamanalyse von Unihockey Bergdorf" })
    .click();
  await expect(page).toHaveURL(new RegExp(`/teams/${TEAM_1}/analyse/900015$`));

  // The matches of the match day
  await page.goto(`/termine/${EVENT_04}`);
  const matches = page.getByTestId("matches");
  await expect(matches.getByTestId("match-analysis")).toHaveCount(2);
  await matches
    .getByRole("link", { name: "Teamanalyse von UHC Musterdorf" })
    .click();
  await expect(page).toHaveURL(
    new RegExp(`/teams/${TEAM_1}/analyse/${MUSTERDORF}$`),
  );
  await expect(page.getByTestId("analysis-versus")).toContainText(
    "UHC Musterdorf",
  );
});

test("SUH-09: without swiss unihockey the analysis shows the table and says that a part is missing", async ({
  page,
  request,
}) => {
  const response = await request.put("/api/test/swiss-unihockey/matches", {
    data: { suTeamId: MUSTERDORF, matches: [], unavailable: true },
  });
  expect(response.status()).toBe(204);
  await login(page, "anna");
  await page.goto(
    `/teams/${TEAM_1}/analyse/${MUSTERDORF}?zeitraum=saison&vergleich=an`,
  );

  await expect(page.getByTestId("analysis-incomplete")).toHaveText(
    "swiss unihockey war nicht erreichbar. Ein Teil der Angaben fehlt oder ist nicht aktuell.",
  );
  // A team of the own table is known from the league data last loaded
  await expect(page.getByTestId("analysis-versus-team")).toContainText(
    "UHC Musterdorf",
  );
  await expect(
    page
      .getByRole("table", { name: "Tabelle" })
      .getByTestId("analysis-row-points")
      .getByRole("cell"),
  ).toHaveText(["11", "9"]);
  await expect(page.getByTestId("analysis-results")).toContainText(
    "Keine Spiele im Zeitraum.",
  );
  await expect(page.getByTestId("analysis-scorers-team")).toContainText(
    "swiss unihockey hat für diese Spiele keine Tore mit Namen erfasst.",
  );
  // The own team is known from the league data
  await expect(
    page.getByRole("table", { name: "Wer bei Team 1 trifft" }),
  ).toBeVisible();
});

test.describe("refused", () => {
  test.use({
    expectedConsoleErrors: [/403 \(Forbidden\)|404 \(Not Found\)/],
  });

  test("SUH-17: only for those who see the team, and only for teams swiss unihockey knows", async ({
    page,
  }) => {
    await login(page, "eva");
    await page.goto(`/teams/${TEAM_1}/analyse/${MUSTERDORF}`);
    await expect(page.getByRole("alert")).toBeVisible();
    await expect(page.getByTestId("analysis-versus")).toHaveCount(0);

    await login(page, "anna");
    await page.goto(`/teams/${TEAM_1}/analyse/900002`);
    await expect(page.getByRole("alert")).toHaveText(
      "swiss unihockey kennt kein Team mit der ID 900002.",
    );
  });
});

test("SUH-17, E-198: the tile «Teamanalyse» on the start page opens the analysis of the own team", async ({ page }) => {
  await login(page, "anna");
  await page.goto("/");
  const tile = page.getByTestId("tile-teamanalyse");
  await expect(tile).toContainText("Teamanalyse");
  await tile.click();
  await expect(page).toHaveURL(new RegExp(`/teams/${TEAM_1}/analyse$`));
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await checkAccessibility(page);
});

test("E-201: «Ohne Cupspiele» leaves the cup match out of every figure", async ({
  page,
}) => {
  await login(page, "anna");
  await page.goto(`/teams/${TEAM_1}/analyse/${MUSTERDORF}`);
  const results = page.getByTestId("analysis-results");
  const goals = page.getByRole("table", { name: "Tore", exact: true });
  // The cup match of 22.08.2026 is one of the last ten, and the only one with a third period
  await expect(results).toContainText("22.08.2026");
  await expect(
    goals.getByTestId("analysis-row-period-3").getByRole("rowheader"),
  ).toHaveText("3. Drittel");
  await expect(
    goals.getByTestId("analysis-row-period-3").getByRole("cell"),
  ).toContainText("(1 Spiel)");

  const without = page.getByRole("button", { name: "Ohne Cupspiele" });
  await expect(without).toHaveAttribute("aria-pressed", "false");
  await without.click();
  await expect(page).toHaveURL(/cup=aus/);
  await expect(without).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("analysis-range-text")).toContainText(
    "Letzte 10 Spiele, ohne Cupspiele",
  );
  // Ten matches again, without the cup match and without a third period
  await expect(results).not.toContainText("22.08.2026");
  await expect(results.getByRole("listitem")).toHaveCount(10);
  await expect(goals.getByTestId("analysis-row-period-3")).toHaveCount(0);
  await expect(page.getByTestId("analysis-balance")).toContainText(
    "nur Meisterschaft",
  );
  await checkAccessibility(page);

  // Off again: the cup match is back
  await without.click();
  await expect(page).not.toHaveURL(/cup=/);
  await expect(results).toContainText("22.08.2026");
});
