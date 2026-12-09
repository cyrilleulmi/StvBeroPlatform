package ch.stvbero.platform.achievement;

import ch.stvbero.platform.achievement.Facts.Answer;
import ch.stvbero.platform.achievement.Facts.Ev;
import ch.stvbero.platform.achievement.Facts.Member;
import ch.stvbero.platform.attendance.event.EventType;

import java.time.DayOfWeek;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.Month;
import java.time.YearMonth;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * What a person earns for the whole club (ERR-25): her events over all her teams count once each. The weeks of
 * the series come from here too.
 */
public final class ClubRules {

    /** Fewer deadlines in a month or a season say nothing. */
    static final int MIN_MONTH = 4;
    static final int MIN_SEASON = 10;
    static final int PLANNED_AHEAD_DAYS = 31;
    /** «Blitzmerker»: answered within an hour of the creation of an «Anlass» (ERR-23). */
    static final Duration QUICK = Duration.ofHours(1);

    private ClubRules() {
    }

    /**
     * An event of the person.
     *
     * @param expected at least one of her teams is expected, not only invited (TER-15)
     */
    public record Item(Ev event, Answer answer, boolean expected, Facts.Season season) {

        boolean onTime() {
            return Facts.onTime(event, answer);
        }

        boolean present(Instant now) {
            return !event.end().isAfter(now) && Facts.present(event, answer);
        }
    }

    /** The events of the person over all these teams, each once, by deadline. */
    static List<Item> items(UUID person, List<Facts.Team> teams) {
        Map<UUID, Item> items = new LinkedHashMap<>();
        for (Facts.Team team : teams) {
            Member member = team.member(person);
            if (member == null) {
                continue;
            }
            for (Ev event : team.events()) {
                if (!team.counts(event, member)) {
                    continue;
                }
                Item known = items.get(event.id());
                boolean expected = !event.voluntary() || (known != null && known.expected());
                items.put(event.id(), new Item(event, team.answer(event, person), expected, team.season()));
            }
        }
        return items.values().stream()
                .sorted(Comparator.comparing((Item i) -> i.event().deadline()).thenComparing(i -> i.event().id())).toList();
    }

    /**
     * What each week from {@code from} (a Monday) up to but without {@code to} was for the series (ERR-11): an
     * event belongs to the week of its deadline.
     */
    static Map<LocalDate, SeriesRules.Week> weeks(List<Item> items, LocalDate from, LocalDate to) {
        Map<LocalDate, SeriesRules.Week> weeks = new LinkedHashMap<>();
        for (LocalDate monday = from; monday.isBefore(to); monday = monday.plusWeeks(1)) {
            LocalDate week = monday;
            weeks.put(monday, SeriesRules.week(items.stream()
                    .filter(i -> i.expected() && Periods.monday(Periods.day(i.event().deadline())).equals(week))
                    .map(Item::onTime).toList()));
        }
        return weeks;
    }

    static List<Earned> earned(UUID person, List<Item> items, List<Facts.Absence> absences, Instant now) {
        List<Earned> earned = new ArrayList<>();
        LocalDate today = Periods.day(now);
        if (!items.isEmpty()) {
            LocalDate from = Periods.monday(Periods.day(items.get(0).event().deadline()));
            weeks(items, from, Periods.monday(today)).forEach((monday, week) -> {
                if (week == SeriesRules.Week.ON_TIME) {
                    earned.add(new Earned(person, Achievement.WEEK_DONE, Periods.week(monday)));
                }
            });
        }
        earned.addAll(months(person, items, today));
        earned.addAll(seasons(person, items, now));
        earned.addAll(days(person, items, now));
        earned.addAll(quick(person, items));
        for (Facts.Absence absence : absences) {
            if (absence.person().equals(person)
                    && ChronoUnit.DAYS.between(absence.enteredOn(), absence.first()) >= PLANNED_AHEAD_DAYS) {
                earned.add(new Earned(person, Achievement.PLANNER, Periods.month(absence.enteredOn())));
            }
        }
        return earned;
    }

