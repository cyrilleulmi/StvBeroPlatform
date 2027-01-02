package ch.stvbero.platform.testsupport;

import ch.stvbero.platform.achievement.ItemSource;
import ch.stvbero.platform.achievement.MascotItem;
import ch.stvbero.platform.core.mode.Simulation;
import io.quarkus.test.junit.QuarkusTest;
import io.restassured.path.json.JsonPath;
import jakarta.inject.Inject;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;

import static ch.stvbero.platform.core.auth.AuthTest.login;
import static io.restassured.RestAssured.given;
import static org.hamcrest.MatcherAssert.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.containsInAnyOrder;
import static org.hamcrest.Matchers.empty;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.hasSize;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * The two data sets of the profiles dev and test (docs/test-data.md): the test data set that all automated tests
 * use, and the club data set. The club data set is filled in here without its loader, which would ask for real routes:
 * the tests never leave the machine. With the loader: {@link SuMockTest}.
 */
@QuarkusTest
class DataSetsTest {

    @Inject
    SeedAchievements achievements;

    @Inject
    ClubSeed club;

    @Inject
    Simulation simulation;

    @Inject
    SeedPins pins;

    @Inject
    SeedPreTrainings preTrainings;

    @Inject
    EntityManager em;

    @AfterEach
    void cleanUp() {
        given().post("/api/test/reset").then().statusCode(204);
    }

    @Test
    void resetLoadsTheTestDataSetWithSimulators() {
        given().post("/api/test/reset").then().statusCode(204);

        given().get("/api/test/dataset").then().statusCode(200)
                .body("dataset", equalTo("TEST")).body("simulated", equalTo(true)).body("loading", equalTo(false))
                .body("routing", equalTo("SIMULATOR")).body("swissUnihockey", equalTo("SIMULATOR"));
        assertTrue(simulation.on());
        given().queryParam("dataset", "NOPE").post("/api/test/reset").then().statusCode(404);
    }

    @Test
    void personsOfTheTestModeLoginComeWithTheirTeams() {
        JsonPath json = given().get("/api/test/persons").then().statusCode(200).extract().jsonPath();

        // Petra coaches Team 1 and plays in Team 2; the admin has no team; Vera is only in the archive
        assertThat(json.getList("find { it.loginKey == 'petra' }.teams.teamName"), contains("Team 1", "Team 2"));
        assertThat(json.getList("find { it.loginKey == 'petra' }.teams.teamRole"), contains("COACH", "PLAYER"));
        assertThat(json.getList("find { it.loginKey == 'alex' }.teams"), empty());
        assertThat(json.getList("find { it.loginKey == 'vera' }.teams"), empty());
        assertThat(json.getList("find { it.loginKey == 'lea' }.teams.teamName"), contains("Team 1", "Team 2"));
    }

    /** The practices of the two women's teams and their pre-trainings (TER-29, TER-30, E-117). */
    private void practicesOfTheWomen() {
        String petra = login("petra");
        JsonPath practices = given().cookie("stv_session", petra).queryParam("type", "PRACTICE").get("/api/events")
                .then().statusCode(200).extract().jsonPath();
        // Thursday 20:20, «Joggen» at 20:00; Friday 19:15, «Kraft & Stabilität» at 19:00; Monday has none
        List<Map<String, Object>> list = practices.getList("findAll { it.teams.name.contains('Damen KF 1. Liga') }");
        for (Map<String, Object> practice : list) {
            java.time.OffsetDateTime start = java.time.OffsetDateTime.parse((String) practice.get("start"));
            @SuppressWarnings("unchecked")
            Map<String, Object> pre = (Map<String, Object>) practice.get("preTraining");
            switch (start.getDayOfWeek()) {
                case MONDAY -> assertEquals(null, pre);
                case THURSDAY -> {
                    assertEquals("Joggen", pre.get("title"));
                    assertEquals(start.minusMinutes(20).toInstant(), java.time.OffsetDateTime.parse((String) pre.get("start")).toInstant());
                }
                case FRIDAY -> {
                    assertEquals("Kraft & Stabilität", pre.get("title"));
                    assertEquals(start.minusMinutes(15).toInstant(), java.time.OffsetDateTime.parse((String) pre.get("start")).toInstant());
                }
                default -> { }
            }
        }
        assertTrue(list.stream().anyMatch(p -> p.get("preTraining") != null), "pre-trainings are in the data set");
        assertEquals(2L, ((Number) em.createNativeQuery("select count(*) from series where pre_training_title is not null")
                .getSingleResult()).longValue());
    }

