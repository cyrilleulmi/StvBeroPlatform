package ch.stvbero.platform.achievement;

import ch.stvbero.platform.core.auth.CurrentUser;
import ch.stvbero.platform.core.tile.TileColor;
import ch.stvbero.platform.core.tile.TileDefinition;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;

/**
 * Tile «Errungenschaften» (ERR-50): while the club has achievements switched on (ERR-01), for everybody who takes
 * part (ERR-78, ERR-79), and for coaches and admins, who set them up. It shows the outline of the octopus in a colour
 * no other tile has (E-231).
 */
@ApplicationScoped
public class AchievementsTile implements TileDefinition {

    @Inject
    AchievementClub club;

    @Inject
    Participation participation;

    @Override
    public String id() {
        return "errungenschaften";
    }

    @Override
    public String title() {
        // With a soft hyphen: on a phone the tile is narrower than the word
        return "Errungen\u00adschaften";
    }

    @Override
    public String icon() {
        return "okti";
    }

    @Override
    public String route() {
        return "/errungenschaften";
    }

    @Override
    public TileColor color() {
        return TileColor.coral;
    }

    @Override
    public int sortOrder() {
        return 45;
    }

    @Override
    public boolean visibleFor(CurrentUser user) {
        return club.enabled() && (user.allTeams() || participation.of(user.personId()));
    }
}
