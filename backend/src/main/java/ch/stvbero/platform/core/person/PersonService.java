package ch.stvbero.platform.core.person;

import ch.stvbero.platform.core.auth.CurrentUser;
import ch.stvbero.platform.core.clock.BackendClock;
import ch.stvbero.platform.core.error.DomainError;
import ch.stvbero.platform.core.team.TeamMembership;
import ch.stvbero.platform.core.team.TeamMembershipDto;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.enterprise.inject.Instance;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;

import java.time.LocalDate;

import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

/** Managing persons (PTF-01, PTF-11). Admins and coaches (RR-03, E-69); only admins change the admin flag (RR-04). */
@ApplicationScoped
public class PersonService {

    @Inject
    BackendClock clock;

    /** The modules that keep something of a person (responses, attendance, ...), asked before deleting (PTF-18). */
    @Inject
    Instance<PersonUsage> usages;

    public List<PersonDto> list(CurrentUser user, String search) {
        user.checkAllTeams();
        List<Person> persons;
        String term = PersonRules.clean(search);
        if (term == null) {
            persons = Person.list("order by lower(lastName), lower(firstName), id");
        } else {
            String pattern = "%" + term.toLowerCase(Locale.ROOT) + "%";
            persons = Person.list("lower(firstName) like ?1 or lower(lastName) like ?1 "
                    + "or lower(concat(firstName, ' ', lastName)) like ?1 order by lower(lastName), lower(firstName), id", pattern);
        }
        return persons.stream().map(PersonDto::of).toList();
    }

    public PersonDetailDto get(CurrentUser user, UUID id) {
        user.checkAllTeams();
        Person p = find(id);
        List<TeamMembershipDto> memberships = TeamMembership.<TeamMembership>list(
                        "person.id = ?1", id).stream()
                // Newest season first, within it by the team name of that season (SAI-02).
                .sorted(Comparator.comparing((TeamMembership m) -> m.season.startDate).reversed()
                        .thenComparing(m -> m.team.nameIn(m.season), String.CASE_INSENSITIVE_ORDER)
                        .thenComparing(m -> m.team.id))
                .map(TeamMembershipDto::of).toList();
        return new PersonDetailDto(p.id, p.firstName, p.lastName, p.email, p.admin, p.gender, p.birthYear, memberships);
    }

    /**
     * People who look like the given one: the same first and last name, or the same e-mail (PTF-01, E-134). Asked
     * before a person is created, so that nobody is entered twice by mistake.
     */
    public List<PersonDto> duplicates(CurrentUser user, String firstName, String lastName, String email) {
        user.checkAllTeams();
        return Person.<Person>list("order by lower(lastName), lower(firstName), id").stream()
                .filter(p -> PersonRules.looksLikeTheSame(firstName, lastName, email, p.firstName, p.lastName, p.email))
                .map(PersonDto::of).toList();
    }

    /**
     * Creates a person. If someone looks like her (same name or same e-mail), 409 with rule PTF-01, unless
     * {@code allowDuplicate}: whoever creates her confirmed that it is someone else (E-134).
     */
    @Transactional
    public PersonDto create(CurrentUser user, PersonInput input, boolean allowDuplicate) {
        user.checkAllTeams();
        PersonRules.checkBirthYear(input.birthYear(), currentYear());
        if (!allowDuplicate) {
            List<PersonDto> similar = duplicates(user, input.firstName(), input.lastName(), input.email());
            if (!similar.isEmpty()) {
                PersonDto first = similar.getFirst();
                throw DomainError.conflict("Gibt es schon", "Es gibt schon " + first.firstName() + " "
                        + first.lastName() + (first.email() == null ? "" : " (" + first.email() + ")")
                        + ". Ist das dieselbe Person?", "PTF-01");
            }
        }
        Person p = new Person();
        p.id = UUID.randomUUID();
        apply(p, input, PersonRules.adminFlag(user.admin(), false, input.admin()));
        p.persist();
        return PersonDto.of(p);
    }

    @Transactional
    public PersonDto update(CurrentUser user, UUID id, PersonInput input) {
        user.checkAllTeams();
        Person p = find(id);
        PersonRules.checkBirthYear(input.birthYear(), currentYear());
        boolean staysAdmin = PersonRules.adminFlag(user.admin(), p.admin, input.admin());
        PersonRules.checkAdminRevocation(p.admin, staysAdmin, Person.count("admin", true));
        apply(p, input, staysAdmin);
        return PersonDto.of(p);
    }

    /**
     * Deletes a person entered by mistake (PTF-18, RR-08: admins only). Only while nothing hangs on her: no team
     * membership in any season, no login, nothing in the other modules (responses, attendance, ...); otherwise 409.
     */
    @Transactional
    public void delete(CurrentUser user, UUID id) {
        user.checkAdmin();
        Person p = find(id);
        String name = p.firstName + " " + p.lastName;
        if (TeamMembership.count("person.id", id) > 0) {
            throw DomainError.conflict("Noch in einem Team", name + " ist in einem Team, auch frühere Saisons zählen."
                    + " Löschen geht nur bei Personen, die aus Versehen erfasst wurden.", "PTF-18");
        }
        if (Account.count("person.id", id) > 0 || usages.stream().anyMatch(u -> u.isUsed(id))) {
            throw DomainError.conflict("Hat schon Einträge", "Von " + name + " gibt es schon Einträge (z.B. Antworten"
                    + " oder ein Login). Löschen geht nur bei Personen, die aus Versehen erfasst wurden.", "PTF-18");
        }
        PersonRules.checkAdminRevocation(p.admin, false, Person.count("admin", true));
        p.delete();
    }

    private int currentYear() {
        return LocalDate.ofInstant(clock.now(), BackendClock.ZONE).getYear();
    }

    private static void apply(Person p, PersonInput input, boolean admin) {
        p.firstName = PersonRules.clean(input.firstName());
        p.lastName = PersonRules.clean(input.lastName());
        p.email = PersonRules.clean(input.email());
        p.admin = admin;
        p.gender = input.gender();
        p.birthYear = input.birthYear();
    }

    public static Person find(UUID id) {
        return Person.<Person>findByIdOptional(id)
                .orElseThrow(() -> DomainError.notFound("Diese Person gibt es nicht."));
    }
}