    /**
     * «Blitzmerker» (ERR-23, E-250): her own first answer to an «Anlass» came within an hour after it was created,
     * once a week. Only an «Anlass» created on its own knows when it appeared; an answer a coach entered or an
     * absence gave does not count.
     */
    private static List<Earned> quick(UUID person, List<Item> items) {
        List<Earned> earned = new ArrayList<>();
        for (Item item : items) {
            Ev event = item.event();
            Answer answer = item.answer();
            if (event.type() == EventType.OTHER && event.createdAt() != null && answer != null && answer.answered()
                    && !answer.byOther() && answer.absence() == null
                    && !answer.firstAnsweredAt().isAfter(event.createdAt().plus(QUICK))) {
                earned.add(new Earned(person, Achievement.LIGHTNING, Periods.week(Periods.day(answer.firstAnsweredAt()))));
            }
        }
        return earned;
    }

    /** «S Läbe im Greff»: a complete month with at least four deadlines and not one reminder. */
    private static List<Earned> months(UUID person, List<Item> items, LocalDate today) {
        Map<YearMonth, List<Item>> months = new LinkedHashMap<>();
        for (Item item : items) {
            YearMonth month = YearMonth.from(Periods.day(item.event().deadline()));
            if (item.expected() && month.isBefore(YearMonth.from(today))) {
                months.computeIfAbsent(month, k -> new ArrayList<>()).add(item);
            }
        }
        List<Earned> earned = new ArrayList<>();
        months.forEach((month, list) -> {
            boolean reminded = list.stream().anyMatch(i -> i.answer() != null && i.answer().remindedAt() != null);
            if (list.size() >= MIN_MONTH && !reminded) {
                earned.add(new Earned(person, Achievement.NO_REMINDER, month.toString()));
            }
        });
        return earned;
    }

    /** What a whole season gives, once it is over: no deadline missed, no late cancellation. */
    private static List<Earned> seasons(UUID person, List<Item> items, Instant now) {
        Map<Facts.Season, List<Item>> seasons = new LinkedHashMap<>();
        for (Item item : items) {
            if (item.expected() && item.season().over(Periods.day(now))) {
                seasons.computeIfAbsent(item.season(), k -> new ArrayList<>()).add(item);
            }
        }
        List<Earned> earned = new ArrayList<>();
        seasons.forEach((season, list) -> {
            if (list.size() < MIN_SEASON) {
                return;
            }
            if (list.stream().allMatch(Item::onTime)) {
                earned.add(new Earned(person, Achievement.CLOCKWORK, Periods.season(season.id())));
            }
            boolean late = list.stream().anyMatch(i -> i.answer() != null && i.answer().late());
            if (!late && list.stream().filter(i -> i.present(now)).count() >= MIN_SEASON) {
                earned.add(new Earned(person, Achievement.WORD_KEPT, Periods.season(season.id())));
            }
        });
        return earned;
    }

    /** The secrets of special days: a practice on a Friday 13th or on 6 December, a match on carnival Sunday. */
    private static List<Earned> days(UUID person, List<Item> items, Instant now) {
        List<Earned> earned = new ArrayList<>();
        for (Item item : items) {
            if (!item.present(now)) {
                continue;
            }
            LocalDate day = item.event().day();
            if (item.event().practice() && day.getDayOfMonth() == 13 && day.getDayOfWeek() == DayOfWeek.FRIDAY) {
                earned.add(new Earned(person, Achievement.FRIDAY_13, Periods.event(item.event().id())));
            }
            if (item.event().practice() && day.getMonth() == Month.DECEMBER && day.getDayOfMonth() == 6) {
                earned.add(new Earned(person, Achievement.SANTA, Periods.year(day)));
            }
            if (item.event().type() == EventType.MATCH_DAY && day.equals(carnivalSunday(day.getYear()))) {
                earned.add(new Earned(person, Achievement.CARNIVAL, Periods.year(day)));
            }
        }
        return earned;
    }

    /** The Sunday before Ash Wednesday: 49 days before Easter Sunday. */
    static LocalDate carnivalSunday(int year) {
        return easter(year).minusDays(49);
    }

    /** Easter Sunday in the Gregorian calendar (anonymous algorithm). */
    static LocalDate easter(int year) {
        int a = year % 19;
        int b = year / 100;
        int c = year % 100;
        int d = b / 4;
        int e = b % 4;
        int f = (b + 8) / 25;
        int g = (b - f + 1) / 3;
        int h = (19 * a + b - d - g + 15) % 30;
        int i = c / 4;
        int k = c % 4;
        int l = (32 + 2 * e + 2 * i - h - k) % 7;
        int m = (a + 11 * h + 22 * l) / 451;
        int month = (h + l - 7 * m + 114) / 31;
        int day = (h + l - 7 * m + 114) % 31 + 1;
        return LocalDate.of(year, month, day);
    }
}