    @Test
    void clubDataSetHoldsTheTenTeamsWithInventedPeopleAndThreeLinks() {
        club.reset();
        pins.club();
        preTrainings.club();

        given().get("/api/test/clock").then().body("fixed", equalTo(false));
        String alex = login("alex");
        JsonPath teams = given().cookie("stv_session", alex).get("/api/teams").then().statusCode(200)
                .extract().jsonPath();
        assertThat(teams.getList("name"), containsInAnyOrder("Herren KF 3. Liga", "Herren KF 4. Liga II",
                "Damen KF 1. Liga", "Damen KF 3. Liga II", "Junioren A", "Junioren B", "Junioren C", "Junioren D",
                "Junioren E", "Juniorinnen B"));
        // Four teams are linked, the others are left open to try out the link dialog
        Map<String, Object> linked = teams.getMap("findAll { it.suTeamId != null }.collectEntries { [it.name, it.suTeamId] }");
        assertEquals(Map.of("Herren KF 3. Liga", 428216, "Damen KF 1. Liga", 428361, "Damen KF 3. Liga II", 432100,
                "Junioren A", 428055), linked);

        // Coaches of the test mode login: Reto coaches both men's teams, Petra also plays
        JsonPath persons = given().get("/api/test/persons").then().statusCode(200).extract().jsonPath();
        assertThat(persons.getList("find { it.loginKey == 'reto' }.teams.teamName"),
                contains("Herren KF 3. Liga", "Herren KF 4. Liga II"));
        assertThat(persons.getList("find { it.loginKey == 'petra' }.teams.teamRole"), contains("COACH", "PLAYER"));
        List<String> keys = persons.getList("loginKey");
        assertEquals(keys.size(), keys.stream().distinct().count(), "every person has her own key");
        assertEquals(106, keys.size(), "admin, 9 coaches, 4 teams of 12 and 6 teams of 8 players");

        // Every team trains, and the team with the hand-entered match days works without swiss unihockey
        String reto = login("reto");
        given().cookie("stv_session", reto).get("/api/teams/10000000-0000-4000-8000-000000000002/driver-plan").then()
                .statusCode(200).body("matchDays", hasSize(8))
                .body("matchDays.findAll { it.over }", hasSize(4))
                .body("matchDays.findAll { !it.ready }", empty())
                .body("matchDays[4].cars", hasSize(2))
                .body("teamName", equalTo("Herren KF 4. Liga II"));
        assertEquals(0L, ((Number) em.createNativeQuery("""
                select count(*) from team_season ts join season s on s.id = ts.season_id
                where s.is_current and not exists (
                    select 1 from event_team et join event e on e.id = et.event_id
                    where et.team_id = ts.team_id and e.type = 'PRACTICE')""").getSingleResult()).longValue());
        // The usual meeting point of every team is the home hall (AUF-32)
        given().cookie("stv_session", reto).get("/api/teams/10000000-0000-4000-8000-000000000001").then()
                .body("matchDaySettings.meetingPoint", equalTo(ClubSeed.HOME))
                .body("matchDaySettings.matchDurationMinutes", equalTo(50))
                .body("matchDaySettings.arrivalLeadMinutes", equalTo(70));
        // A pinned «Teamessen» of «Damen KF 1. Liga» shows on the start page of its members (TER-26, E-114)
        JsonPath events = given().cookie("stv_session", login("petra")).get("/api/events").then().statusCode(200)
                .extract().jsonPath();
        assertThat(events.getList("findAll { it.pinned }.title"), contains("Teamessen"));
        assertThat(events.getList("findAll { it.pinned }.teams[0].name"), contains("Damen KF 1. Liga"));
        given().cookie("stv_session", reto).get("/api/events/" + SeedPins.CLUB_TEAM_DINNER).then().statusCode(200)
                .body("pinned", equalTo(true)).body("canEdit", equalTo(true));
        practicesOfTheWomen();
    }

