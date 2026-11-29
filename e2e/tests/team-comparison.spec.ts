import { checkAccessibility, expect, login, reset, test } from "./helpers";

/**
 * SUH-17 · The team comparison: the own team and an opponent of its league table side by side. Seed from
 * docs/test-data.md: Team 1 is linked with swiss unihockey (900001), second of «Gruppe 12»; the simulator knows the
 * whole group (matches, match reports, earlier matches between two teams, earlier seasons). Anna plays in Team 1,
 * Eva only in Team 2.
 */

const TEAM_1 = "10000000-0000-4000-8000-000000000001";
const EVENT_04 = "40000000-0000-4000-8000-000000000004";
const MUSTERDORF = 900011;
const BEISPIELSTADT = 900012;

test.beforeEach(async ({ request }) => {
  await reset(request);
});

test(
  "SUH-17: a team of the table opens the comparison with everything for the match preparation",
  { tag: "@desktop" },
  async ({ page }) => {
    await login(page, "anna");
    await page.goto("/swissunihockey");
    await expect(page.getByTestId("league-compare-hint")).toHaveText(
      "Tippe auf ein Team, um es mit eurem zu vergleichen.",
    );
    // The own team is no link
    await expect(page.getByTestId("league-compare-900001")).toHaveCount(0);
    await page
      .getByRole("link", { name: "UHC Musterdorf", exact: true })
      .click();

    await expect(page).toHaveURL(
      new RegExp(`/teams/${TEAM_1}/vergleich/${MUSTERDORF}$`),
    );
    await expect(
      page.getByRole("heading", { level: 1, name: "Teamvergleich" }),
    ).toBeVisible();
    await expect(page).toHaveTitle(/Teamvergleich/);
    await expect(page.getByTestId("comparison-incomplete")).toHaveCount(0);

    // The two teams with their rank
    const versus = page.getByTestId("comparison-versus");
    await expect(versus.getByTestId("comparison-versus-own")).toContainText(
      "2.",
    );
    await expect(versus.getByTestId("comparison-versus-own")).toContainText(
      "Team 1",
    );
    await expect(
      versus.getByTestId("comparison-versus-opponent"),
    ).toContainText("1.");
    await expect(
      versus.getByTestId("comparison-versus-opponent"),
    ).toContainText("UHC Musterdorf");
    await expect(versus).toContainText("Herren Kleinfeld 3. Liga · Gruppe 12");

    // The next match between the two leads to the match day
    const next = page.getByTestId("comparison-next");
    await expect(next).toContainText("So 22.11.2026 · 09:30");
    await expect(next).toContainText("Heim gegen UHC Musterdorf");
    await expect(
      next.getByRole("link", { name: "Zum Spieltag" }),
    ).toHaveAttribute("href", `/termine/${EVENT_04}`);

    // Table: one row per figure, a column per team
    const table = page.getByRole("table", { name: "Tabelle" });
    await expect(table.getByRole("columnheader")).toHaveText([
      "Angabe",
      "Team 1",
      "UHC Musterdorf",
    ]);
    await expect(
      table.getByTestId("comparison-row-points").getByRole("cell"),
    ).toHaveText(["9", "11"]);
    await expect(
      table.getByTestId("comparison-row-goals").getByRole("cell"),
    ).toHaveText(["31:22", "38:17"]);
    await expect(
      table.getByTestId("comparison-row-goal-difference").getByRole("cell"),
    ).toHaveText(["+9", "+21"]);

    // Form: letters with the match behind them, and the run
    const form = page.getByTestId("comparison-form");
    const opponentForm = form.getByRole("list", {
      name: "Form von UHC Musterdorf",
    });
    await expect(opponentForm.getByRole("listitem")).toHaveCount(5);
    await expect(opponentForm.getByRole("listitem").first()).toContainText(
      "Sieg 8:2 bei UH Talmatt",
    );
    await expect(
      form
        .getByTestId("comparison-form-opponent")
        .getByTestId("comparison-streak"),
    ).toHaveText("2 Siege in Folge");
    await expect(
      form.getByTestId("comparison-form-own").getByTestId("comparison-streak"),
    ).toHaveText("Zuletzt ein Sieg");

    // Balance of the season and goals
    const balance = page.getByRole("table", { name: "Bilanz der Saison" });
    await expect(
      balance.getByTestId("comparison-row-all").getByRole("cell"),
    ).toHaveText(["4 S · 1 U · 1 N, 31:22", "5 S · 1 U · 0 N, 38:17"]);
    await expect(
      balance
        .getByTestId("comparison-row-highest-win")
        .getByRole("cell")
        .last(),
    ).toHaveText("8:2 gegen UH Talmatt");
    const goals = page.getByRole("table", { name: "Tore", exact: true });
    await expect(
      goals.getByTestId("comparison-row-goals-per-match").getByRole("cell"),
    ).toHaveText(["5.2", "6.3"]);
    await expect(
      goals.getByTestId("comparison-row-period-1").getByRole("cell"),
    ).toHaveText(["14:10", "26:13"]);

    // Who scores: the opponent first, most points first
    const scorers = page.getByRole("table", {
      name: "Wer bei UHC Musterdorf trifft",
    });
    await expect(scorers.getByRole("columnheader")).toHaveText([
      "Nr.",
      "Name",
      "Tore",
      "Assists",
      "Punkte",
      "Zuletzt",
    ]);
    // Jersey number and full name from the line-ups; he changed the number in November
    const best = scorers.getByRole("row", { name: /Reto Zeller/ });
    await expect(best.getByRole("cell")).toHaveText([
      "19",
      "16",
      "2",
      "18",
      "9",
    ]);
    await expect(best.getByTestId("comparison-number-changed")).toHaveText(
      "vorher Nr. 9",
    );
    await expect(scorers.getByTestId("comparison-number-changed")).toHaveCount(
      1,
    );
    await expect(
      scorers.getByRole("row", { name: /Dario Gisler/ }).getByRole("cell"),
    ).toHaveText(["21", "6", "8", "14", "3"]);
    await expect(scorers.getByRole("row")).toHaveCount(6);
    await expect(page.getByTestId("comparison-scorers-opponent")).toContainText(
      "Aus den Spielberichten von 6 von 6 Spielen.",
    );
    await expect(
      page
        .getByRole("table", { name: "Wer bei Team 1 trifft" })
        .getByRole("row", { name: /Anna Muster/ }),
    ).toBeVisible();

    // Matches between the two, over the seasons
    const headToHead = page.getByTestId("comparison-head-to-head");
    await expect(
      headToHead.getByTestId("comparison-head-to-head-balance"),
    ).toHaveText("1 Sieg · 0 Unentschieden · 3 Niederlagen · 16:22 Tore");
    const meetings = headToHead.getByRole("listitem");
    await expect(meetings).toHaveCount(4);
    await expect(meetings.first()).toContainText("Sa 07.11.2026");
    await expect(meetings.first()).toContainText("UHC Musterdorf – Team 1 6:3");
    await expect(meetings.first()).toHaveAttribute("data-outcome", "LOSS");
    await expect(meetings.last()).toContainText("Team 1 – UHC Musterdorf 6:4");
    await expect(meetings.last()).toContainText("Sieg");

    // Teams both have played
    const common = page.getByRole("table", { name: "Gemeinsame Gegner" });
    await expect(common.getByRole("rowheader")).toHaveText([
      "UHC Waldberg (5.)",
      "Unihockey Bergdorf (6.)",
      "STV Hügelwil (7.)",
      "UH Talmatt (8.)",
    ]);
    await expect(
      common.getByRole("row", { name: /UHC Waldberg/ }).getByRole("cell"),
    ).toHaveText(["5:2 S", "7:3 S"]);

    // Course of the matches, the matches of the opponent and its seasons
    const course = page.getByRole("table", { name: "Spielverlauf" });
    await expect(
      course.getByTestId("comparison-row-scored-first").getByRole("cell"),
    ).toHaveText(["5 von 6", "3 von 6"]);
    await expect(
      course
        .getByTestId("comparison-row-won-conceding-first")
        .getByRole("cell"),
    ).toHaveText(["0 von 1", "2 von 3"]);
    await expect(
      page
        .getByRole("list", { name: "Alle Spiele von UHC Musterdorf" })
        .getByRole("listitem"),
    ).toHaveCount(6);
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
    await expect(page.getByTestId("comparison-open-at-su")).toHaveAttribute(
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

test("SUH-17: «Gegner» switches to another team of the table, the choice is in the URL", async ({
  page,
}) => {
  await login(page, "anna");
  await page.goto(`/teams/${TEAM_1}/vergleich/${MUSTERDORF}`);
  const opponent = page.getByRole("combobox", { name: "Gegner" });
  await expect(opponent).toHaveValue(String(MUSTERDORF));
  // Every team of the table but the own one
  await expect(opponent.getByRole("option")).toHaveCount(7);

  await opponent.selectOption({ label: "3. Unihockey Beispielstadt" });
  await expect(page).toHaveURL(
    new RegExp(`/teams/${TEAM_1}/vergleich/${BEISPIELSTADT}$`),
  );
  await expect(page.getByTestId("comparison-versus-opponent")).toContainText(
    "Unihockey Beispielstadt",
  );
  // Not met in this season yet: the matches of the seasons before
  await expect(page.getByTestId("comparison-head-to-head-balance")).toHaveText(
    "1 Sieg · 1 Unentschieden · 0 Niederlagen · 9:7 Tore",
  );
  await expect(page.getByTestId("comparison-next")).toContainText(
    "Auswärts bei Unihockey Beispielstadt",
  );

  await page.reload();
  await expect(page.getByRole("combobox", { name: "Gegner" })).toHaveValue(
    String(BEISPIELSTADT),
  );
  await expect(
    page.getByRole("table", { name: "Wer bei Unihockey Beispielstadt trifft" }),
  ).toBeVisible();
});

test("SUH-17: the matches of the overview and of the match day open the comparison with their opponent", async ({
  page,
}) => {
  await login(page, "anna");
  await page.goto("/swissunihockey");
  // «Kommende Spiele»: second match, at «Unihockey Beispielstadt»
  const upcoming = page.getByTestId("league-upcoming-5000002");
  await upcoming
    .getByRole("link", { name: "Teamvergleich mit Unihockey Beispielstadt" })
    .click();
  await expect(page).toHaveURL(
    new RegExp(`/teams/${TEAM_1}/vergleich/${BEISPIELSTADT}$`),
  );
  await expect(
    page.getByRole("heading", { level: 1, name: "Teamvergleich" }),
  ).toBeVisible();

  // «Letzte Resultate»
  await page.goto("/swissunihockey");
  await page
    .getByTestId("league-result-5000016")
    .getByRole("link", { name: "Teamvergleich mit Unihockey Bergdorf" })
    .click();
  await expect(page).toHaveURL(
    new RegExp(`/teams/${TEAM_1}/vergleich/900015$`),
  );

  // The matches of the match day
  await page.goto(`/termine/${EVENT_04}`);
  const matches = page.getByTestId("matches");
  await expect(matches.getByTestId("match-compare")).toHaveCount(2);
  await matches
    .getByRole("link", { name: "Teamvergleich mit UHC Musterdorf" })
    .click();
  await expect(page).toHaveURL(
    new RegExp(`/teams/${TEAM_1}/vergleich/${MUSTERDORF}$`),
  );
  await expect(page.getByTestId("comparison-versus")).toContainText(
    "UHC Musterdorf",
  );
});

test("SUH-09: without swiss unihockey the comparison shows the table and says that a part is missing", async ({
  page,
  request,
}) => {
  const response = await request.put("/api/test/swiss-unihockey/matches", {
    data: { suTeamId: MUSTERDORF, matches: [], unavailable: true },
  });
  expect(response.status()).toBe(204);
  await login(page, "anna");
  await page.goto(`/teams/${TEAM_1}/vergleich/${MUSTERDORF}`);

  await expect(page.getByTestId("comparison-incomplete")).toHaveText(
    "swiss unihockey war nicht erreichbar. Ein Teil der Angaben fehlt oder ist nicht aktuell.",
  );
  await expect(
    page
      .getByRole("table", { name: "Tabelle" })
      .getByTestId("comparison-row-points")
      .getByRole("cell"),
  ).toHaveText(["9", "11"]);
  await expect(page.getByTestId("comparison-results")).toContainText(
    "Noch keine Spiele.",
  );
  await expect(page.getByTestId("comparison-scorers-opponent")).toContainText(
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

  test("SUH-17: only for those who see the team, and only for teams of the table", async ({
    page,
  }) => {
    await login(page, "eva");
    await page.goto(`/teams/${TEAM_1}/vergleich/${MUSTERDORF}`);
    await expect(page.getByRole("alert")).toBeVisible();
    await expect(page.getByTestId("comparison-versus")).toHaveCount(0);

    await login(page, "anna");
    await page.goto(`/teams/${TEAM_1}/vergleich/900002`);
    await expect(page.getByRole("alert")).toHaveText(
      "Dieses Team ist nicht in eurer Tabelle.",
    );
  });
});