    /** ERR: achievements are on in the club data set, with junior teams, looks, names for opponents and a series. */
    @Test
    void clubDataSetHasAchievementsSwitchedOn() {
        club.reset();
        achievements.club();

        String alex = login("alex");
        JsonPath json = given().cookie("stv_session", alex).get("/api/achievements/settings").then().statusCode(200)
                .extract().jsonPath();
        assertThat(json.getBoolean("enabled"), equalTo(true));
        assertThat(json.getList("teams.findAll { it.junior }.team.name"), containsInAnyOrder("Junioren A", "Junioren B",
                "Junioren C", "Junioren D", "Junioren E", "Juniorinnen B"));
        Map<String, Object> damen = json.getMap("teams.find { it.team.name == 'Damen KF 1. Liga' }");
        assertThat(json.getInt("teams.find { it.team.name == 'Damen KF 1. Liga' }.settings"
                + ".find { it.achievement == 'TENTH_GOAL' }.look"), equalTo(1));
        assertThat(damen.get("junior"), equalTo(false));
        assertThat(json.getString("teams.find { it.team.name == 'Damen KF 1. Liga' }.opponents"
                + ".find { it.opponent == 'Red Devils March-Höfe' }.title"), equalTo("Exorzist"));
        assertThat(json.getList("teams.find { it.team.name == 'Damen KF 3. Liga II' }.opponents.title"), hasSize(8));
        // The first men's team has the «Löli» switched on, the junior teams never have one
        assertThat(json.getBoolean("teams.find { it.team.name == 'Herren KF 3. Liga' }.settings"
                + ".find { it.achievement == 'NO_SHOW' }.enabled"), equalTo(true));
        assertThat(json.getBoolean("teams.find { it.team.name == 'Junioren A' }.settings"
                + ".find { it.achievement == 'NO_SHOW' }.enabled"), equalTo(false));
        // Everybody has a series; the awards come with the first visit
        JsonPath mine = given().cookie("stv_session", login("petra")).get("/api/achievements/me").then().statusCode(200)
                .extract().jsonPath();
        assertTrue(mine.getInt("series.best") >= mine.getInt("series.level"));
        assertThat(mine.getString("audience"), equalTo("ACTIVE"));
        nothingHardToGetShows();
    }

    /** E-246: the previews are for people. Nobody is beyond the short steps, and what is worn is cheap in the shop. */
    private void nothingHardToGetShows() {
        Object[] top = (Object[]) em.createNativeQuery("select max(level), max(best), count(*) from answer_series")
                .getSingleResult();
        assertTrue(((Number) top[0]).intValue() <= SeedAchievements.EASY_LEVEL);
        assertEquals(SeedAchievements.EASY_LEVEL, ((Number) top[1]).intValue());
        @SuppressWarnings("unchecked")
        List<Object[]> bought = em.createNativeQuery("select item, price from mascot_purchase").getResultList();
        assertTrue(bought.size() > 20);
        for (Object[] row : bought) {
            MascotItem item = MascotItem.valueOf((String) row[0]);
            assertEquals(ItemSource.SHOP, item.source, item.name());
            assertTrue(item.price <= SeedAchievements.CHEAP, item.name());
            assertEquals(0, ((Number) row[1]).intValue());
        }
        // Two of three wear what they were given, and nothing else: every gadget of an outfit was given to its person
        Number dressed = (Number) em.createNativeQuery("select count(*) from mascot where not automatic").getSingleResult();
        Number all = (Number) top[2];
        assertTrue(dressed.intValue() * 2 > all.intValue() && dressed.intValue() < all.intValue());
        Number foreign = (Number) em.createNativeQuery("""
                select count(*) from mascot m cross join lateral (values (m.skin), (m.background), (m.hat), (m.glasses),
                    (m.neck), (m.hand), (m.blade), (m.grip), (m.topper), (m.friend), (m.animation)) as worn(item)
                where worn.item is not null and not exists (
                    select 1 from mascot_purchase p where p.person_id = m.person_id and p.item = worn.item)""")
                .getSingleResult();
        assertEquals(0, foreign.intValue());
        // The mascot of somebody who was dressed shows on the lists as she wears it
        JsonPath mascots = given().cookie("stv_session", login("alex")).get("/api/achievements/mascots").then()
                .statusCode(200).extract().jsonPath();
        assertTrue(mascots.getList("findAll { it.outfit != null }").size() > 20);
    }

    /** The club data set follows the clock, so it does not end with the season 2026/27 (E-275). */
    @Test
    void theSeasonOfTheClubIsTheOneOfToday() {
        ClubSeason season = ClubSeason.of(java.time.LocalDate.of(2027, 1, 2));
        assertEquals("2026/27", season.name());
        assertEquals(java.time.LocalDate.of(2026, 8, 17), season.practiceFrom());
        assertEquals(java.time.LocalDate.of(2026, 12, 21), season.breakStart());
        assertEquals(java.time.LocalDate.of(2027, 1, 3), season.breakEnd());
        assertEquals("2025/26", season.archive().name());
        assertEquals(season, ClubSeason.of(season.end()));
        assertEquals("2027/28", ClubSeason.of(java.time.LocalDate.of(2027, 6, 1)).name());
        assertEquals(season.end().plusDays(1), ClubSeason.of(java.time.LocalDate.of(2027, 6, 1)).start());
    }

    @Test
    void loginKeysAreFirstNamesWithoutAccents() {
        assertEquals("zoe", ClubSeed.key("Zoë"));
        assertEquals("joel", ClubSeed.key("Joël"));
        assertEquals("luca", ClubSeed.key("Luca"));
    }
}
